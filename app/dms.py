"""Client document folders, firm requests for a missing document, monthly workflow and tax calendar.

Every upload becomes a file of the normal pipeline: the agent reads and checks it, and anything that
goes back to the client passes the approval gate. The folder tree is display metadata, not a rule.
"""
from __future__ import annotations

import calendar
import json
import uuid
from datetime import UTC, date, datetime

from sqlalchemy import text as sql

from app import audit, db
from app.agent import orchestrator
from app.agent.states import State, transition
from app.config import ROOT
from app.outbox import gate

ROOTS = ["01_juridique", "02_comptabilite_mensuelle", "03_retenues_source", "04_declarations_fiscales",
         "05_etats_financiers", "06_dossier_social", "07_correspondances"]
MONTHLY_SUBS = ["factures_achat", "factures_vente", "releves_bancaires", "pieces_justificatives", "retenues_source"]
PERIODIC = {"02_comptabilite_mensuelle", "03_retenues_source"}
WORKFLOW = 7  # 1 pieces awaited, 2 received, 3 AI analysis, 4 accountant check, 5 declaration ready, 6 declared, 7 paid
# Sub-folders of the other roots: the same tree as the front (slug -> label). Optional for these roots.
SUB_LABELS = {
    "01_juridique": {"patente": "Patente", "statuts": "Statuts", "cin_dirigeant": "CIN du dirigeant",
                     "contrat_location": "Contrat de location", "rne": "RNE", "affiliation_cnss": "Affiliation CNSS"},
    "03_retenues_source": {"retenues_achats": "Retenues sur achats", "retenues_ventes": "Retenues sur ventes",
                           "attestations": "Attestations et justificatifs"},
    "04_declarations_fiscales": {"declarations_mensuelles": "Déclarations mensuelles",
                                 "acomptes": "Acomptes provisionnels", "is": "Impôt sur les sociétés (IS)"},
    "05_etats_financiers": {"bilan": "Bilan", "etat_resultat": "État de résultat", "annexes": "Annexes",
                            "cloture": "Documents de clôture"},
    "06_dossier_social": {"affiliation_cnss": "Affiliation CNSS", "declarations_cnss": "Déclarations CNSS",
                          "declarations_employes": "Déclarations des employés", "personnel": "Documents du personnel"},
    "07_correspondances": {"demandes_clients": "Demandes clients", "complementaires": "Documents complémentaires",
                           "messages": "Messages"},
}
MONTHLY_LABELS = {"factures_achat": "Factures d'achat", "factures_vente": "Factures de vente",
                  "releves_bancaires": "Relevés bancaires", "pieces_justificatives": "Pièces justificatives",
                  "retenues_source": "Retenues à la source"}
TREE = [{"key": r, "subs": MONTHLY_SUBS if r == "02_comptabilite_mensuelle" else list(SUB_LABELS.get(r, {})),
         "periodic": r in PERIODIC, "sub_required": r == "02_comptabilite_mensuelle"} for r in ROOTS]


def sub_label(folder: str | None) -> str:
    root, _, sub = (folder or "").partition("/")
    return MONTHLY_LABELS.get(sub) or SUB_LABELS.get(root, {}).get(sub) or ""


def sub_slug(root: str, label: str) -> str | None:
    """Front label ('Statuts') -> slug ('statuts'); None if unknown."""
    table = MONTHLY_LABELS if root == "02_comptabilite_mensuelle" else SUB_LABELS.get(root, {})
    return next((k for k, v in table.items() if v == label or k == label), None)

# Where a document lands when it came in through a request (no folder chosen).
AUTO_FOLDER = {"purchase_invoice": "02_comptabilite_mensuelle/factures_achat",
               "sales_invoice": "02_comptabilite_mensuelle/factures_vente",
               "invoice": "02_comptabilite_mensuelle/factures_achat",
               "bank_statement": "02_comptabilite_mensuelle/releves_bancaires",
               "payslip": "06_dossier_social", "contract": "01_juridique"}

FOLDER_FR = {"01_juridique": "Juridique", "02_comptabilite_mensuelle": "Comptabilité mensuelle",
             "03_retenues_source": "Retenues à la source", "04_declarations_fiscales": "Déclarations fiscales",
             "05_etats_financiers": "États financiers", "06_dossier_social": "Dossier social",
             "07_correspondances": "Correspondances", "factures_achat": "factures d'achat",
             "factures_vente": "factures de vente", "releves_bancaires": "relevés bancaires",
             "pieces_justificatives": "pièces justificatives", "retenues_source": "retenues à la source"}


class DmsError(ValueError):
    """Bad folder, period or stage (the API answers 422)."""


def _now() -> datetime:
    return datetime.now(UTC).replace(tzinfo=None)


def check_folder(folder: str | None, period: str | None) -> tuple[str | None, str | None]:
    """Validate a folder key ('root' or 'root/sub') and its period (YYYY-MM, required for monthly roots)."""
    if not folder:
        return None, None
    root, _, sub = folder.partition("/")
    node = next((n for n in TREE if n["key"] == root), None)
    if node is None or (sub and sub not in node["subs"]) or (node["sub_required"] and not sub):
        raise DmsError("unknown folder")
    if node["periodic"]:
        try:
            datetime.strptime(period or "", "%Y-%m")
        except ValueError as exc:
            raise DmsError("period YYYY-MM required for this folder") from exc
        return folder, period
    return folder, None


def folder_label(folder: str | None) -> str:
    return " / ".join(FOLDER_FR.get(p, p) for p in (folder or "").split("/") if p)


def _shape(r: dict) -> dict:
    folder = r["folder"] or AUTO_FOLDER.get(r["doc_type"] or "", "07_correspondances")
    period = r["period"] or (r["created_at"].strftime("%Y-%m") if folder.split("/")[0] in PERIODIC else None)
    return {"id": r["id"], "filename": r["filename"], "folder": folder, "period": period, "status": r["status"],
            "doc_type": r["doc_type"], "file_id": r["file_id"], "uploaded_by": r["uploaded_by"] or "client",
            "client_visible": bool(r["client_visible"]), "created_at": r["created_at"].isoformat() + "Z",
            "ttc_m": r["ttc_m"], "auto_filed": r["folder"] is None}


def documents(client_id: str, *, client_view: bool) -> list[dict]:
    """All documents of one client. client_view hides firm-only documents and extraction details."""
    with db.engine().connect() as conn:
        rows = conn.execute(sql(
            "SELECT d.id, d.filename, d.folder, d.period, d.status, d.doc_type, d.file_id, d.uploaded_by,"
            " d.client_visible, d.created_at, (SELECT MAX(i.ttc_m) FROM invoices i WHERE i.doc_id = d.id) AS ttc_m"
            " FROM documents d JOIN files f ON f.id = d.file_id WHERE f.client_id = :c"
            + (" AND d.client_visible = 1" if client_view else "") + " ORDER BY d.created_at DESC"),
            {"c": client_id}).mappings().all()
    out = [_shape(dict(r)) for r in rows]
    if client_view:  # the client sees "received", never the agent's reading of the document
        for d in out:
            d.pop("status"), d.pop("doc_type"), d.pop("ttc_m"), d.pop("auto_filed")
    return out


def upload(client_id: str, folder: str, period: str | None, note: str, uploads: list[tuple[str, bytes]], *,
           actor: str, actor_id: str, client_visible: bool = True) -> str:
    """File documents into a folder. They enter the pipeline like any request; returns the file id."""
    folder, period = check_folder(folder, period)
    if not uploads:
        raise DmsError("no file")
    text = (note.strip() or "Dépôt de documents") + f"\n[Dossier : {folder_label(folder)}" \
        + (f" · {period}]" if period else "]")
    file_id = orchestrator.intake(text, client_id=client_id, channel="folder", sender_ref=f"{actor}:{actor_id}",
                                  actor_id=actor_id, actor=actor)
    for name, data in uploads:
        doc_id = orchestrator.add_document(file_id, name, data, actor_id=actor_id, actor=actor)
        file_document(doc_id, folder, period, uploaded_by=actor, client_visible=client_visible)
    audit.write("dms.upload", actor=actor, actor_id=actor_id, file_id=file_id, step="dms",
                input_summary=f"folder={folder} period={period} files={len(uploads)} visible={client_visible}")
    return file_id


def file_document(doc_id: str, folder: str | None, period: str | None, *, uploaded_by: str,
                  client_visible: bool = True) -> None:
    with db.engine().begin() as conn:
        conn.execute(sql("UPDATE documents SET folder=:f, period=:p, uploaded_by=:u, client_visible=:v WHERE id=:id"),
                     {"f": folder, "p": period, "u": uploaded_by, "v": int(client_visible), "id": doc_id})


REMINDER = {
    "fr": ("Document demandé : {label}",
           "Bonjour,\nPour avancer sur votre dossier, merci de nous envoyer : {label}.\nPourquoi : {reason}.\n"
           "{deadline}Vous pouvez le déposer depuis votre espace, rubrique « Documents demandés ».\nCordialement,\nLe cabinet"),
    "ar": ("وثيقة مطلوبة: {label}",
           "السلام عليكم،\nلمواصلة العمل على ملفكم، نرجو إرسال: {label}.\nالسبب: {reason}.\n"
           "{deadline}يمكنكم إيداعها من فضائكم، قسم «وثائق مطلوبة».\nمع التحية،\nالمكتب"),
    "en": ("Document requested: {label}",
           "Hello,\nTo move your file forward, please send us: {label}.\nWhy: {reason}.\n"
           "{deadline}You can upload it from your space, under \"Documents requested\".\nKind regards,\nThe firm"),
}
DEADLINE = {"fr": "Date souhaitée : {d}.\n", "ar": "التاريخ المرغوب: {d}.\n", "en": "Requested by: {d}.\n"}


def request_missing(client_id: str, *, label: str, reason: str, deadline: date | None, folder: str | None,
                    period: str | None, actor_id: str) -> dict:
    """The accountant asks the client for a document. A reminder is drafted for approval, never sent here."""
    folder, period = check_folder(folder, period)
    with db.engine().connect() as conn:
        lang = conn.execute(sql("SELECT preferred_language FROM clients WHERE id=:c"), {"c": client_id}).scalar()
    lang = lang if lang in REMINDER else "ar" if lang == "darija" else "fr"
    file_id = orchestrator.intake(f"Demande du cabinet : {label}\n{reason}", client_id=client_id, channel="firm",
                                  sender_ref=f"accountant:{actor_id}", actor_id=actor_id)
    with db.engine().begin() as conn:
        conn.execute(sql("UPDATE requests r JOIN files f ON f.request_id = r.id SET r.type='other', r.language=:l,"
                         " r.urgency='normal' WHERE f.id=:f"), {"l": lang, "f": file_id})
        conn.execute(sql("INSERT INTO missing_requests (id, file_id, client_id, label, reason, deadline, folder,"
                         " period, created_by, created_at) VALUES (:id,:f,:c,:l,:r,:d,:fo,:p,:by,:t)"),
                     {"id": str(uuid.uuid4()), "f": file_id, "c": client_id, "l": label, "r": reason, "d": deadline,
                      "fo": folder, "p": period, "by": actor_id, "t": _now()})
    transition(file_id, State.CLASSIFIED, reason="demande de document du cabinet", actor="accountant", actor_id=actor_id)
    subject, body = REMINDER[lang]
    dl = DEADLINE[lang].format(d=deadline.isoformat()) if deadline else ""
    payload = {"subject": subject.format(label=label), "language": lang,
               "body": body.format(label=label, reason=reason, deadline=dl)}
    transition(file_id, State.DRAFTED, reason="relance préparée par le comptable", actor="accountant", actor_id=actor_id)
    why = {"plan": ["firm_request"], "draft_source": "template", "alerts": [], "documents": [], "rules": [],
           "checklist": [{"doc_type": "requested", "label": label, "status": "missing"}],
           "summary": [f"Demande du cabinet : {label}", f"Motif : {reason}"]}
    item_id = gate.propose(file_id, "reminder", payload, why, proposed_by="accountant")
    transition(file_id, State.WAITING_VALIDATION, reason="en attente de validation du comptable",
               actor="accountant", actor_id=actor_id)
    return {"file_id": file_id, "outbox_id": item_id}


def missing_for_file(file_id: str) -> dict | None:
    with db.engine().connect() as conn:
        r = conn.execute(sql("SELECT folder, period FROM missing_requests WHERE file_id=:f"), {"f": file_id}).first()
    return {"folder": r[0], "period": r[1]} if r else None


def missing_for_client(client_id: str) -> list[dict]:
    """Requests the client can see: only once the reminder was approved and sent."""
    with db.engine().connect() as conn:
        rows = conn.execute(sql(
            "SELECT m.label, m.reason, m.deadline, m.folder, m.period, m.file_id, f.state, o.sent_at"
            " FROM missing_requests m JOIN files f ON f.id = m.file_id"
            " JOIN outbox o ON o.file_id = m.file_id AND o.kind = 'reminder' AND o.status = 'sent'"
            " WHERE m.client_id = :c ORDER BY o.sent_at DESC"), {"c": client_id}).mappings().all()
    return [{"label": r["label"], "reason": r["reason"], "deadline": r["deadline"] and r["deadline"].isoformat(),
             "folder": r["folder"], "period": r["period"], "file_id": r["file_id"],
             "status": "pending" if r["state"] == State.WAITING_DOCS else "received",
             "requested_at": r["sent_at"].isoformat() + "Z"} for r in rows]


def workflow(client_id: str) -> list[dict]:
    with db.engine().connect() as conn:
        rows = conn.execute(sql("SELECT period, stage, updated_at FROM client_workflow WHERE client_id=:c"
                                " ORDER BY period DESC LIMIT 12"), {"c": client_id}).mappings().all()
    return [{"period": r["period"], "stage": r["stage"], "updated_at": r["updated_at"].isoformat() + "Z"} for r in rows]


def set_workflow(client_id: str, period: str, stage: int, actor_id: str) -> None:
    check_folder("02_comptabilite_mensuelle/factures_achat", period)  # validates the period
    if not 1 <= stage <= WORKFLOW:
        raise DmsError("stage must be 1..7")
    with db.engine().begin() as conn:
        conn.execute(sql("INSERT INTO client_workflow (client_id, period, stage, updated_by, updated_at)"
                         " VALUES (:c,:p,:s,:u,:t) ON DUPLICATE KEY UPDATE stage=:s, updated_by=:u, updated_at=:t"),
                     {"c": client_id, "p": period, "s": stage, "u": actor_id, "t": _now()})
    audit.write("workflow.set", actor="accountant", actor_id=actor_id, step="dms",
                input_summary=f"client={client_id} period={period} stage={stage}")


CALENDAR = json.loads((ROOT / "app" / "rules" / "config.json").read_text())["tax_calendar"]


def _next_due(o: dict, today: date) -> date:
    if o["frequency"] == "monthly":
        y, m = today.year, today.month
        while True:
            d = date(y, m, min(o["due_day"], calendar.monthrange(y, m)[1]))
            if d >= today:
                return d
            y, m = (y + 1, 1) if m == 12 else (y, m + 1)
    if o["frequency"] == "quarterly":  # the month after each quarter: Jan, Apr, Jul, Oct
        for y in (today.year, today.year + 1):
            for m in (1, 4, 7, 10):
                d = date(y, m, o["due_day"])
                if d >= today:
                    return d
    d = date(today.year, o["due_month"], o["due_day"])
    return d if d >= today else date(today.year + 1, o["due_month"], o["due_day"])


def obligations(client: dict, today: date | None = None) -> list[dict]:
    today = today or datetime.now(UTC).date()
    out = []
    for o in CALENDAR["obligations"]:
        if o["applies_if"] != "always" and not client.get(o["applies_if"]):
            continue
        due = _next_due(o, today)
        out.append({"key": o["key"], "frequency": o["frequency"], "due": due.isoformat(),
                    "days_left": (due - today).days, "to_confirm": o["status"].startswith("TODO")})
    return sorted(out, key=lambda x: x["due"])

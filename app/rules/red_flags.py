"""Internal-control red flags (pain point 1, MASTER_PROMPT 9.3). Deterministic rules on MASKED data.

Every alert has a severity, evidence (tokens, numbers, document ids: no raw identifiers) and a
`legal_basis_key` into legal_basis.json. Alerts are internal: they never reach a client message.
"""
from __future__ import annotations

import json
import uuid
from datetime import UTC, datetime

from sqlalchemy import text

from app import audit, db, rules
from app.rules import einvoice
from app.security import injection

CFG = rules.load("config.json")
CATALOGUE = {
    "DUPLICATE_INVOICE": ("warning", "code_tva"),
    "BANK_DETAILS_CHANGED": ("critical", "loi_2005_96"),
    "NEW_SUPPLIER": ("info", "loi_2005_96"),
    "AMOUNT_OUTLIER": ("warning", "aml_2015_26"),
    "TOTAL_MISMATCH": ("warning", "code_tva"),
    "TAX_ID_MISSING": ("warning", "code_tva"),
    "PROMPT_INJECTION": ("critical", "security_policy"),
    "EINVOICE_EXPECTED": ("warning", "lf2026_art53"),
    "EINVOICE_UNSURE": ("info", "lf2026_art53"),
}


def _ev(field: str, value_ref, doc_id: str | None = None) -> dict:  # noqa: ANN001
    return {"field": field, "value_ref": value_ref, "doc_id": doc_id}


def invoice_alerts(inv: dict, conn, client: dict | None) -> list[tuple[str, list[dict]]]:  # noqa: ANN001
    """Rules for one invoice. Returns [(code, evidence)]."""
    out: list[tuple[str, list[dict]]] = []
    doc = inv["doc_id"]
    failed = {c["rule"] for c in json.loads(inv["checks"] or "[]") if not c["ok"]}
    if "TOTAL_MISMATCH" in failed and inv["source_format"] != "photo":
        out.append(("TOTAL_MISMATCH", [_ev("ttc_m", inv["ttc_m"], doc)]))
    if "TAX_ID_MISSING" in failed:
        out.append(("TAX_ID_MISSING", [_ev("supplier", inv["supplier_token"], doc)]))

    if inv["supplier_token"]:
        dup = conn.execute(text(
            "SELECT i.number, i.file_id FROM invoices i WHERE i.id <> :id AND i.client_id <=> :c"
            " AND i.supplier_token = :s AND (i.created_at < :t OR (i.created_at = :t AND i.id < :id)) AND (i.number = :n OR (i.ttc_m = :ttc"
            " AND ABS(DATEDIFF(i.date, :d)) <= 3)) LIMIT 1"),
            {"id": inv["id"], "c": inv["client_id"], "s": inv["supplier_token"], "t": inv["created_at"],
             "n": inv["number"], "ttc": inv["ttc_m"], "d": inv["date"]}).first()
        if dup:
            out.append(("DUPLICATE_INVOICE", [_ev("supplier", inv["supplier_token"], doc),
                                              _ev("number", inv["number"], doc),
                                              _ev("earlier_file", dup[1])]))

    if inv["direction"] == "purchase" and inv["supplier_token"]:
        sup = conn.execute(text("SELECT * FROM suppliers WHERE name_token = :t"),
                           {"t": inv["supplier_token"]}).mappings().first()
        if sup is None:
            out.append(("NEW_SUPPLIER", [_ev("supplier", inv["supplier_token"], doc)]))
        else:
            if inv["iban_token"] and sup["known_iban_token"] and inv["iban_token"] != sup["known_iban_token"]:
                out.append(("BANK_DETAILS_CHANGED", [_ev("supplier", inv["supplier_token"], doc),
                                                     _ev("iban_on_invoice", inv["iban_token"], doc),
                                                     _ev("known_iban", sup["known_iban_token"])]))
            limit = CFG["outlier_factor"] * (sup["usual_max_m"] or 0)
            if sup["usual_max_m"] and inv["ttc_m"] and inv["ttc_m"] > limit:
                out.append(("AMOUNT_OUTLIER", [_ev("ttc_m", inv["ttc_m"], doc),
                                               _ev("usual_max_m", sup["usual_max_m"]),
                                               _ev("factor", round(inv["ttc_m"] / sup["usual_max_m"], 1))]))

    if inv["direction"] == "sales" and client and inv["source_format"] != "xml":
        st = einvoice.status(client)["status"]
        if st == "required":
            out.append(("EINVOICE_EXPECTED", [_ev("format", inv["source_format"], doc), _ev("number", inv["number"], doc)]))
        elif st == "unsure":
            out.append(("EINVOICE_UNSURE", [_ev("format", inv["source_format"], doc)]))
    return out


def injection_alerts(docs: list[dict], detect=None) -> list[tuple[str, list[dict]]]:  # noqa: ANN001
    """Regex on every document text; the local classifier on leftover free-text lines."""
    out = []
    for d in docs:
        txt = d.get("text_masked") or ""
        spans = injection.find(txt)
        if spans:
            out.append(("PROMPT_INJECTION", [_ev("document_text", s[:200], d["id"])
                                             for s in injection.snippets(txt, spans)]))
            continue
        lines = injection.free_text_lines(txt)
        if lines and detect is not None and detect(d["id"], lines):
            out.append(("PROMPT_INJECTION", [_ev("document_text", ln[:200], d["id"]) for ln in lines[:3]]))
    return out


def save(file_id: str, found: list[tuple[str, list[dict]]]) -> list[dict]:
    """Persist alerts and log each one (code and severity only)."""
    saved = []
    now = datetime.now(UTC).replace(tzinfo=None)
    with db.engine().begin() as conn:
        for code, evidence in found:
            severity, legal = CATALOGUE[code]
            alert = {"id": str(uuid.uuid4()), "file_id": file_id, "code": code, "severity": severity,
                     "legal_basis_key": legal, "evidence": evidence,
                     "doc_id": next((e["doc_id"] for e in evidence if e.get("doc_id")), None)}
            conn.execute(text("INSERT INTO alerts (id, file_id, doc_id, code, severity, legal_basis_key, evidence,"
                              " created_at) VALUES (:id, :f, :d, :c, :s, :l, :e, :t)"),
                         {"id": alert["id"], "f": file_id, "d": alert["doc_id"], "c": code, "s": severity,
                          "l": legal, "e": json.dumps(evidence, ensure_ascii=False, default=str), "t": now})
            saved.append(alert)
    _notify_critical(file_id, [a for a in saved if a["severity"] == "critical"])
    for a in saved:
        audit.write("alert.raised", actor="agent", file_id=file_id, step="red_flags", result="flagged",
                    input_ref=f"alert:{a['id']}", input_summary=f"code={a['code']} severity={a['severity']}",
                    reason=f"legal_basis={a['legal_basis_key']}")
    return saved


def open_alerts(file_id: str) -> list[dict]:
    with db.engine().connect() as conn:
        rows = conn.execute(text("SELECT * FROM alerts WHERE file_id = :f AND status <> 'dismissed'"
                                 " ORDER BY created_at"), {"f": file_id}).mappings().all()
    return [{**dict(r), "evidence": json.loads(r["evidence"] or "[]")} for r in rows]


def _notify_critical(file_id: str, critical: list[dict]) -> None:
    """Accountants only (never the client). Can be turned off in the platform settings."""
    if not critical:
        return
    from app import platform
    try:
        if not platform.setting("notify_critical_alerts"):
            return
        with db.engine().connect() as conn:
            cid = conn.execute(text("SELECT client_id FROM files WHERE id=:f"), {"f": file_id}).scalar()
    except Exception:
        return
    platform.notify_accountants(cid, "criticalAlert", {"client": platform.client_name(cid),
                                                       "codes": [a["code"] for a in critical]},
                                f"/dossiers/{file_id}", severity="critical")

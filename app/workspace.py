"""One role-scoped snapshot of our real data, shaped for the team's front (ComptaFlow types).

The server decides what each role sees:
- accountant: every client file, documents, extraction, alerts, approvals, audit (names resolved for display);
- client: only its own company, neutral statuses, messages that were approved and sent, visible documents;
- admin: users, companies, accountants, settings, monitoring; never the content of a client file.
Amounts are stored in millimes and converted to TND (float, 3 decimals) only here, for display.
"""
from __future__ import annotations

import json
import re
import uuid
from collections import Counter, defaultdict
from datetime import UTC, date, datetime, timedelta
from pathlib import Path

from sqlalchemy import bindparam
from sqlalchemy import text as sql

from app import audit, db, dms, gateway_client, insights, platform
from app.agent.states import State

TOKEN_RX = re.compile(r"\[[A-Z]+_\d+\]")
CLIENT_MSG_KINDS = ("client_message", "reminder")
MONTHS = ["Jan", "Fév", "Mar", "Avr", "Mai", "Jun", "Jul", "Aoû", "Sep", "Oct", "Nov", "Déc"]


def _now() -> datetime:
    return datetime.now(UTC).replace(tzinfo=None)


def _iso(v) -> str | None:  # noqa: ANN001
    if v is None:
        return None
    if isinstance(v, str):
        return v
    if isinstance(v, datetime):  # display form, UTC, minutes (what the screens show and sort on)
        return v.strftime("%Y-%m-%d %H:%M")
    return v.isoformat()


def tnd(m: int | None) -> float:
    return round((m or 0) / 1000, 3)


def _opt_tnd(m: int | None) -> float | None:
    """None when the value was not found in the document."""
    return None if m is None else tnd(m)


def _rows(q: str, params: dict | None = None, expand: tuple = ()) -> list[dict]:
    stmt = sql(q)
    for name in expand:
        stmt = stmt.bindparams(bindparam(name, expanding=True))
    with db.engine().connect() as conn:
        return [dict(r) for r in conn.execute(stmt, params or {}).mappings()]


def _names(file_ids: list[str], texts: list[str]) -> dict[str, str]:
    """Resolve the tokens found in texts (accountant display only). Fails soft: tokens stay masked."""
    tokens = set()
    for t in texts:
        tokens |= set(TOKEN_RX.findall(t or ""))
    if not tokens:
        return {}
    out: dict[str, str] = {}
    try:
        out |= gateway_client.resolve_tokens([gateway_client.GLOBAL], tokens)
        rest = {t for t in tokens if out.get(t, t) == t}
        for i in range(0, len(file_ids), 4):
            if not rest:
                break
            got = gateway_client.resolve_tokens(file_ids[i:i + 4] + [gateway_client.GLOBAL], rest)
            out |= {k: v for k, v in got.items() if v != k}
            rest = {t for t in rest if out.get(t, t) == t}
    except gateway_client.GatewayUnavailable:
        return {}
    return out


def _sub(text: str | None, names: dict[str, str]) -> str:
    return TOKEN_RX.sub(lambda m: names.get(m.group(0), m.group(0)), text or "")


def _file_type(name: str | None) -> str:
    ext = (name or "").rsplit(".", 1)[-1].upper()
    return {"JPEG": "JPG", "XML": "PDF"}.get(ext, ext if ext in ("PDF", "PNG", "JPG", "CSV") else "PDF")


# ------------------------------------------------------------------ status mapping
REQ_STATUS = {State.RECEIVED: "received", State.CLASSIFIED: "processing", State.CHECKING_DOCS: "processing",
              State.EXTRACTING: "processing", State.VALIDATED: "processing", State.DRAFTED: "processing",
              State.NEEDS_HUMAN: "processing", State.EDITED: "waiting_validation", State.REJECTED: "processing",
              State.WAITING_DOCS: "waiting_documents", State.WAITING_VALIDATION: "waiting_validation",
              State.APPROVED: "completed", State.SENT: "completed", State.DONE: "completed"}
REQ_TYPE = {"invoice_to_record": "invoice_processing", "bank_statement": "bank_analysis",
            "tax_question": "accounting_question", "vat_declaration": "tax_documentation",
            "missing_document": "tax_documentation", "payroll": "other"}
DOC_CATEGORY = {"purchase_invoice": "invoices", "sales_invoice": "invoices", "bank_statement": "bank_statements",
                "receipt": "receipts", "withholding_certificate": "tax_documents", "vat_return": "tax_documents"}
DOC_STATUS = {"present": "analyzed", "pending": "processing", "invalid": "needs_review", "unreadable": "error"}
# What the client may see: neutral progress only (no "invalid" verdict, no reason).
CLIENT_DOC_STATUS = {"present": "analyzed", "pending": "processing", "invalid": "processing", "unreadable": "needs_review"}
ALERT_TYPE = {"duplicate": "duplicate_invoice", "vat": "unexpected_vat", "line": "line_mismatch",
              "iban": "unusual_payment", "amount": "unusual_payment"}
SEVERITY = {"critical": ("critical", 92), "warning": ("high", 74), "info": ("low", 35)}
ALERT_STATUS = {"open": "open", "acknowledged": "investigating", "resolved": "resolved", "dismissed": "dismissed"}


def _priority(urgency: str | None, prio: int) -> str:
    if urgency == "high" or prio >= 80:
        return "urgent" if prio >= 90 else "high"
    return "low" if urgency == "low" else "normal"


def _timeline(file_id: str, state: str, created: datetime, updated: datetime) -> list[dict]:
    order = ["submitted", "docs_received", "ai_analysis", "accountant_review", "validation_completed", "completed"]
    reached = {"received": 1, "processing": 3, "waiting_documents": 2, "waiting_validation": 4,
               "completed": 6}[REQ_STATUS.get(state, "processing")]
    out = []
    for i, key in enumerate(order):
        status = "completed" if i < reached else "current" if i == reached else "upcoming"
        if key == "docs_received" and state == State.WAITING_DOCS:
            status = "attention"
        out.append({"id": f"{file_id}-{key}", "requestId": file_id, "stepKey": key, "title": key, "description": "",
                    "date": _iso(created if i == 0 else updated) if status == "completed" else "",
                    "status": status, "actorLabel": "MIZAN AI" if key == "ai_analysis" else ""})
    return out


# ------------------------------------------------------------------ shared pieces
def _companies() -> list[dict]:
    out = []
    for c in platform.companies():
        out.append({"id": c["id"], "name": c["display_name"], "matriculeFiscal": c.get("tax_id") or "",
                    "taxRegime": {"reel": "Régime réel", "forfait": "Forfaitaire"}.get(c.get("regime") or "", ""),
                    "rneNumber": c.get("rne_number") or "", "sector": c.get("sector") or "",
                    "contactPerson": c.get("contact_person") or "", "email": c.get("contact_email") or "",
                    "phone": c.get("contact_phone") or "", "city": c.get("city") or "",
                    "assignedAccountantId": (c.get("accountants") or [""])[0],
                    "accountantIds": c.get("accountants") or [],
                    "status": {"onboarding": "pending_onboarding"}.get(c.get("status"), c.get("status") or "active"),
                    "monthlyVolumeTnd": 0, "createdAt": _iso(c.get("created_at")) or "",
                    "regime": c.get("regime"), "preferredLanguage": c.get("preferred_language"),
                    "vatRegistered": c.get("vat_registered")})
    vol = {r["client_id"]: r["m"] for r in _rows(
        "SELECT client_id, SUM(ttc_m) AS m FROM invoices WHERE date >= :d GROUP BY client_id",
        {"d": date.today() - timedelta(days=31)})}
    for c in out:
        c["monthlyVolumeTnd"] = tnd(int(vol.get(c["id"]) or 0))
    return out


def _users() -> list[dict]:
    rows = _rows("SELECT u.username, u.role, u.client_id, c.display_name, u.active, u.pending_approval, u.created_at,"
                 " u.full_name,"
                 " u.email, u.phone, u.last_login_at, u.locale FROM users u LEFT JOIN clients c ON c.id = u.client_id"
                 " ORDER BY FIELD(u.role,'admin','accountant','client'), u.username")
    return [{"id": r["username"], "name": r["full_name"] or r["username"], "email": r["email"] or "",
             "phone": r["phone"] or "", "role": r["role"],
             "status": "active" if r["active"] else "pending" if r["pending_approval"] else "suspended",
             "createdAt": _iso(r["created_at"]), "lastLogin": _iso(r["last_login_at"]) or "",
             "clientId": r["client_id"] or None, "companyName": r["display_name"] or None,
             "accountantId": r["username"] if r["role"] == "accountant" else None,
             "initials": (r["full_name"] or r["username"])[:2].upper(), "locale": r["locale"]} for r in rows]


def _accountants() -> list[dict]:
    durations = _rows("SELECT o.approved_by AS u, AVG(TIMESTAMPDIFF(MINUTE, o.created_at, o.approved_at)) AS m"
                      " FROM outbox o WHERE o.approved_by IS NOT NULL GROUP BY o.approved_by")
    avg = {r["u"]: int(r["m"] or 0) for r in durations}
    edits = {r["u"]: (int(r["n"]), int(r["e"] or 0)) for r in _rows(
        "SELECT approved_by AS u, COUNT(*) AS n, SUM(edited) AS e FROM outbox WHERE approved_by IS NOT NULL"
        " GROUP BY approved_by")}
    out = []
    for a in platform.accountants():
        n, e = edits.get(a["username"], (0, 0))
        out.append({"id": a["username"], "name": a.get("full_name") or a["username"], "email": a.get("email") or "",
                    "phone": a.get("phone") or "", "title": "Expert-comptable", "specialty": "",
                    "status": "active" if a.get("active", True) else "inactive",
                    "assignedClientIds": a.get("clients", []), "pendingTasks": a.get("pending_firm", 0),
                    "validationsCompleted": a.get("approved", 0), "avgProcessingMinutes": avg.get(a["username"], 0),
                    # share of drafts approved without edits: a real quality signal, not a guess
                    "accuracyScore": round(100 * (n - e) / n) if n else 0,
                    "lastLogin": _iso(a.get("last_login_at")) or ""})
    return out


def _settings() -> dict:
    s = platform.settings()
    return {"platformName": s["platform_name"], "supportEmail": s["support_email"], "defaultCurrency": "TND",
            "defaultLanguage": s["default_language"], "ocrConfidenceThreshold": s.get("ocr_confidence_threshold", 70),
            "aiAutoPreClassify": True, "requireHumanValidation": True, "emailNotifications": False,
            "criticalAnomalyAlerts": s["notify_critical_alerts"], "auditRetentionYears": 10,
            "documentRetentionYears": 10, "mfaRequired": False, "sessionTimeoutMinutes": 480,
            "allowClientSelfUpload": s["allow_client_self_upload"], "locked": s["locked"]}


PERM_MAP = {  # their permission keys -> what our server enforces (read-only)
    "manage_users": {"admin": True, "accountant": False, "client": False},
    "manage_accountants": {"admin": True, "accountant": False, "client": False},
    "manage_clients": {"admin": True, "accountant": False, "client": False},
    "upload_documents": {"admin": False, "accountant": True, "client": True},
    "view_documents": {"admin": False, "accountant": True, "client": True},
    "delete_documents": {"admin": False, "accountant": False, "client": False},
    "create_requests": {"admin": False, "accountant": True, "client": True},
    "process_requests": {"admin": False, "accountant": True, "client": False},
    "approve_validations": {"admin": False, "accountant": True, "client": False},
    "export_reports": {"admin": False, "accountant": True, "client": False},
    "access_monitoring": {"admin": True, "accountant": True, "client": False},
    "manage_system_settings": {"admin": True, "accountant": False, "client": False},
}


def _permissions() -> dict:
    return {role: {k: v[role] for k, v in PERM_MAP.items()} for role in ("admin", "accountant", "client")}


def _notifications(username: str) -> list[dict]:
    n = platform.notifications(username, limit=50)
    sev = {"critical": "danger", "info": "info"}
    return [{"id": x["id"], "kind": x["kind"], "params": x["params"], "title": x["kind"], "description": "",
             "time": x["created_at"], "read": x["read"], "route": x["route"],
             "severity": sev.get(x["severity"], "info")} for x in n["items"]]


def _audit_rows(limit: int, client_files: set[str] | None = None) -> list[dict]:
    from app.audit.log import recent
    rows = recent(limit=limit)
    if client_files is not None:
        rows = [r for r in rows if r.get("file_id") in client_files]
    return rows


def _activity(rows: list[dict], file_client: dict[str, str]) -> list[dict]:
    out = []
    for r in rows:
        actor = r.get("actor") or "system"
        res = r.get("result") or "ok"
        status = {"blocked": "rejected", "flagged": "pending_approval", "error": "rejected"}.get(res, "auto_logged")
        if r["action"] == "outbox.approved":
            status = "approved"
        elif r["action"] == "outbox.rejected":
            status = "rejected"
        elif r["action"] == "outbox.proposed":
            status = "pending_approval"
        out.append({"id": str(r.get("id") or r.get("hash") or uuid.uuid4()),
                    "actorType": "ai" if actor in ("agent", "copilot", "gateway", "system") else "user",
                    "actorName": r.get("actor_id") or actor, "agentId": "document" if actor == "agent" else None,
                    "action": r["action"], "relatedDocument": r.get("input_ref") or r.get("file_id") or "",
                    "client": file_client.get(r.get("file_id") or "", ""), "timestamp": _iso(r["ts"]),
                    "result": r.get("input_summary") or r.get("reason") or res, "approvalStatus": status,
                    "step": r.get("step"), "dataClass": r.get("data_class")})
    return out


def _events(rows: list[dict]) -> list[dict]:
    def cat(a: str) -> str:
        if a.startswith("auth."):
            return "login"
        if a.startswith(("dms.upload", "document.")):
            return "upload"
        if a.startswith(("llm.", "agent.", "extract", "classify")):
            return "ai_processing"
        if a.startswith("outbox."):
            return "validation"
        if a.startswith(("intake", "request")):
            return "client_request"
        if a.startswith(("security", "injection", "user.", "settings.")):
            return "security"
        return "accountant_action"
    out = []
    for r in rows:
        res = r.get("result") or "ok"
        out.append({"id": str(r.get("id") or uuid.uuid4()), "timestamp": _iso(r["ts"]),
                    "userName": r.get("actor_id") or r.get("actor") or "system",
                    "userRole": {"agent": "ai_agent", "copilot": "ai_agent", "gateway": "ai_agent",
                                 "system": "ai_agent"}.get(r.get("actor"), r.get("actor") or "ai_agent"),
                    "category": cat(r["action"]), "action": r["action"], "target": r.get("input_ref") or "",
                    "details": " · ".join(str(x) for x in (r.get("input_summary"), r.get("reason")) if x),
                    # Admin view: who/what/where, never content (inputs are hashed or summarised in the log).
                    "meta": {k: (str(r[k]) if r.get(k) is not None else None)
                             for k in ("actor", "step", "file_id", "model", "data_class", "target", "duration_ms",
                                       "result", "input_ref", "hash", "prev_hash")},
                    "severity": "critical" if res == "blocked" else "warning" if res in ("flagged", "error") else "info"})
    return out


def _series_platform() -> list[dict]:
    """Last 6 months: documents received, approvals, invoice volume (TND). Real counts."""
    start = (date.today().replace(day=1) - timedelta(days=125)).replace(day=1)
    docs = Counter({r["p"]: r["n"] for r in _rows(
        "SELECT DATE_FORMAT(created_at,'%Y-%m') AS p, COUNT(*) AS n FROM documents WHERE created_at >= :s GROUP BY p",
        {"s": start})})
    vals = Counter({r["p"]: r["n"] for r in _rows(
        "SELECT DATE_FORMAT(approved_at,'%Y-%m') AS p, COUNT(*) AS n FROM outbox WHERE approved_at >= :s GROUP BY p",
        {"s": start})})
    vol = {r["p"]: int(r["m"] or 0) for r in _rows(
        "SELECT DATE_FORMAT(date,'%Y-%m') AS p, SUM(ttc_m) AS m FROM invoices WHERE date >= :s GROUP BY p",
        {"s": start})}
    out, d = [], start
    for _ in range(6):
        p = d.strftime("%Y-%m")
        out.append({"month": MONTHS[d.month - 1], "period": p, "documents": docs[p], "validations": vals[p],
                    "volumeTnd": tnd(vol.get(p))})
        d = (d + timedelta(days=32)).replace(day=1)
    return out


def _series_financial(client_ids: list[str] | None) -> list[dict]:
    """Monthly sales vs purchases from extracted invoices, and the share of files completed. Real data."""
    start = (date.today().replace(day=1) - timedelta(days=330)).replace(day=1)
    where = " AND client_id IN :c" if client_ids is not None else ""
    params: dict = {"s": start}
    if client_ids is not None:
        params["c"] = client_ids or ["-"]
    rows = _rows("SELECT DATE_FORMAT(date,'%Y-%m') AS p, direction, SUM(ttc_m) AS m FROM invoices"
                 f" WHERE date >= :s{where} GROUP BY p, direction", params, ("c",) if client_ids is not None else ())
    by: dict[str, dict] = defaultdict(lambda: {"sales": 0, "purchase": 0})
    for r in rows:
        by[r["p"]]["sales" if r["direction"] == "sales" else "purchase"] += int(r["m"] or 0)
    fw = " AND client_id IN :c" if client_ids is not None else ""
    done = {r["p"]: (int(r["d"] or 0), int(r["n"])) for r in _rows(
        "SELECT DATE_FORMAT(created_at,'%Y-%m') AS p, COUNT(*) AS n, SUM(state='DONE') AS d FROM files"
        f" WHERE created_at >= :s{fw} GROUP BY p", params, ("c",) if client_ids is not None else ())}
    out, d = [], start
    for _ in range(12):
        p = d.strftime("%Y-%m")
        dn, n = done.get(p, (0, 0))
        out.append({"month": MONTHS[d.month - 1], "period": p, "income": tnd(by[p]["sales"]),
                    "expenses": tnd(by[p]["purchase"]), "reconciledRate": round(100 * dn / n) if n else 0})
        d = (d + timedelta(days=32)).replace(day=1)
    return out


# ------------------------------------------------------------------ records (invoicing, tasks, ...)
RECORD_KINDS = {
    # kind: (who may write, who may read)
    "customer": ({"client"}, {"client", "accountant"}),
    "supplier": ({"client"}, {"client", "accountant"}),
    "product": ({"client"}, {"client", "accountant"}),
    "invoice": ({"client", "accountant"}, {"client", "accountant"}),
    "quote": ({"client"}, {"client", "accountant"}),
    "delivery_note": ({"client"}, {"client", "accountant"}),
    "credit_note": ({"client"}, {"client", "accountant"}),
    "payment": ({"client"}, {"client", "accountant"}),
    "invoicing_settings": ({"client"}, {"client", "accountant"}),
    "task": ({"accountant"}, {"accountant"}),
    "onboarding_doc": ({"accountant", "admin"}, {"accountant", "admin"}),
    "folder": ({"accountant"}, {"accountant", "client"}),
    "bank_tx": ({"accountant"}, {"accountant"}),
}
TOTALED = {"invoice", "quote", "delivery_note", "credit_note"}


class RecordError(ValueError):
    pass


def _m(v) -> int:  # noqa: ANN001
    try:
        return round(float(v or 0) * 1000)
    except (TypeError, ValueError):
        return 0


def compute_totals(items: list[dict], timbre: float = 0) -> dict:
    """Server-side totals in integer millimes (same rounding as the front's display helper)."""
    ht = tva = 0
    for it in items or []:
        qty = max(0.0, float(it.get("qty") or 0))
        price_m = max(0, _m(it.get("unitPriceHt")))
        disc = min(100.0, max(0.0, float(it.get("discountPct") or 0)))
        line = round(qty * price_m * (1 - disc / 100))
        rate = max(0.0, float(it.get("tvaRate") or 0))
        ht += line
        tva += round(line * rate / 100)
    timbre_m = max(0, _m(timbre))
    return {"ht_m": ht, "tva_m": tva, "timbre_m": timbre_m, "ttc_m": ht + tva + timbre_m}


def records(kinds: set[str], client_ids: list[str] | None) -> dict[str, list[dict]]:
    where = " AND client_id IN :c" if client_ids is not None else ""
    params: dict = {"k": list(kinds)}
    if client_ids is not None:
        params["c"] = client_ids or ["-"]
    rows = _rows(f"SELECT kind, data FROM workspace_records WHERE kind IN :k{where} ORDER BY created_at",
                 params, ("k", "c") if client_ids is not None else ("k",))
    out: dict[str, list[dict]] = {k: [] for k in kinds}
    for r in rows:
        out[r["kind"]].append(json.loads(r["data"]))
    return out


def save_record(kind: str, data: dict, *, role: str, username: str, client_id: str | None) -> dict:
    if kind not in RECORD_KINDS or role not in RECORD_KINDS[kind][0]:
        raise PermissionError(kind)
    rid = str(data.get("id") or "")[:64] or f"{kind}-{uuid.uuid4()}"
    owner = client_id if role == "client" else str(data.get("clientId") or "")
    if not owner:
        raise RecordError("clientId required")
    with db.engine().connect() as conn:
        if not conn.execute(sql("SELECT 1 FROM clients WHERE id=:c"), {"c": owner}).first():
            raise RecordError("unknown client")
        prev = conn.execute(sql("SELECT client_id, kind, data FROM workspace_records WHERE id=:id"), {"id": rid}).first()
    if prev and (prev[0] != owner or prev[1] != kind):
        raise PermissionError("not yours")
    if role == "accountant" and kind == "invoice":  # the firm may only mark a client invoice as reviewed
        if not prev:
            raise PermissionError("accountants review invoices, they do not issue them")
        old = json.loads(prev[2])
        data = {**old, "accountantReviewed": bool(data.get("accountantReviewed")),
                "accountantNote": str(data.get("accountantNote") or "")[:1000]}
    data = {**data, "id": rid, "clientId": owner}
    total_m = None
    if kind in TOTALED:
        t = compute_totals(data.get("items") or [], data.get("timbreFiscal") or 0)
        data |= {"totalHt": tnd(t["ht_m"]), "totalTva": tnd(t["tva_m"]), "timbreFiscal": tnd(t["timbre_m"]),
                 "totalTtc": tnd(t["ttc_m"])}
        total_m = t["ttc_m"]
        if kind == "invoice":
            paid_m = sum(_m(p.get("amountTnd")) for p in records({"payment"}, [owner])["payment"]
                         if p.get("invoiceId") == rid)
            paid_m = max(paid_m, _m(data.get("amountPaid")) if not prev else paid_m)
            data["amountPaid"], data["remainingBalance"] = tnd(paid_m), tnd(max(0, total_m - paid_m))
            if data.get("status") not in ("draft", "cancelled"):
                data["status"] = "paid" if paid_m >= total_m > 0 else "partially_paid" if paid_m else \
                    ("overdue" if (data.get("dueDate") or "9999") < date.today().isoformat() else data.get("status") or "sent")
    if kind == "payment":
        total_m = _m(data.get("amountTnd"))
    blob = json.dumps(data, ensure_ascii=False)
    if len(blob) > 200_000:
        raise RecordError("too large")
    now = _now()
    with db.engine().begin() as conn:
        conn.execute(sql("INSERT INTO workspace_records (id, client_id, kind, data, total_m, created_by, created_at,"
                         " updated_at) VALUES (:id,:c,:k,:d,:t,:u,:n,:n) ON DUPLICATE KEY UPDATE data=:d, total_m=:t,"
                         " updated_at=:n"), {"id": rid, "c": owner, "k": kind, "d": blob, "t": total_m, "u": username,
                                             "n": now})
    audit.write(f"workspace.{kind}.{'updated' if prev else 'created'}", actor=role, actor_id=username, step="workspace",
                input_ref=f"{kind}:{rid}", input_summary=f"client={owner}" + (f" total_m={total_m}" if total_m else ""))
    if kind == "payment" and data.get("invoiceId"):  # keep the invoice balance right
        inv = records({"invoice"}, [owner])["invoice"]
        for i in inv:
            if i.get("id") == data["invoiceId"]:
                save_record("invoice", i, role="client", username=username, client_id=owner)
    return data


def delete_record(kind: str, rid: str, *, role: str, username: str, client_id: str | None) -> None:
    if kind not in RECORD_KINDS or role not in RECORD_KINDS[kind][0] or kind in ("invoice", "payment", "credit_note"):
        raise PermissionError(kind)  # issued accounting documents are never deleted, only cancelled
    q = "DELETE FROM workspace_records WHERE id=:id AND kind=:k" + (" AND client_id=:c" if role == "client" else "")
    with db.engine().begin() as conn:
        n = conn.execute(sql(q), {"id": rid, "k": kind, "c": client_id}).rowcount
    if n:
        audit.write(f"workspace.{kind}.deleted", actor=role, actor_id=username, step="workspace",
                    input_ref=f"{kind}:{rid}")


# ------------------------------------------------------------------ files, documents, alerts, outbox
def _files(client_ids: list[str] | None) -> list[dict]:
    where = "WHERE f.client_id IN :c" if client_ids is not None else ""
    params = {"c": client_ids or ["-"]} if client_ids is not None else {}
    return _rows("SELECT f.id, f.state, f.priority, f.state_reason, f.required_docs, f.created_at, f.updated_at, f.plan,"
                 " f.client_id, c.display_name AS client_name, c.contact_email, r.channel, r.type, r.language,"
                 " r.urgency, r.body_masked, r.received_at FROM files f JOIN requests r ON r.id = f.request_id"
                 f" LEFT JOIN clients c ON c.id = f.client_id {where} ORDER BY f.updated_at DESC LIMIT 300",
                 params, ("c",) if client_ids is not None else ())


def _documents(client_ids: list[str] | None, visible_only: bool) -> list[dict]:
    conds = []
    params: dict = {}
    if client_ids is not None:
        conds.append("f.client_id IN :c")
        params["c"] = client_ids or ["-"]
    if visible_only:
        conds.append("d.client_visible = 1")
    where = ("WHERE " + " AND ".join(conds)) if conds else ""
    return _rows("SELECT d.id, d.file_id, d.filename, d.ext, d.kind, d.doc_type, d.source_format, d.status,"
                 " d.sha256, d.ocr_confidence, i.confidence AS inv_confidence,"
                 " (d.text_masked REGEXP '(^|[^A-Za-z])(TND|DT)([^A-Za-z]|$)') AS currency_tnd,"
                 " d.status_reason, d.folder, d.period, d.client_visible, d.uploaded_by, d.created_at, f.client_id,"
                 " c.display_name AS client_name, i.id AS inv_id, i.direction, i.supplier_token, i.buyer_token,"
                 " i.supplier_tax_id_token, i.number, i.date AS inv_date, i.invoice_lines, i.ht_m, i.vat_m,"
                 " i.timbre_m, i.ttc_m, i.checks FROM documents d JOIN files f ON f.id = d.file_id"
                 " LEFT JOIN clients c ON c.id = f.client_id LEFT JOIN invoices i ON i.doc_id = d.id"
                 f" {where} ORDER BY d.created_at DESC LIMIT 500", params, ("c",) if client_ids is not None else ())


def _alerts(client_ids: list[str] | None) -> list[dict]:
    where = "WHERE f.client_id IN :c" if client_ids is not None else ""
    params = {"c": client_ids or ["-"]} if client_ids is not None else {}
    return _rows("SELECT a.*, f.client_id, c.display_name AS client_name, i.supplier_token, i.ttc_m, i.number"
                 " FROM alerts a JOIN files f ON f.id = a.file_id LEFT JOIN clients c ON c.id = f.client_id"
                 " LEFT JOIN invoices i ON i.doc_id = a.doc_id"
                 f" {where} ORDER BY a.created_at DESC LIMIT 300", params, ("c",) if client_ids is not None else ())


def _outbox(client_ids: list[str] | None, statuses: tuple) -> list[dict]:
    where = " AND f.client_id IN :c" if client_ids is not None else ""
    params: dict = {"s": list(statuses)}
    if client_ids is not None:
        params["c"] = client_ids or ["-"]
    return _rows("SELECT o.*, f.client_id, f.priority, c.display_name AS client_name, r.urgency FROM outbox o"
                 " JOIN files f ON f.id = o.file_id JOIN requests r ON r.id = f.request_id"
                 f" LEFT JOIN clients c ON c.id = f.client_id WHERE o.status IN :s{where}"
                 " ORDER BY o.created_at DESC LIMIT 300", params, ("s", "c") if client_ids is not None else ("s",))


def _reason_fr(reason: str) -> str:
    """The extraction reasons come from the gateway in English; the accountant reads French."""
    m = re.match(r"OCR confidence ([\d.]+) below ([\d.]+)", reason)
    if m:
        reason = f"Lecture OCR incertaine (confiance {m[1]} < {m[2]})" + reason[m.end():]
    for en, fr in (("transcribed by the local vision model: check against the image",
                    "Lu par le modèle local (vision) : vérifier les montants sur l'image"),
                   ("total TTC not found (transcribed by the local vision model)",
                    "total TTC introuvable (lecture par le modèle local)"),
                   ("image not readable (OCR and local vision model)", "image illisible (OCR et modèle local)"),
                   ("PDF without text layer", "PDF scanné sans texte"), ("total TTC not found", "total TTC introuvable"),
                   ("unsupported format", "format non pris en charge"),
                   ("XML not valid against the TEIF-inspired schema", "XML non conforme au schéma TEIF")):
        reason = reason.replace(en, fr)
    return reason


CHECK_FR = {  # what each validation rule means, for the accountant
    "FIELDS_PRESENT": "Champs obligatoires présents", "TOTAL_MISMATCH": "HT + TVA + timbre = TTC",
    "LINES_SUM": "Somme des lignes = HT", "VAT_SUM": "TVA des lignes = TVA", "VAT_RATE_UNUSUAL": "Taux de TVA connu",
    "TAX_ID_MISSING": "Matricule fiscal du fournisseur présent", "TAX_ID_MALFORMED": "Format du matricule fiscal",
    "DATE_FUTURE": "Date pas dans le futur", "DATE_TOO_OLD": "Facture pas trop ancienne",
    "DATE_OUT_OF_PERIOD": "Date dans la période", "DATE_INVALID": "Date lisible", "XML_SCHEMA": "Schéma XML (TEIF)",
    "LOW_CONFIDENCE": "Lecture fiable"}
SOURCE_FR = {"pdf_text": "texte du PDF", "xml": "facture électronique XML", "photo": "photo (OCR)",
             "unknown": "format inconnu"}
BLOCKING = {"TOTAL_MISMATCH", "VAT_SUM", "LINES_SUM", "XML_SCHEMA", "DATE_INVALID"}


def _analyzed(d: dict, names: dict) -> dict:
    """What the agent READ in one document, and nothing else. Every figure comes from the extraction stored in
    `invoices` (parsed from the document itself) and the validation checks run on it: a field that is not in the
    document is null and shown as absent; the confidence is the measured reading confidence times the share of
    checks passed, never a fixed number."""
    checks = json.loads(d["checks"]) if d.get("checks") else []
    checks = [c for c in checks if isinstance(c, dict)] if isinstance(checks, list) else []
    lines = json.loads(d["invoice_lines"]) if d.get("invoice_lines") else []
    lines = [li for li in lines if isinstance(li, dict)] if isinstance(lines, list) else []
    failed = [c for c in checks if not c.get("ok")]
    status = {"present": "analyzed", "pending": "analyzing", "invalid": "attention", "unreadable": "attention"}
    raw_reason = d.get("status_reason") or ""
    reason = _reason_fr(raw_reason)
    vision = "local vision model" in raw_reason
    is_invoice = bool(d.get("inv_id"))
    supplier = _sub(d.get("supplier_token"), names)
    tax_id = _sub(d.get("supplier_tax_id_token"), names)
    fields = {"Fournisseur": supplier, "Matricule fiscal": tax_id, "N° de facture": d.get("number"),
              "Date de facture": d.get("inv_date"), "Total HT": d.get("ht_m"), "TVA": d.get("vat_m"),
              "Total TTC": d.get("ttc_m")}
    missing = [f"{k} : absent du document" for k, v in fields.items() if is_invoice and v in (None, "")]
    if reason:
        missing.insert(0, reason)
    rates = sorted({li.get("vat_rate") for li in lines if isinstance(li.get("vat_rate"), int)})
    # Measured reading confidence: OCR score for a photo, 1.0 for a text PDF or XML (the text itself was read).
    reading = d.get("ocr_confidence")
    if reading is None:
        reading = d.get("inv_confidence")
    if d["status"] in ("invalid", "unreadable") and not is_invoice:
        confidence = None
    elif checks and reading is not None:
        confidence = round(100 * float(reading) * (len(checks) - len(failed)) / len(checks))
    else:
        confidence = None
    if d["status"] in ("invalid", "unreadable") or any(c.get("rule") in BLOCKING for c in failed):
        validity = "invalid"
    elif failed or vision or missing or not checks:
        validity = "warning"
    else:
        validity = "valid"
    src = SOURCE_FR.get(d.get("source_format") or "unknown", d.get("source_format") or "")
    facts = [f"Lu depuis : {src}."]
    if checks:
        facts.append(f"{len(checks) - len(failed)}/{len(checks)} contrôles réussis.")
    facts += [f"{CHECK_FR.get(c.get('rule'), c.get('rule'))} : {c.get('detail') or 'non vérifié'}." for c in failed]
    if vision:
        facts.append("Montants transcrits par le modèle local de vision : à comparer avec l'image.")
    return {"id": d["id"], "fileName": d["filename"] or "", "fileType": _file_type(d["filename"]), "size": "",
            "date": _iso(d["created_at"]), "client": d["client_name"] or "", "clientId": d["client_id"],
            "fileId": d["file_id"], "status": status.get(d["status"], "pending"),
            "previewUrl": f"/api/documents/{d['id']}/preview", "statusReason": raw_reason,
            # Only what the extractor read in the document: a field absent from it stays null/empty (shown as
            # "absent du document"), never a computed or default value.
            "extracted": {"supplierName": supplier, "supplierAddress": "",
                          "invoiceNumber": d.get("number") or "", "invoiceDate": _iso(d.get("inv_date")) or "",
                          "dueDate": "", "htAmount": _opt_tnd(d.get("ht_m")),
                          "vatRate": rates[0] if len(rates) == 1 else None,
                          "vatAmount": _opt_tnd(d.get("vat_m")), "timbreFiscal": _opt_tnd(d.get("timbre_m")),
                          "ttcAmount": _opt_tnd(d.get("ttc_m")),
                          "currency": "TND" if d.get("currency_tnd") else "",
                          "taxId": tax_id,
                          "lineItems": [{"description": _sub(str(li.get("label") or li.get("description") or ""), names),
                                         "qty": li.get("qty"),
                                         "unitPrice": _opt_tnd(li.get("unit_ht_m")),
                                         "total": _opt_tnd(li["qty"] * li["unit_ht_m"])
                                         if isinstance(li.get("qty"), int) and isinstance(li.get("unit_ht_m"), int)
                                         else None} for li in lines]},
            "analysis": {"confidenceScore": confidence, "validity": validity,
                         "missingInformation": missing,
                         "detectedInconsistencies": [f"{CHECK_FR.get(c.get('rule'), c.get('rule'))}"
                                                     + (f" : {c['detail']}" if c.get("detail") else "")
                                                     for c in failed],
                         "checks": [{"rule": c.get("rule"), "label": CHECK_FR.get(c.get("rule"), c.get("rule")),
                                     "ok": bool(c.get("ok")), "detail": c.get("detail") or ""} for c in checks],
                         "source": d.get("source_format"), "explanation": " ".join(facts),
                         "agent": "document", "analyzedAt": _iso(d["created_at"])}}


ANOMALY_TEXT = {  # (what the rule saw, what the accountant should do) - internal, never sent to a client
    "DUPLICATE_INVOICE": ("Une facture du même fournisseur avec le même numéro ou le même montant existe déjà.",
                          "Comparer les deux pièces avant toute comptabilisation ; ne payer qu'une fois."),
    "BANK_DETAILS_CHANGED": ("Les coordonnées bancaires de ce fournisseur diffèrent de celles déjà connues.",
                             "Confirmer le changement par un canal connu (téléphone habituel) avant tout paiement."),
    "NEW_SUPPLIER": ("Premier document reçu de ce fournisseur pour ce client.",
                     "Vérifier l'identité et le matricule fiscal du fournisseur."),
    "AMOUNT_OUTLIER": ("Le montant est très supérieur aux montants habituels de ce fournisseur pour ce client.",
                       "Demander le justificatif (bon de commande, contrat) avant validation."),
    "TOTAL_MISMATCH": ("HT + TVA + timbre ne donnent pas le TTC indiqué sur la facture.",
                       "Recalculer la facture et demander une facture rectificative si l'écart est confirmé."),
    "TAX_ID_MISSING": ("Le matricule fiscal du fournisseur est absent ou illisible.",
                       "Demander une facture comportant le matricule fiscal."),
    "PROMPT_INJECTION": ("Le document contient des instructions adressées à l'agent ; elles ont été ignorées.",
                         "Examiner le document manuellement ; ne pas suivre ses instructions."),
    "EINVOICE_EXPECTED": ("Cette facture aurait dû être émise au format électronique.",
                          "Vérifier l'obligation de facturation électronique avec le client."),
    "EINVOICE_UNSURE": ("Le format électronique de cette facture n'a pas pu être confirmé.",
                        "Vérifier le format de la facture."),
}
LEGAL_BASIS = json.loads((Path(__file__).resolve().parent / "rules" / "legal_basis.json").read_text())["entries"] \
    if (Path(__file__).resolve().parent / "rules" / "legal_basis.json").exists() else {}


def _anomaly(a: dict, names: dict) -> dict:
    evidence = json.loads(a["evidence"]) if a.get("evidence") else []
    level, score = SEVERITY.get(a["severity"], ("medium", 55))
    type_key = next((v for k, v in ALERT_TYPE.items() if k in a["code"].lower()), "line_mismatch")
    return {"id": a["id"], "type": a["code"], "typeKey": type_key, "code": a["code"],
            "supplier": _sub(a.get("supplier_token"), names), "client": a.get("client_name") or "",
            "clientId": a.get("client_id"), "fileId": a["file_id"], "amount": tnd(a.get("ttc_m")),
            "detectionDate": _iso(a["created_at"]), "riskLevel": level, "riskScore": score,
            "status": ALERT_STATUS.get(a["status"], "open"), "description": a["code"],
            "relatedDocuments": [x for x in [a.get("number")] if x], "relatedTransactions": [],
            "detectedValues": [{"label": str(e.get("field", "")), "value": _sub(str(e.get("value_ref", "")), names)}
                               for e in evidence if isinstance(e, dict)],
            "expectedValues": [],
            "aiExplanation": " ".join(x for x in [ANOMALY_TEXT.get(a["code"], ("", ""))[0],
                                                  (LEGAL_BASIS.get(a.get("legal_basis_key") or "", {})
                                                   .get("plain_explanation_fr") or "")] if x),
            "recommendedAction": ANOMALY_TEXT.get(a["code"], ("", "Examiner le document."))[1],
            "legalBasisKey": a.get("legal_basis_key"), "agent": "detective",
            "decidedBy": a.get("decided_by"), "decidedAt": _iso(a.get("decided_at"))}


def _validation(o: dict, names: dict, alerts_by_file: dict) -> dict:
    payload = json.loads(o["payload"]) if isinstance(o["payload"], str) else o["payload"]
    why = json.loads(o["why"]) if isinstance(o.get("why"), str) else (o.get("why") or {})
    cat = {"export": "accounting_entry", "master_data_change": "accounting_entry", "close_file": "tax_filing"}
    st = {"pending_approval": "pending", "approved": "approved", "sent": "approved", "rejected": "rejected"}
    fa = alerts_by_file.get(o["file_id"], [])
    return {"id": o["id"], "fileId": o["file_id"], "kind": o["kind"],
            "pendingAction": _sub(payload.get("subject") or o["kind"], names),
            "actionCategory": cat.get(o["kind"], "reconciliation" if fa else "accounting_entry"),
            "client": o.get("client_name") or "", "clientId": o.get("client_id"),
            "relatedDocument": ", ".join(str(d.get("filename") or d.get("id") or d) if isinstance(d, dict) else str(d)
                                         for d in why.get("documents", [])[:3]),
            "aiRecommendation": _sub(payload.get("body") or "", names), "date": _iso(o["created_at"]),
            "priority": _priority(o.get("urgency"), o.get("priority") or 0), "status": st.get(o["status"], "pending"),
            "agent": "assistant", "confidence": 90 if not fa else 70,
            "evidenceUsed": [_sub(s, names) for s in why.get("summary", []) if isinstance(s, str)],
            "extractedData": [{"label": str(c.get("label") or c.get("doc_type")), "value": str(c.get("status"))}
                              for c in why.get("checklist", []) if isinstance(c, dict)],
            "explanation": _sub(" · ".join(s for s in why.get("summary", []) if isinstance(s, str)), names),
            "potentialRisks": [a["code"] for a in fa], "reviewerNote": o.get("rejected_reason") or None,
            "subject": _sub(payload.get("subject") or "", names), "body": _sub(payload.get("body") or "", names),
            "language": payload.get("language"), "proposedBy": o.get("proposed_by"), "edited": bool(o.get("edited"))}


def _request(f: dict, names: dict, docs: list[dict], draft: dict | None, *, client_view: bool) -> dict:
    req = json.loads(f["required_docs"]) if f.get("required_docs") else []
    present = {d.get("doc_type") for d in docs if d["status"] == "present"}
    required = [str(r.get("label") or r.get("doc_type")) if isinstance(r, dict) else str(r) for r in req]
    missing = [str(r.get("label") or r.get("doc_type")) if isinstance(r, dict) else str(r) for r in req
               if (r.get("doc_type") if isinstance(r, dict) else r) not in present]
    status = REQ_STATUS.get(f["state"], "processing")
    if client_view and status == "waiting_validation":
        status = "processing"  # the client never sees the firm's internal steps
    body = f.get("body_masked") or ""
    out = {"id": f["id"], "clientId": f["client_id"], "assignedAccountantId": "", "clientName": f["client_name"] or "",
           "contactEmail": f.get("contact_email") or "", "subject": (body.strip().split("\n")[0])[:120],
           "category": f.get("type") or "other", "requestType": REQ_TYPE.get(f.get("type") or "", "other"),
           "period": (f["received_at"] or f["created_at"]).strftime("%Y-%m"),
           "dateReceived": _iso(f["received_at"] or f["created_at"]),
           "priority": _priority(f.get("urgency"), f.get("priority") or 0), "status": status,
           "originalMessage": body, "aiInterpretation": "", "requiredDocuments": required,
           "receivedDocuments": [d["filename"] for d in docs], "missingDocuments": missing,
           "suggestedResponse": "", "draftSent": f["state"] in (State.SENT, State.DONE),
           "attachedDocumentIds": [d["id"] for d in docs], "channel": f.get("channel"), "state": f["state"],
           "timeline": _timeline(f["id"], f["state"], f["created_at"], f["updated_at"])}
    if not client_view:
        plan = json.loads(f["plan"]) if f.get("plan") else None
        out["subject"] = _sub(out["subject"], names)
        out["originalMessage"] = _sub(body, names)
        out["aiInterpretation"] = (f"{f.get('type') or '?'} · {f.get('language') or '?'} · {f.get('urgency') or '?'}"
                                   + (f" · {f['state_reason']}" if f.get("state_reason") else ""))
        out["plan"] = plan
        out["suggestedResponse"] = _sub(draft["body"], names) if draft else ""
    return out


def superseded(docs: list[dict]) -> set[str]:
    """Documents replaced by a newer one; they stay stored and audited, but the Documents screens show only the
    current version. Replaced = (1) the same content (SHA-256) uploaded again for the same client, (2) the same
    file name re-uploaded in the same folder for the same client, or (3) an unreadable/invalid document of a
    request once a readable one arrived later in that same request (e.g. a blurred photo, then a clean one)."""
    out: set[str] = set()
    latest: dict[tuple, dict] = {}
    for d in sorted(docs, key=lambda x: x["created_at"]):  # oldest first: each newer one replaces the previous
        keys = [("sha", d["client_id"], d.get("sha256"))] if d.get("sha256") else []
        keys.append(("name", d["client_id"], d.get("folder") or "", (d.get("filename") or "").lower()))
        for k in keys:
            if k in latest and latest[k]["id"] != d["id"]:
                out.add(latest[k]["id"])
            latest[k] = d
    readable_after: dict[str, object] = {}
    for d in docs:
        if d["status"] == "present":
            t = readable_after.get(d["file_id"])
            readable_after[d["file_id"]] = max(t, d["created_at"]) if t else d["created_at"]
    for d in docs:
        last_ok = readable_after.get(d["file_id"])
        if d["status"] in ("unreadable", "invalid") and last_ok and last_ok > d["created_at"]:
            out.add(d["id"])
    return out


def current_documents(docs: list[dict]) -> list[dict]:
    gone = superseded(docs)
    return [d for d in docs if d["id"] not in gone]


def _managed_doc(d: dict, names: dict, client_view: bool) -> dict:
    return {"id": d["id"], "fileName": d["filename"] or "", "fileType": _file_type(d["filename"]), "fileSize": "",
            "category": DOC_CATEGORY.get(d.get("doc_type") or "", "supporting_documents"),
            "client": d["client_name"] or "", "clientId": d["client_id"], "fileId": d["file_id"],
            "uploadedByRole": "client" if (d.get("uploaded_by") or "client") == "client" else "accountant",
            "uploadDate": _iso(d["created_at"]),
            "status": (CLIENT_DOC_STATUS.get(d["status"], "processing") if client_view
                       else DOC_STATUS.get(d["status"], "pending")),
            "amountTnd": None if client_view else (tnd(d["ttc_m"]) if d.get("ttc_m") else None),
            "taxId": "" if client_view else _sub(d.get("supplier_tax_id_token"), names),
            "summary": "" if client_view else (d.get("status_reason") or d.get("doc_type") or ""),
            "clientVisible": bool(d["client_visible"]),
            "previewUrl": (f"/api/portal/documents/{d['id']}/preview" if client_view
                           else f"/api/documents/{d['id']}/preview")}


def _client_file(d: dict, client_view: bool) -> dict:
    s = dms._shape({**d, "ttc_m": d.get("ttc_m")})
    root, _, sub = s["folder"].partition("/")
    year = month = None
    if s["period"]:
        year, month = int(s["period"][:4]), int(s["period"][5:7])
    return {"id": d["id"], "clientId": d["client_id"], "folderKey": root,
            "subCategoryLabel": dms.sub_label(s["folder"]) or root,
            "monthlyCategory": (sub or None) if root == "02_comptabilite_mensuelle" else None, "year": year, "month": month, "fileName": d["filename"] or "",
            "fileType": _file_type(d["filename"]), "fileSize": "", "uploadDate": _iso(d["created_at"]),
            "uploadedBy": s["uploaded_by"], "uploadedByRole": "client" if s["uploaded_by"] == "client" else "accountant",
            "status": (CLIENT_DOC_STATUS.get(d["status"], "processing") if client_view
                       else DOC_STATUS.get(d["status"], "pending")),
            "amountTnd": None if client_view else (tnd(d["ttc_m"]) if d.get("ttc_m") else None),
            "clientVisible": bool(d["client_visible"]), "fileId": d["file_id"],
            "previewUrl": (f"/api/portal/documents/{d['id']}/preview" if client_view
                           else f"/api/documents/{d['id']}/preview"),
            "history": [{"date": _iso(d["created_at"]), "actor": s["uploaded_by"], "action": "upload"}]}


def _missing(client_ids: list[str] | None, client_view: bool) -> list[dict]:
    where = "WHERE m.client_id IN :c" if client_ids is not None else ""
    params = {"c": client_ids or ["-"]} if client_ids is not None else {}
    rows = _rows("SELECT m.*, c.display_name, f.state, o.status AS o_status, o.sent_at FROM missing_requests m"
                 " JOIN files f ON f.id = m.file_id LEFT JOIN clients c ON c.id = m.client_id"
                 " LEFT JOIN outbox o ON o.file_id = m.file_id AND o.kind = 'reminder'"
                 f" {where} ORDER BY m.created_at DESC", params, ("c",) if client_ids is not None else ())
    out = []
    for r in rows:
        if client_view and r["o_status"] != "sent":
            continue  # invisible to the client until the reminder was approved and sent
        docs = _rows("SELECT id, filename, created_at FROM documents WHERE file_id=:f ORDER BY created_at DESC LIMIT 1",
                     {"f": r["file_id"]})
        status = "pending" if r["state"] in (State.WAITING_DOCS, State.WAITING_VALIDATION, State.DRAFTED,
                                             State.CLASSIFIED) and not docs else \
            "verified" if r["state"] == State.DONE else "uploaded"
        out.append({"id": r["id"], "clientId": r["client_id"], "companyName": r["display_name"] or "",
                    "requestId": r["file_id"], "requestSubject": r["label"], "accountantId": r["created_by"],
                    "accountantName": r["created_by"], "documentName": r["label"], "reason": r["reason"],
                    "requestedAt": _iso(r["sent_at"] or r["created_at"]),
                    "deadline": r["deadline"].isoformat() if r["deadline"] else None, "status": status,
                    "folder": r["folder"], "period": r["period"],
                    "approval": None if client_view else r["o_status"],
                    "uploadedDocumentId": docs[0]["id"] if docs else None,
                    "uploadedFileName": docs[0]["filename"] if docs else None,
                    "uploadedAt": _iso(docs[0]["created_at"]) if docs else None})
    return out


def _messages(client_ids: list[str] | None, names: dict, client_view: bool) -> list[dict]:
    """Conversation per client: what the firm SENT (after approval) and what the client wrote to the firm."""
    where = " AND f.client_id IN :c" if client_ids is not None else ""
    params: dict = {"k": list(CLIENT_MSG_KINDS)}
    if client_ids is not None:
        params["c"] = client_ids or ["-"]
    sent = _rows("SELECT o.id, o.file_id, o.payload, o.sent_at, o.approved_by, f.client_id, c.display_name"
                 " FROM outbox o JOIN files f ON f.id = o.file_id LEFT JOIN clients c ON c.id = f.client_id"
                 f" WHERE o.status='sent' AND o.kind IN :k{where}", params,
                 ("k", "c") if client_ids is not None else ("k",))
    inbound = _rows("SELECT f.id AS file_id, r.body_masked, r.received_at, r.sender_ref, f.client_id, c.display_name"
                    " FROM files f JOIN requests r ON r.id = f.request_id LEFT JOIN clients c ON c.id = f.client_id"
                    f" WHERE r.channel IN ('portal','folder') AND f.client_id IS NOT NULL{where}",
                    {k: v for k, v in params.items() if k == "c"}, ("c",) if client_ids is not None else ())
    seen = {r["file_id"] for r in _rows("SELECT DISTINCT file_id FROM inbox_seen")} if not client_view else set()
    out = []
    for r in sent:
        p = json.loads(r["payload"])
        out.append({"id": r["id"], "clientId": r["client_id"], "companyName": r["display_name"] or "",
                    "accountantId": r["approved_by"] or "", "senderId": r["approved_by"] or "",
                    "senderName": "Cabinet", "senderRole": "accountant", "subject": _sub(p.get("subject"), names),
                    "content": p.get("body") or "", "timestamp": _iso(r["sent_at"]), "read": True,
                    "requestId": r["file_id"]})
    for r in inbound:
        body = r["body_masked"] or ""
        out.append({"id": f"in-{r['file_id']}", "clientId": r["client_id"], "companyName": r["display_name"] or "",
                    "accountantId": "", "senderId": r["client_id"], "senderName": r["display_name"] or "",
                    "senderRole": "client", "content": body if client_view else _sub(body, names),
                    "timestamp": _iso(r["received_at"]), "read": client_view or r["file_id"] in seen,
                    "requestId": r["file_id"]})
    out.sort(key=lambda m: m["timestamp"] or "")
    if client_view:  # the client's own text is not masked for him; show what he wrote via the portal list
        for m in out:
            if m["senderRole"] == "client":
                m["content"] = re.sub(r"\[[A-Z]+_\d+\]", "…", m["content"])
    return out


def _periods(client_ids: list[str] | None) -> list[dict]:
    where = "WHERE client_id IN :c" if client_ids is not None else ""
    params = {"c": client_ids or ["-"]} if client_ids is not None else {}
    rows = _rows(f"SELECT * FROM client_workflow {where} ORDER BY period DESC", params,
                 ("c",) if client_ids is not None else ())
    decl = {1: "non_demarree", 2: "non_demarree", 3: "en_preparation", 4: "en_preparation", 5: "prete",
            6: "deposee", 7: "payee"}
    return [{"id": f"{r['client_id']}-{r['period']}", "clientId": r["client_id"], "year": int(r["period"][:4]),
             "month": int(r["period"][5:7]), "monthLabel": MONTHS[int(r["period"][5:7]) - 1],
             "workflowStage": r["stage"], "declarationStatus": decl[r["stage"]],
             "paymentStatus": "paye" if r["stage"] == 7 else "en_attente" if r["stage"] == 6 else "non_du",
             "updatedAt": _iso(r["updated_at"]), "updatedBy": r["updated_by"]} for r in rows]


def _obligations(companies: list[dict]) -> list[dict]:
    out = []
    for c in companies:
        try:
            for o in dms.obligations({"id": c["id"], "regime": c.get("regime"), "sector": c.get("sector"),
                                      "vat_registered": c.get("vatRegistered")}):
                out.append({**o, "clientId": c["id"], "companyName": c["name"]})
        except Exception:  # noqa: BLE001 - a calendar problem must not break the whole page
            continue
    return out


LEGAL_POINTS = [  # the three Tunisian legal points the agent applies (texts and articles from legal_basis.json)
    {"key": "loi_2005_96", "title": "Sécurité des relations financières", "codes": ["BANK_DETAILS_CHANGED", "NEW_SUPPLIER"],
     "where": "Détection des anomalies · Rapprochement bancaire", "route": "/anomalies",
     "rule": "Un changement de RIB ou un nouveau fournisseur est vérifié avant tout paiement."},
    {"key": "lf2026_art53", "title": "Facturation électronique obligatoire (El Fatoora)",
     "codes": ["EINVOICE_EXPECTED", "EINVOICE_UNSURE"], "where": "Dossiers clients · Conseil e-facturation",
     "route": "/client-files", "rule": "Les factures concernées doivent être émises en format électronique (TEIF)."},
    {"key": "aml_2015_26", "title": "Lutte contre le blanchiment (vigilance, pas d'alerte au client)",
     "codes": ["AMOUNT_OUTLIER"], "where": "Notes internes · Centre de validation", "route": "/anomalies",
     "rule": "Une opération inhabituelle est examinée en interne ; rien n'en est dit au client."},
]


def _legal_points(client_ids: list[str] | None, *, client_view: bool, anomalies: list[dict] | None = None) -> list[dict]:
    where = "WHERE f.client_id IN :c" if client_ids is not None else ""
    rows = _rows("SELECT a.code, a.status, f.client_id FROM alerts a JOIN files f ON f.id = a.file_id " + where,
                 {"c": client_ids or ["-"]} if client_ids is not None else {}, ("c",) if client_ids is not None else ())
    ready = _rows("SELECT id, display_name, el_fatoora_subscribed FROM clients")
    out = []
    for p in LEGAL_POINTS:
        if client_view and p["key"] != "lf2026_art53":
            continue  # internal-control and AML points never reach a client
        lb = LEGAL_BASIS.get(p["key"], {})
        hits = [r for r in rows if r["code"] in p["codes"]]
        item = {**p, "text": lb.get("text_title", ""), "article": lb.get("article", "TODO(confirm)"),
                "explanation": lb.get("plain_explanation_fr", ""), "status": lb.get("status_note", ""),
                "alertsOpen": sum(r["status"] == "open" for r in hits), "alertsTotal": len(hits)}
        if p["key"] == "lf2026_art53":
            scope = [r for r in ready if client_ids is None or r["id"] in client_ids]
            item["clientsReady"] = sum(bool(r["el_fatoora_subscribed"]) for r in scope)
            item["clientsTotal"] = len(scope)
        if not client_view:
            # The exact requests behind the rule, so the accountant can resolve them or inform the client.
            item["items"] = [{"id": a["id"], "fileId": a["fileId"], "clientId": a["clientId"], "client": a["client"],
                              "code": a["code"], "label": ANOMALY_TEXT.get(a["code"], (a["code"], ""))[0] or a["code"],
                              "status": a["status"], "amount": a["amount"], "date": a["detectionDate"],
                              "document": ", ".join(a["relatedDocuments"]), "action": a["recommendedAction"],
                              "riskLevel": a["riskLevel"]}
                             for a in (anomalies or []) if a["code"] in p["codes"]]
            flagged = {i["clientId"] for i in item["items"] if i["status"] != "resolved"}
            item["clients"] = [{"clientId": r["id"], "client": r["display_name"],
                                "ok": (bool(r["el_fatoora_subscribed"]) if p["key"] == "lf2026_art53"
                                       else r["id"] not in flagged),
                                "detail": (("Abonné El Fatoora" if r["el_fatoora_subscribed"] else
                                            "Non abonné à El Fatoora : factures électroniques à mettre en place")
                                           if p["key"] == "lf2026_art53" else
                                           (f"{sum(i['clientId'] == r['id'] and i['status'] != 'resolved' for i in item['items'])}"
                                            " point(s) à traiter" if r["id"] in flagged else "Conforme"))}
                               for r in ready if client_ids is None or r["id"] in client_ids]
        if client_view:
            item.update(route="/client/obligations", where="Mes obligations", alertsOpen=0, alertsTotal=0)
        out.append(item)
    return out


# ------------------------------------------------------------------ the snapshot
INVOICING = {"customer", "supplier", "product", "invoice", "quote", "delivery_note", "credit_note", "payment",
             "invoicing_settings"}


def _invoicing(recs: dict) -> dict:
    return {"commercialCustomers": recs.get("customer", []), "commercialSuppliers": recs.get("supplier", []),
            "catalogProducts": recs.get("product", []), "salesInvoices": recs.get("invoice", []),
            "salesQuotes": recs.get("quote", []), "deliveryNotes": recs.get("delivery_note", []),
            "creditNotes": recs.get("credit_note", []), "invoicePayments": recs.get("payment", []),
            "invoicingSettings": recs.get("invoicing_settings", [])}


def _kpis(docs: list[dict], validations: list[dict], anomalies: list[dict], txs: list[dict]) -> dict:
    return {"documentsAnalyzed": sum(1 for d in docs if d["status"] == "present"),
            "transactionsReconciled": sum(1 for t in txs if t.get("status") == "matched"),
            "anomaliesDetected": sum(1 for a in anomalies if a["status"] in ("open", "investigating")),
            "pendingValidations": sum(1 for v in validations if v["status"] == "pending")}


def accountant(username: str) -> dict:
    companies = _companies()
    files = _files(None)
    docs = current_documents(_documents(None, False))  # replaced versions stay stored, not listed
    alerts = _alerts(None)
    outbox = _outbox(None, ("pending_approval", "approved", "sent", "rejected"))
    file_ids = [f["id"] for f in files]
    names = _names(file_ids, [f.get("body_masked") or "" for f in files]
                   + [d.get("supplier_token") or "" for d in docs] + [d.get("supplier_tax_id_token") or "" for d in docs]
                   + [o["payload"] if isinstance(o["payload"], str) else json.dumps(o["payload"]) for o in outbox]
                   + [a.get("supplier_token") or "" for a in alerts] + [a.get("evidence") or "" for a in alerts])
    alerts_by_file: dict[str, list] = defaultdict(list)
    for a in alerts:
        if a["status"] == "open":
            alerts_by_file[a["file_id"]].append(a)
    validations = [_validation(o, names, alerts_by_file) for o in outbox]
    pending_by_file = {v["fileId"]: v for v in validations if v["status"] == "pending"}
    docs_by_file: dict[str, list] = defaultdict(list)
    for d in docs:
        docs_by_file[d["file_id"]].append(d)
    anomalies = [_anomaly(a, names) for a in alerts]
    recs = records(set(RECORD_KINDS), None)
    file_client = {f["id"]: f["client_name"] or "" for f in files}
    audit_rows = _audit_rows(1500)
    txs = reconcile(recs.get("bank_tx", []), docs, names, {c["id"]: c["name"] for c in companies})
    return {
        "role": "accountant", "clientCompanies": companies, "accountants": _accountants(),
        "clientRequests": [_request(f, names, docs_by_file[f["id"]], pending_by_file.get(f["id"]), client_view=False)
                           for f in files],
        "validations": validations,
        "documents": [_managed_doc(d, names, False) for d in docs],
        "analyzedFiles": [_analyzed(d, names) for d in docs if d.get("inv_id") or d["status"] != "present"],
        "anomalies": anomalies, "transactions": txs, "activityLogs": _activity(audit_rows, file_client),
        "notifications": _notifications(username), "missingDocRequests": _missing(None, False),
        "clientMessages": _messages(None, names, False),
        "clientFolders": recs.get("folder", []),
        "clientFiles": [_client_file(d, False) for d in docs],
        "accountingPeriods": _periods(None), "accountingTasks": recs.get("task", []),
        "onboardingDocs": recs.get("onboarding_doc", []), "obligations": _obligations(companies),
        "systemSettings": _settings(), "rolePermissions": _permissions(),
        "monthlyFinancial": _series_financial(None), "kpis": _kpis(docs, validations, anomalies, txs),
        "deadlineRadar": insights.deadline_radar([c["id"] for c in companies]),
        "cashflow": {c["id"]: insights.cashflow(c["id"], recs.get("invoice", [])) for c in companies},
        "legalPoints": _legal_points(None, client_view=False, anomalies=anomalies),
        **_invoicing(recs)}


def client(username: str, client_id: str) -> dict:
    companies = [c for c in _companies() if c["id"] == client_id]
    files = _files([client_id])
    docs = current_documents(_documents([client_id], True))  # replaced versions not listed
    docs_by_file: dict[str, list] = defaultdict(list)
    for d in docs:
        docs_by_file[d["file_id"]].append(d)
    recs = records(INVOICING | {"folder", "onboarding_doc"}, [client_id])
    return {
        "role": "client", "clientCompanies": companies, "accountants": [],
        "clientRequests": [_request(f, {}, docs_by_file[f["id"]], None, client_view=True) for f in files
                           if f.get("channel") != "firm"],
        "documents": [_managed_doc(d, {}, True) for d in docs],
        "missingDocRequests": _missing([client_id], True), "clientMessages": _messages([client_id], {}, True),
        "clientFolders": recs.get("folder", []), "clientFiles": [_client_file(d, True) for d in docs],
        "accountingPeriods": _periods([client_id]), "obligations": _obligations(companies),
        "notifications": _notifications(username), "systemSettings": {
            k: v for k, v in _settings().items() if k in ("platformName", "supportEmail", "allowClientSelfUpload",
                                                         "defaultLanguage", "defaultCurrency")},
        "monthlyFinancial": _series_financial([client_id]),
        "validations": [], "anomalies": [], "analyzedFiles": [], "transactions": [], "activityLogs": [],
        "accountingTasks": [], "rolePermissions": _permissions(),
        # The client's own legal-document checklist (status only; no internal note).
        "onboardingDocs": [{k: d.get(k) for k in ("id", "clientId", "docType", "label", "status", "fileName",
                                                   "uploadedAt")} for d in recs.get("onboarding_doc", [])],
        "kpis": {"documentsAnalyzed": len(docs), "transactionsReconciled": 0, "anomaliesDetected": 0,
                 "pendingValidations": 0},
        # The client's own deadlines and cash flow; the radar's reasons never mention internal alerts.
        "deadlineRadar": [{**r, "reason": r["reason"].split(" · ")[0] if r["missing"] else "",
                           "readiness": r["readiness"]} for r in insights.deadline_radar([client_id])],
        "cashflow": {client_id: insights.cashflow(client_id, recs.get("invoice", []))},
        "legalPoints": _legal_points([client_id], client_view=True),
        **_invoicing(recs)}


def admin(username: str) -> dict:
    audit_rows = _audit_rows(3000)
    counts = _rows("SELECT (SELECT COUNT(*) FROM documents) AS docs, (SELECT COUNT(*) FROM files) AS files,"
                   " (SELECT COUNT(*) FROM outbox WHERE status='pending_approval') AS pending,"
                   " (SELECT COUNT(*) FROM alerts WHERE status='open') AS alerts")[0]
    recs = records({"onboarding_doc"}, None)
    return {
        "role": "admin", "clientCompanies": _companies(), "accountants": _accountants(), "platformUsers": _users(),
        "globalEvents": _events(audit_rows), "systemSettings": _settings(), "rolePermissions": _permissions(),
        "notifications": _notifications(username), "platformActivity": _series_platform(),
        "onboardingDocs": recs.get("onboarding_doc", []),
        "kpis": {"documentsAnalyzed": int(counts["docs"]), "transactionsReconciled": 0,
                 "anomaliesDetected": int(counts["alerts"]), "pendingValidations": int(counts["pending"]),
                 "files": int(counts["files"])},
        "clientRequests": [], "validations": [], "documents": [], "analyzedFiles": [], "anomalies": [],
        "transactions": [], "activityLogs": [], "missingDocRequests": [], "clientMessages": [], "clientFolders": [],
        "clientFiles": [], "accountingPeriods": [], "accountingTasks": [], "obligations": [],
        **_invoicing({})}


# ------------------------------------------------------------------ bank reconciliation
def _amount(v: str) -> int:
    """'1 250,500' / '1250.5' / '-45,000' -> millimes."""
    v = v.strip().replace("\u00a0", "").replace(" ", "")
    if not v:
        return 0
    if "," in v and "." in v:
        v = v.replace(".", "").replace(",", ".") if v.rfind(",") > v.rfind(".") else v.replace(",", "")
    else:
        v = v.replace(",", ".")
    return round(float(v) * 1000)


def _date(v: str) -> str:
    v = v.strip()
    for fmt in ("%Y-%m-%d", "%d/%m/%Y", "%d-%m-%Y", "%d.%m.%Y", "%d/%m/%y"):
        try:
            return datetime.strptime(v, fmt).date().isoformat()
        except ValueError:
            continue
    raise ValueError(f"date not understood: {v[:20]}")


def parse_bank_csv(text: str) -> list[dict]:
    import csv
    import hashlib
    import io
    lines = [ln for ln in text.splitlines() if ln.strip()]
    if not lines:
        raise ValueError("empty file")
    delim = ";" if lines[0].count(";") >= lines[0].count(",") else ","
    rows = list(csv.reader(io.StringIO("\n".join(lines)), delimiter=delim))
    out = []
    for row in rows:
        cells = [c.strip() for c in row]
        if len(cells) < 3:
            continue
        try:
            day = _date(cells[0])
        except ValueError:
            continue  # header or a line that is not a movement
        label = cells[1][:255]
        try:
            if len(cells) >= 4 and (cells[2] or cells[3]):
                m = _amount(cells[3] or "0") - _amount(cells[2] or "0")  # debit; credit
            else:
                m = _amount(cells[2])
        except ValueError:
            continue
        key = hashlib.sha1(f"{day}|{label}|{m}".encode()).hexdigest()[:16]
        out.append({"id": f"tx-{key}", "date": day, "bankReference": key[:10].upper(), "bankName": "",
                    "description": label, "client": "", "amount": tnd(abs(m)),
                    "type": "credit" if m > 0 else "debit", "matchingConfidence": 0, "status": "unmatched"})
    if not out:
        raise ValueError("no bank movement found (expected: date; label; amount)")
    return out[:2000]

def reconcile(txs: list[dict], docs: list[dict], names: dict, client_names: dict | None = None) -> list[dict]:
    """Match each bank line to an extracted invoice of the same client: same amount (millimes, within the
    tolerance), close date, supplier/customer name in the label. A debit pays a purchase invoice, a credit
    settles a sales invoice. Each invoice is used once; lines the accountant reviewed are kept as they are."""
    client_names = client_names or {}
    invoices = {d["inv_id"] or d["id"]: d for d in docs if d.get("ttc_m")}
    used = {t.get("relatedInvoiceId") for t in txs if t.get("reviewed") and t.get("relatedInvoiceId")}
    candidates = []  # (score, tx index, invoice key, diff, days, sim)
    for i, t in enumerate(txs):
        if t.get("reviewed") and t.get("status"):
            continue
        amount_m = abs(_m(t.get("amount")))
        direction = "sales" if t.get("type") == "credit" else "purchase"
        for key, inv in invoices.items():
            if key in used or (t.get("clientId") and inv["client_id"] != t["clientId"]):
                continue
            if inv.get("direction") and inv["direction"] != direction:
                continue
            diff = abs((inv["ttc_m"] or 0) - amount_m)
            if diff > max(1000, amount_m // 50):
                continue
            try:
                days = abs((date.fromisoformat(str(t.get("date"))[:10]) - inv["inv_date"]).days) \
                    if inv.get("inv_date") and t.get("date") else 30
            except ValueError:
                days = 30
            party = _sub(inv.get("supplier_token" if direction == "purchase" else "buyer_token"), names).lower()
            words = [w for w in party.replace("(", " ").split() if len(w) > 2]
            sim = 100 if words and words[0] in str(t.get("description", "")).lower() else 40
            score = max(0, 100 - diff // 100 - min(days, 45) * 2) * 0.7 + sim * 0.3
            candidates.append((score, i, key, diff, days, sim))
    best: dict[int, tuple] = {}
    for score, i, key, diff, days, sim in sorted(candidates, key=lambda c: -c[0]):  # greedy: best pairs first
        if i in best or key in used:
            continue
        best[i] = (score, key, diff, days, sim)
        used.add(key)
    out = []
    for i, t in enumerate(txs):
        row = {**t, "client": client_names.get(t.get("clientId"), t.get("client") or "")}
        if t.get("reviewed") and t.get("status"):
            out.append(row)
            continue
        if i not in best:
            out.append({**row, "status": "unmatched", "matchingConfidence": 0, "relatedInvoiceId": None,
                        "relatedInvoiceNumber": None, "suggestion": None})
            continue
        score, key, diff, days, sim = best[i]
        inv = invoices[key]
        party = _sub(inv.get("supplier_token" if inv.get("direction") != "sales" else "buyer_token"), names)
        reasons = ["montant identique" if diff == 0 else f"écart de {tnd(diff):.3f} TND",
                   f"{days} jour(s) d'écart" if days != 30 else "date de facture inconnue",
                   "tiers reconnu dans le libellé" if sim == 100 else "tiers non reconnu dans le libellé"]
        out.append({**row, "status": "matched" if score >= 85 else "potential_match",
                    "matchingConfidence": round(score), "relatedInvoiceId": key,
                    "relatedInvoiceNumber": inv.get("number") or "",
                    "suggestion": {"invoiceNumber": inv.get("number") or "", "supplier": party,
                                   "invoiceDate": _iso(inv.get("inv_date")) or "", "invoiceAmount": tnd(inv["ttc_m"]),
                                   "amountDiff": tnd(diff), "dateDiffDays": days, "supplierSimilarity": sim,
                                   "explanation": " · ".join(reasons) + ". À confirmer par le comptable."}})
    return out


def snapshot(user) -> dict:  # noqa: ANN001 - auth.User
    if user.role == "accountant":
        return accountant(user.username)
    if user.role == "client":
        return client(user.username, user.client_id)
    return admin(user.username)

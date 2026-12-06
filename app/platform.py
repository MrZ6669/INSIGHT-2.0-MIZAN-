"""Platform features adapted from the team's ComptaFlow backend: in-app notifications, platform settings,
client company profiles and accountant assignment.

Notifications are stored as a kind + parameters and translated by the UI (fr / ar / en). A client's
notifications only ever carry what the client may see (a message subject), never alerts or notes.
A notification failure never breaks the pipeline.
"""
from __future__ import annotations

import json
import logging
import re
import uuid
from datetime import UTC, datetime

from sqlalchemy import bindparam
from sqlalchemy import text as sql

from app import audit, db
from shared.patterns import PATTERNS

log = logging.getLogger(__name__)


def _now() -> datetime:
    return datetime.now(UTC).replace(tzinfo=None)


# ---------------------------------------------------------------- settings
# Only settings the server really applies are offered. Human approval is not a setting: it is locked on.
DEFAULTS = {"platform_name": "MIZAN", "support_email": "", "default_language": "fr",
            "allow_client_self_upload": True, "notify_critical_alerts": True}
LOCKED = {"require_human_validation": True, "cloud_for_sensitive_data": False}


class SettingsError(ValueError):
    pass


def settings() -> dict:
    with db.engine().connect() as conn:
        rows = dict(conn.execute(sql("SELECT k, v FROM platform_settings")).all())
    out = {k: json.loads(rows[k]) if k in rows else v for k, v in DEFAULTS.items()}
    return {**out, "locked": LOCKED}


def update_settings(changes: dict, admin: str) -> dict:
    clean = {}
    for k, v in changes.items():
        if k in LOCKED:
            raise SettingsError(f"{k} is locked")
        if k not in DEFAULTS:
            raise SettingsError(f"unknown setting {k}")
        if k == "default_language" and v not in ("fr", "ar", "en"):
            raise SettingsError("default_language must be fr, ar or en")
        if k in ("allow_client_self_upload", "notify_critical_alerts") and not isinstance(v, bool):
            raise SettingsError(f"{k} must be true or false")
        if k == "platform_name" and not (isinstance(v, str) and 2 <= len(v.strip()) <= 60):
            raise SettingsError("platform_name: 2 to 60 characters")
        if k == "support_email" and v and not re.fullmatch(r"[^@\s]+@[^@\s]+\.[A-Za-z]{2,}", str(v)):
            raise SettingsError("support_email is not an e-mail address")
        clean[k] = v.strip() if isinstance(v, str) else v
    with db.engine().begin() as conn:
        for k, v in clean.items():
            conn.execute(sql("INSERT INTO platform_settings (k, v, updated_by, updated_at) VALUES (:k, :v, :u, :t)"
                             " ON DUPLICATE KEY UPDATE v=:v, updated_by=:u, updated_at=:t"),
                         {"k": k, "v": json.dumps(v), "u": admin, "t": _now()})
    if clean:
        audit.write("settings.update", actor="admin", actor_id=admin, step="admin",
                    input_summary="keys=" + ",".join(sorted(clean)))
        notify_role("admin", "settingsChanged", {"by": admin}, "/parametres", exclude=admin)
    return settings()


def setting(key: str):  # noqa: ANN201
    return settings()[key]


# ---------------------------------------------------------------- notifications
def _insert(usernames: list[str], kind: str, params: dict, route: str, severity: str) -> None:
    if not usernames:
        return
    now = _now()
    with db.engine().begin() as conn:
        for u in usernames:
            conn.execute(sql("INSERT INTO notifications (id, username, kind, params, route, severity, created_at)"
                             " VALUES (:id, :u, :k, :p, :r, :s, :t)"),
                         {"id": str(uuid.uuid4()), "u": u, "k": kind, "p": json.dumps(params, ensure_ascii=False),
                          "r": route[:200], "s": severity, "t": now})


def _safe(fn):  # noqa: ANN001, ANN202
    def wrapped(*a, **kw):  # noqa: ANN002, ANN003, ANN202
        try:
            fn(*a, **kw)
        except Exception:  # never break the caller for a notification
            log.exception("notification failed")
    return wrapped


def accountants_for(client_id: str | None) -> list[str]:
    """Assigned accountants of the client, or every active accountant when nobody is assigned."""
    with db.engine().connect() as conn:
        assigned = [r[0] for r in conn.execute(sql(
            "SELECT a.username FROM client_accountants a JOIN users u ON u.username = a.username"
            " WHERE a.client_id = :c AND u.active = 1"), {"c": client_id})] if client_id else []
        if assigned:
            return assigned
        return [r[0] for r in conn.execute(sql("SELECT username FROM users WHERE role='accountant' AND active=1"))]


@_safe
def notify_accountants(client_id: str | None, kind: str, params: dict, route: str, *, severity: str = "info",
                       exclude: str | None = None) -> None:
    _insert([u for u in accountants_for(client_id) if u != exclude], kind, params, route, severity)


@_safe
def notify_client(client_id: str | None, kind: str, params: dict, route: str) -> None:
    if not client_id:
        return
    with db.engine().connect() as conn:
        users = [r[0] for r in conn.execute(sql("SELECT username FROM users WHERE role='client' AND client_id=:c"
                                                " AND active=1"), {"c": client_id})]
    _insert(users, kind, params, route, "info")


@_safe
def notify_role(role: str, kind: str, params: dict, route: str, *, exclude: str | None = None) -> None:
    with db.engine().connect() as conn:
        users = [r[0] for r in conn.execute(sql("SELECT username FROM users WHERE role=:r AND active=1"), {"r": role})]
    _insert([u for u in users if u != exclude], kind, params, route, "info")


def client_name(client_id: str | None) -> str | None:
    if not client_id:
        return None
    with db.engine().connect() as conn:
        return conn.execute(sql("SELECT display_name FROM clients WHERE id=:c"), {"c": client_id}).scalar()


def notifications(username: str, limit: int = 30) -> dict:
    with db.engine().connect() as conn:
        rows = conn.execute(sql("SELECT id, kind, params, route, severity, is_read, created_at FROM notifications"
                                " WHERE username=:u ORDER BY created_at DESC LIMIT :n"),
                            {"u": username, "n": limit}).mappings().all()
        unread = conn.execute(sql("SELECT COUNT(*) FROM notifications WHERE username=:u AND is_read=0"),
                              {"u": username}).scalar()
    return {"unread": unread, "items": [{"id": r["id"], "kind": r["kind"], "params": json.loads(r["params"]),
                                         "route": r["route"], "severity": r["severity"], "read": bool(r["is_read"]),
                                         "created_at": r["created_at"].isoformat() + "Z"} for r in rows]}


def mark_read(username: str, ids: list[str] | None) -> None:
    """Mark the user's own notifications read (all of them when ids is None)."""
    q = "UPDATE notifications SET is_read=1 WHERE username=:u"
    params: dict = {"u": username}
    stmt = sql(q)
    if ids is not None:
        stmt = sql(q + " AND id IN :ids").bindparams(bindparam("ids", expanding=True))
        params["ids"] = ids or [""]
    with db.engine().begin() as conn:
        conn.execute(stmt, params)


# ---------------------------------------------------------------- client companies
MF_RX = dict(PATTERNS)["MF"]  # TODO(confirm) pattern: used to warn, never to reject
PROFILE = ("display_name", "tax_id", "rne_number", "sector", "regime", "city", "contact_person", "contact_email",
           "contact_phone", "status", "preferred_language", "vat_registered")
CONTACT = ("contact_person", "contact_email", "contact_phone")


def company(row: dict, accountants: list[str] | None = None) -> dict:
    out = {k: row.get(k) for k in ("id", *PROFILE)}
    out["vat_registered"] = None if row.get("vat_registered") is None else bool(row["vat_registered"])
    out["tax_id_format_ok"] = bool(row.get("tax_id") and MF_RX.fullmatch(row["tax_id"].strip()))
    if accountants is not None:
        out["accountants"] = accountants
    return out


def companies() -> list[dict]:
    with db.engine().connect() as conn:
        rows = [dict(r) for r in conn.execute(sql("SELECT * FROM clients ORDER BY display_name")).mappings()]
        pairs = conn.execute(sql("SELECT client_id, username FROM client_accountants ORDER BY username")).all()
    by = {}
    for c, u in pairs:
        by.setdefault(c, []).append(u)
    return [company(r, by.get(r["id"], [])) for r in rows]


def _next_token(conn) -> str:  # noqa: ANN001
    nums = [int(m.group(1)) for (t,) in conn.execute(sql("SELECT name_token FROM clients"))
            if (m := re.fullmatch(r"\[CLIENT_(\d+)\]", t or ""))]
    return f"[CLIENT_{max(nums, default=0) + 1}]"


def create_company(fields: dict, admin: str) -> dict:
    cid = "c-" + uuid.uuid4().hex[:12]
    with db.engine().begin() as conn:
        if conn.execute(sql("SELECT 1 FROM clients WHERE display_name=:n"), {"n": fields["display_name"]}).first():
            raise SettingsError("a client with this name already exists")
        token = _next_token(conn)
        cols = ["id", "name_token", "created_at", *[k for k in PROFILE if fields.get(k) is not None]]
        vals = {"id": cid, "name_token": token, "created_at": _now(), **{k: fields[k] for k in PROFILE
                                                                       if fields.get(k) is not None}}
        conn.execute(sql(f"INSERT INTO clients ({', '.join(cols)}) VALUES ({', '.join(':' + c for c in cols)})"), vals)
    audit.write("client.created", actor="admin", actor_id=admin, step="admin", input_summary=f"client={cid}")
    return company_by_id(cid)


def update_company(cid: str, fields: dict, actor: str, actor_id: str, allowed: tuple = PROFILE) -> dict:
    changes = {k: v for k, v in fields.items() if k in allowed}
    if changes:
        with db.engine().begin() as conn:
            n = conn.execute(sql("UPDATE clients SET " + ", ".join(f"{k}=:{k}" for k in changes) + " WHERE id=:id"),
                             {**changes, "id": cid}).rowcount
            if n == 0 and not conn.execute(sql("SELECT 1 FROM clients WHERE id=:id"), {"id": cid}).first():
                raise KeyError(cid)
        audit.write("client.updated", actor=actor, actor_id=actor_id, step="admin" if actor == "admin" else "portal",
                    input_summary=f"client={cid} keys={','.join(sorted(changes))}")
    return company_by_id(cid)


def company_by_id(cid: str) -> dict:
    found = next((c for c in companies() if c["id"] == cid), None)
    if found is None:
        raise KeyError(cid)
    return found


def assign(username: str, client_ids: list[str], admin: str) -> list[str]:
    with db.engine().begin() as conn:
        if conn.execute(sql("SELECT role FROM users WHERE username=:u"), {"u": username}).scalar() != "accountant":
            raise SettingsError("not an accountant")
        known = {r[0] for r in conn.execute(sql("SELECT id FROM clients"))}
        if set(client_ids) - known:
            raise SettingsError("unknown client")
        conn.execute(sql("DELETE FROM client_accountants WHERE username=:u"), {"u": username})
        for c in client_ids:
            conn.execute(sql("INSERT INTO client_accountants VALUES (:c, :u, :a, :t)"),
                         {"c": c, "u": username, "a": admin, "t": _now()})
    audit.write("accountant.assign", actor="admin", actor_id=admin, step="admin",
                input_summary=f"accountant={username} clients={len(client_ids)}")
    _safe(_insert)([username], "clientsAssigned", {"n": len(client_ids)}, "/dossiers-clients", "info")
    return client_ids


def accountants() -> list[dict]:
    """Accountants with figures computed from real data (no invented scores)."""
    with db.engine().connect() as conn:
        users = conn.execute(sql("SELECT username, full_name, email, active, last_login_at FROM users"
                                 " WHERE role='accountant' ORDER BY username")).mappings().all()
        approved = dict(conn.execute(sql("SELECT approved_by, COUNT(*) FROM outbox WHERE approved_by IS NOT NULL"
                                         " AND status IN ('approved','sent') GROUP BY approved_by")).all())
        rejected = dict(conn.execute(sql("SELECT rejected_by, COUNT(*) FROM outbox WHERE rejected_by IS NOT NULL"
                                         " GROUP BY rejected_by")).all()) if _has_column(conn, "outbox", "rejected_by") else {}
        pending = conn.execute(sql("SELECT COUNT(*) FROM outbox WHERE status='pending_approval'")).scalar()
        pairs = conn.execute(sql("SELECT username, client_id FROM client_accountants")).all()
    by = {}
    for u, c in pairs:
        by.setdefault(u, []).append(c)
    return [{"username": u["username"], "full_name": u["full_name"], "email": u["email"], "active": bool(u["active"]),
             "last_login_at": u["last_login_at"] and u["last_login_at"].isoformat() + "Z",
             "approved": approved.get(u["username"], 0), "rejected": rejected.get(u["username"], 0),
             "clients": by.get(u["username"], []), "pending_firm": pending} for u in users]


def _has_column(conn, table: str, col: str) -> bool:  # noqa: ANN001
    return bool(conn.execute(sql("SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE()"
                                 " AND TABLE_NAME=:t AND COLUMN_NAME=:c"), {"t": table, "c": col}).first())


# Read-only permission matrix: what the server code enforces for each role (not editable on purpose).
PERMISSIONS = {
    "view_client_files": {"accountant": True, "admin": False, "client": "own"},
    "upload_documents": {"accountant": True, "admin": False, "client": "own"},
    "approve_and_send": {"accountant": True, "admin": False, "client": False},
    "export_journal": {"accountant": True, "admin": False, "client": False},
    "see_alerts_and_notes": {"accountant": True, "admin": False, "client": False},
    "request_missing_document": {"accountant": True, "admin": False, "client": False},
    "manage_users_and_companies": {"accountant": False, "admin": True, "client": False},
    "assign_accountants": {"accountant": False, "admin": True, "client": False},
    "platform_settings": {"accountant": False, "admin": True, "client": False},
    "read_audit_log": {"accountant": True, "admin": True, "client": False},
    "edit_own_contact": {"accountant": False, "admin": False, "client": True},
    "agent_or_copilot_approve": {"accountant": False, "admin": False, "client": False},
}


# ---- Deletion (admin only) -------------------------------------------------------------------------------
# Removes a client company and everything that belongs to it, in the app database AND in the gateway vault
# (raw files, raw texts, token values). The audit log is append-only by rule and is never deleted: it keeps
# who deleted what and when, with ids and counts only.

def _in(conn, query: str, values: list, **params):  # noqa: ANN001, ANN202 - small helper for "... IN :v"
    if not values:
        return None
    return conn.execute(sql(query).bindparams(bindparam("v", expanding=True)), {"v": values, **params})


def delete_company(cid: str, admin: str) -> dict:
    from app import gateway_client
    counts: dict[str, int] = {}
    with db.engine().begin() as conn:
        if not conn.execute(sql("SELECT 1 FROM clients WHERE id=:c"), {"c": cid}).first():
            raise KeyError(cid)
        file_ids = [r[0] for r in conn.execute(sql("SELECT id FROM files WHERE client_id=:c"), {"c": cid})]
        req_ids = sorted({r[0] for r in conn.execute(sql("SELECT request_id FROM files WHERE client_id=:c"), {"c": cid})}
                         | {r[0] for r in conn.execute(sql("SELECT id FROM requests WHERE client_id=:c"), {"c": cid})})
        refs = [r[0] for r in _in(conn, "SELECT raw_ref FROM documents WHERE file_id IN :v", file_ids) or []]
        refs += [r[0] for r in _in(conn, "SELECT raw_ref FROM requests WHERE id IN :v AND raw_ref IS NOT NULL",
                                   req_ids) or []]
        users = [r[0] for r in conn.execute(sql("SELECT username FROM users WHERE client_id=:c"), {"c": cid})]
        by_file = ["alerts", "internal_notes", "outbox", "cloud_payloads", "inbox_seen", "missing_requests",
                   "invoices", "documents"]
        for table in by_file:
            res = _in(conn, f"DELETE FROM {table} WHERE file_id IN :v", file_ids)  # noqa: S608 - fixed names
            counts[table] = res.rowcount if res is not None else 0
        for table in ("invoices", "missing_requests", "client_workflow", "client_contacts", "client_accountants",
                      "workspace_records"):
            counts[table] = counts.get(table, 0) + conn.execute(
                sql(f"DELETE FROM {table} WHERE client_id=:c"), {"c": cid}).rowcount  # noqa: S608
        counts["files"] = conn.execute(sql("DELETE FROM files WHERE client_id=:c"), {"c": cid}).rowcount
        res = _in(conn, "DELETE FROM requests WHERE id IN :v", req_ids)
        counts["requests"] = res.rowcount if res is not None else 0
        _in(conn, "DELETE FROM notifications WHERE username IN :v", users)
        counts["users"] = conn.execute(sql("DELETE FROM users WHERE client_id=:c"), {"c": cid}).rowcount
        conn.execute(sql("DELETE FROM clients WHERE id=:c"), {"c": cid})
    try:
        vault = gateway_client.purge(file_ids, refs)
        result = "ok"
    except gateway_client.GatewayUnavailable:
        vault, result = {}, "vault_pending"
    summary = " ".join(f"{k}={v}" for k, v in sorted(counts.items()) if v)
    audit.write("client.deleted", actor="admin", actor_id=admin, step="admin", result=result,
                input_summary=f"client={cid} {summary} vault={vault}"[:500])
    return {"client_id": cid, "deleted": counts, "vault": vault, "vault_purged": result == "ok", "users": users}


def delete_user(username: str, admin: str) -> dict:
    """A client account takes its whole company with it (cascade); staff accounts are removed alone."""
    with db.engine().connect() as conn:
        row = conn.execute(sql("SELECT role, client_id FROM users WHERE username=:u"), {"u": username}).mappings().first()
        admins = conn.execute(sql("SELECT COUNT(*) FROM users WHERE role='admin'")).scalar()
    if row is None:
        raise KeyError(username)
    if username == admin:
        raise SettingsError("vous ne pouvez pas supprimer votre propre compte")
    if row["role"] == "admin" and admins <= 1:
        raise SettingsError("impossible de supprimer le dernier administrateur")
    if row["role"] == "client" and row["client_id"]:
        out = delete_company(row["client_id"], admin)
        audit.write("user.deleted", actor="admin", actor_id=admin, step="admin",
                    input_summary=f"user={username} role=client cascade=client:{row['client_id']}")
        return {"username": username, **out}
    with db.engine().begin() as conn:
        conn.execute(sql("DELETE FROM client_accountants WHERE username=:u"), {"u": username})
        conn.execute(sql("DELETE FROM notifications WHERE username=:u"), {"u": username})
        conn.execute(sql("DELETE FROM users WHERE username=:u"), {"u": username})
    audit.write("user.deleted", actor="admin", actor_id=admin, step="admin",
                input_summary=f"user={username} role={row['role']}")
    return {"username": username, "deleted": {"users": 1}}

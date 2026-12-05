"""Append-only, hash-chained audit log. `write()` is the ONLY way anything is logged.

hash = sha256(prev_hash + canonical_json(entry)); the first entry uses prev_hash = "GENESIS".
Writers are serialised with a MySQL named lock so two requests cannot both chain onto the same hash.
Three protection layers: app_user has INSERT+SELECT only, triggers block UPDATE/DELETE, and the chain
reveals anything changed by a root user (see verify.py). No raw personal data: tokens, ids, counts, hashes.
"""
from __future__ import annotations

import hashlib
import json
from datetime import UTC, datetime
from typing import Any

from sqlalchemy import text

from app import config, db

GENESIS = "GENESIS"
ACTORS = {"agent", "accountant", "admin", "client", "copilot", "gateway", "system"}
RESULTS = {"ok", "flagged", "blocked", "error"}
# Column -> max length, so long values are cut BEFORE hashing (what is hashed is what is stored).
_LIMITS = {"actor_id": 64, "file_id": 36, "step": 64, "action": 64, "input_ref": 255,
           "model": 64, "data_class": 16, "target": 16, "input_summary": 2000, "reason": 2000}
FIELDS = ["ts", "actor", "actor_id", "file_id", "step", "action", "input_ref", "input_summary",
          "result", "reason", "model", "data_class", "target", "duration_ms"]


class AuditError(RuntimeError):
    """Raised when the log cannot be written (lock timeout, DB down)."""


def format_ts(ts: datetime) -> str:
    """One timestamp format for both write and verify (microseconds, UTC)."""
    return ts.strftime("%Y-%m-%dT%H:%M:%S.%fZ")


def canonical_json(entry: dict[str, Any]) -> str:
    """Stable JSON: sorted keys, no spaces, UTF-8 kept as is."""
    return json.dumps(entry, sort_keys=True, separators=(",", ":"), ensure_ascii=False)


def compute_hash(prev_hash: str, entry: dict[str, Any]) -> str:
    """Chain one entry onto the previous hash."""
    return hashlib.sha256((prev_hash + canonical_json(entry)).encode("utf-8")).hexdigest()


def entry_for_hash(row: dict[str, Any]) -> dict[str, Any]:
    """Select the hashed fields from a row and normalise their types."""
    out = {k: row.get(k) for k in FIELDS}
    out["ts"] = format_ts(row["ts"])
    if out["duration_ms"] is not None:
        out["duration_ms"] = int(out["duration_ms"])
    return out


def table() -> str:
    """Fully-qualified audit table name (audit or audit_test)."""
    return f"`{config.settings.audit_db}`.audit_log"


def write(action: str, *, actor: str = "agent", result: str = "ok", actor_id: str | None = None,
          file_id: str | None = None, step: str | None = None, input_ref: str | None = None,
          input_summary: str | None = None, reason: str | None = None, model: str | None = None,
          data_class: str | None = None, target: str | None = None,
          duration_ms: int | None = None) -> dict[str, Any]:
    """Append one entry and return it (with seq and hash)."""
    if actor not in ACTORS:
        raise ValueError(f"unknown actor {actor!r}")
    if result not in RESULTS:
        raise ValueError(f"unknown result {result!r}")
    row: dict[str, Any] = {
        "ts": datetime.now(UTC).replace(tzinfo=None), "actor": actor, "actor_id": actor_id,
        "file_id": file_id, "step": step, "action": action, "input_ref": input_ref,
        "input_summary": input_summary, "result": result, "reason": reason, "model": model,
        "data_class": data_class, "target": target, "duration_ms": duration_ms,
    }
    for key, limit in _LIMITS.items():
        if isinstance(row[key], str) and len(row[key]) > limit:
            row[key] = row[key][: limit - 1] + "…"

    lock = f"audit_chain_{config.settings.audit_db}"
    with db.engine().connect() as conn:
        got = conn.execute(text("SELECT GET_LOCK(:n, 5)"), {"n": lock}).scalar()
        if got != 1:
            raise AuditError("could not acquire the audit chain lock")
        try:
            last = conn.execute(text(f"SELECT hash FROM {table()} ORDER BY seq DESC LIMIT 1")).scalar()
            prev_hash = last or GENESIS
            row["prev_hash"] = prev_hash
            row["hash"] = compute_hash(prev_hash, entry_for_hash(row))
            cols = ", ".join(row)
            vals = ", ".join(f":{k}" for k in row)
            res = conn.execute(text(f"INSERT INTO {table()} ({cols}) VALUES ({vals})"), row)
            conn.commit()
            row["seq"] = res.lastrowid
        finally:
            conn.execute(text("SELECT RELEASE_LOCK(:n)"), {"n": lock})
    return row


def recent(limit: int = 200, file_id: str | None = None, *, actor: str | None = None, action: str | None = None,
           result: str | None = None, data_class: str | None = None) -> list[dict[str, Any]]:
    """Latest entries first. Optional filters: file, actor, action prefix (e.g. "llm."), result, data class."""
    conds, params = [], {"limit": limit}
    for col, val in (("file_id", file_id), ("actor", actor), ("result", result), ("data_class", data_class)):
        if val:
            conds.append(f"{col} = :{col}")
            params[col] = val
    if action:
        conds.append("action LIKE :action")
        params["action"] = action.replace("%", "").replace("_", r"\_") + "%"
    where = ("WHERE " + " AND ".join(conds)) if conds else ""
    with db.engine().connect() as conn:
        rows = conn.execute(text(f"SELECT * FROM {table()} {where} ORDER BY seq DESC LIMIT :limit"),
                            params).mappings().all()
    return [dict(r) for r in rows]

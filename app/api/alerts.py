"""Alerts, internal notes (accountant-only) and the legal-basis catalogue."""
from __future__ import annotations

import json
from datetime import UTC, datetime
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import text

from app import audit, db, gateway_client, rules
from app.api.auth import User, current_user, session_user

router = APIRouter(prefix="/api", tags=["alerts"])
LEGAL = rules.load("legal_basis.json")["entries"]


class AlertDecision(BaseModel):
    status: Literal["acknowledged", "resolved", "dismissed"]  # acknowledged = under investigation


def _now() -> datetime:
    return datetime.now(UTC).replace(tzinfo=None)


@router.get("/legal-basis")
def legal_basis(user: User = Depends(session_user)) -> dict:
    """Public law texts. A client gets only the entries their portal uses (same list as their Copilot)."""
    from app.copilot.retrieval import LEGAL_FOR_ROLE
    allowed = LEGAL_FOR_ROLE.get(user.role)
    return LEGAL if allowed is None else {k: v for k, v in LEGAL.items() if k in allowed}


@router.post("/alerts/{alert_id}/decision")
def decide_alert(alert_id: str, body: AlertDecision, user: str = Depends(current_user)) -> dict:
    with db.engine().begin() as conn:
        row = conn.execute(text("SELECT file_id, code FROM alerts WHERE id = :id"), {"id": alert_id}).first()
        if row is None:
            raise HTTPException(404, "alert not found")
        conn.execute(text("UPDATE alerts SET status = :s, decided_by = :u, decided_at = :t WHERE id = :id"),
                     {"s": body.status, "u": user, "t": _now(), "id": alert_id})
    audit.write(f"alert.{body.status}", actor="accountant", actor_id=user, file_id=row[0], step="red_flags",
                input_ref=f"alert:{alert_id}", input_summary=f"code={row[1]}")
    return {"ok": True}


def _note_rows(where: str, params: dict) -> list[dict]:
    with db.engine().connect() as conn:
        rows = [dict(r) for r in conn.execute(text(
            "SELECT n.*, c.display_name AS client_name FROM internal_notes n JOIN files f ON f.id = n.file_id"
            f" LEFT JOIN clients c ON c.id = f.client_id {where} ORDER BY n.created_at DESC"), params).mappings()]
    for n in rows:
        n["signals"] = json.loads(n["signals"])
        n["created_at"] = n["created_at"].isoformat() + "Z"
        if n["decided_at"]:
            n["decided_at"] = n["decided_at"].isoformat() + "Z"
        try:  # display real names to the accountant only
            n["summary"] = gateway_client.rehydrate([n["file_id"], gateway_client.GLOBAL], n["summary"])
        except gateway_client.GatewayUnavailable:
            pass
    return rows


@router.get("/notes")
def list_notes(status: str = "open", user: str = Depends(current_user)) -> list[dict]:
    rows = _note_rows("WHERE n.status = :s", {"s": status})
    audit.write("internal_notes.viewed", actor="accountant", actor_id=user, step="internal_notes",
                input_summary=f"count={len(rows)}")
    return rows


@router.post("/notes/{note_id}/close")
def close_note(note_id: str, user: str = Depends(current_user)) -> dict:
    with db.engine().begin() as conn:
        fid = conn.execute(text("SELECT file_id FROM internal_notes WHERE id = :id"), {"id": note_id}).scalar()
        if fid is None:
            raise HTTPException(404, "note not found")
        conn.execute(text("UPDATE internal_notes SET status='closed', decided_by=:u, decided_at=:t WHERE id=:id"),
                     {"u": user, "t": _now(), "id": note_id})
    audit.write("internal_note.closed", actor="accountant", actor_id=user, file_id=fid, step="internal_notes",
                input_ref=f"note:{note_id}")
    return {"ok": True}


def file_alerts_and_notes(file_id: str) -> tuple[list[dict], list[dict]]:
    """Used by the file page: alerts with their legal basis, and the file's internal notes."""
    with db.engine().connect() as conn:
        alerts = [dict(r) for r in conn.execute(text("SELECT * FROM alerts WHERE file_id = :f ORDER BY"
                                                     " FIELD(severity, 'critical', 'warning', 'info'), created_at"),
                                                {"f": file_id}).mappings()]
    tokens = set()
    for a in alerts:
        a["evidence"] = json.loads(a["evidence"] or "[]")
        a["legal_basis"] = LEGAL.get(a["legal_basis_key"])
        a["created_at"] = a["created_at"].isoformat() + "Z"
        a["decided_at"] = a["decided_at"].isoformat() + "Z" if a["decided_at"] else None
        tokens |= {e["value_ref"] for e in a["evidence"] if isinstance(e["value_ref"], str)
                   and e["value_ref"].startswith("[") and e["value_ref"].endswith("]")}
    try:
        names = gateway_client.resolve_tokens([file_id, gateway_client.GLOBAL], tokens)
    except gateway_client.GatewayUnavailable:
        names = {}
    for a in alerts:
        for e in a["evidence"]:
            e["display"] = names.get(e["value_ref"], e["value_ref"]) if isinstance(e["value_ref"], str) else e["value_ref"]
    return alerts, _note_rows("WHERE n.file_id = :f", {"f": file_id})

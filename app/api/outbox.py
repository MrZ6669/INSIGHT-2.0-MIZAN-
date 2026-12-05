"""Outbox / approval endpoints. Every call needs the accountant session and the CSRF header."""
from __future__ import annotations

import json

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import text

from app import db
from app.api.auth import current_user
from app.outbox import gate

router = APIRouter(prefix="/api/outbox", tags=["outbox"])


class ApproveIn(BaseModel):
    subject: str | None = Field(default=None, max_length=200)
    body: str | None = Field(default=None, max_length=5000)


class RejectIn(BaseModel):
    reason: str = Field(min_length=3, max_length=500)


def _out(item: dict) -> dict:
    for k in ("approved_at", "sent_at", "created_at"):
        if item.get(k):
            item[k] = item[k].isoformat() + "Z"
    return item


@router.get("")
def list_items(status: str = "pending_approval", _: str = Depends(current_user)) -> list[dict]:
    with db.engine().connect() as conn:
        rows = conn.execute(text(
            "SELECT o.id, o.file_id, o.kind, o.status, o.payload, o.created_at, c.display_name AS client_name"
            " FROM outbox o JOIN files f ON f.id = o.file_id LEFT JOIN clients c ON c.id = f.client_id"
            " WHERE o.status = :s ORDER BY f.priority DESC, o.created_at"), {"s": status}).mappings()
        return [_out({**dict(r), "payload": json.loads(r["payload"])}) for r in rows]


@router.get("/{item_id}")
def get_item(item_id: str, _: str = Depends(current_user)) -> dict:
    item = gate.get(item_id)
    if item is None:
        raise HTTPException(404, "not found")
    return _out(item)


@router.post("/{item_id}/approve")
def approve(item_id: str, body: ApproveIn, user: str = Depends(current_user)) -> dict:
    try:
        return _out(gate.approve(item_id, user, subject=body.subject, body=body.body))
    except KeyError as exc:
        raise HTTPException(404, "not found") from exc
    except gate.GateError as exc:
        raise HTTPException(409, str(exc)) from exc


@router.post("/{item_id}/reject")
def reject(item_id: str, body: RejectIn, user: str = Depends(current_user)) -> dict:
    try:
        gate.reject(item_id, user, body.reason)
    except KeyError as exc:
        raise HTTPException(404, "not found") from exc
    except (gate.GateError, ValueError) as exc:
        raise HTTPException(409, str(exc)) from exc
    return {"ok": True}


@router.post("/{item_id}/send")
def send(item_id: str, user: str = Depends(current_user)) -> dict:
    """Direct send. Only succeeds for an approved item: used to show that the gate holds (trust demo)."""
    try:
        return _out(gate.send(item_id, actor="accountant", actor_id=user))
    except KeyError as exc:
        raise HTTPException(404, "not found") from exc
    except gate.GateError as exc:
        raise HTTPException(403, f"Envoi refusé : {exc}") from exc


@router.get("/{item_id}/download")
def download(item_id: str, user: str = Depends(current_user)):  # noqa: ANN201
    """Journal export file: available only once the export was approved (status sent)."""
    from fastapi.responses import Response

    from app import audit
    from app.export import journal
    item = gate.get(item_id)
    if item is None or item["kind"] != "export":
        raise HTTPException(404, "not found")
    if item["status"] != "sent" or not item["approved_by"]:
        audit.write("export.download", actor="accountant", actor_id=user, file_id=item["file_id"], step="export",
                    result="blocked", input_ref=f"outbox:{item_id}", reason="export not approved")
        raise HTTPException(403, "Export non approuvé")
    rows = journal.entries(item["file_id"])
    fmt = item["payload"].get("format", "xlsx")
    data = journal.to_xlsx(rows) if fmt == "xlsx" else journal.to_csv(rows)
    audit.write("export.download", actor="accountant", actor_id=user, file_id=item["file_id"], step="export",
                input_ref=f"outbox:{item_id}", input_summary=f"format={fmt} lines={len(rows)}")
    media = ("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" if fmt == "xlsx"
             else "text/csv; charset=utf-8")
    return Response(data, media_type=media,
                    headers={"Content-Disposition": f'attachment; filename="journal-{item["file_id"][:8]}.{fmt}"'})

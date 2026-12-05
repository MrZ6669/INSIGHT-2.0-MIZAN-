"""Files for the status board (sorted by priority, then most recent)."""
from __future__ import annotations

import json

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import text

from app import db
from app.api.auth import current_user

router = APIRouter(prefix="/api/files", tags=["files"])

_SELECT = """
SELECT f.id, f.state, f.priority, f.state_reason, f.required_docs, f.created_at, f.updated_at,
       f.client_id, c.display_name AS client_name, r.channel, r.type, r.language, r.urgency,
       r.needs, r.body_masked, r.received_at
FROM files f JOIN requests r ON r.id = f.request_id LEFT JOIN clients c ON c.id = f.client_id
"""


def _row(r) -> dict:  # noqa: ANN001 - RowMapping
    d = dict(r)
    for key in ("required_docs", "needs"):
        d[key] = json.loads(d[key]) if d[key] else []
    for key in ("created_at", "updated_at", "received_at"):
        d[key] = d[key].isoformat() + "Z" if d[key] else None
    return d


@router.get("")
def list_files(_: str = Depends(current_user)) -> list[dict]:
    with db.engine().connect() as conn:
        rows = conn.execute(text(_SELECT + " ORDER BY f.priority DESC, f.updated_at DESC LIMIT 200")).mappings()
        return [_row(r) for r in rows]


@router.get("/{file_id}")
def get_file(file_id: str, _: str = Depends(current_user)) -> dict:
    with db.engine().connect() as conn:
        r = conn.execute(text(_SELECT + " WHERE f.id = :id"), {"id": file_id}).mappings().first()
    if r is None:
        raise HTTPException(404, "file not found")
    return _row(r)

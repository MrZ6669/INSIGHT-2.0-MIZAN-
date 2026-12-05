"""Client list (fictitious demo clients)."""
from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy import text

from app import db
from app.api.auth import current_user

router = APIRouter(prefix="/api/clients", tags=["clients"])


@router.get("")
def list_clients(_: str = Depends(current_user)) -> list[dict]:
    with db.engine().connect() as conn:
        rows = conn.execute(text("SELECT * FROM clients ORDER BY display_name")).mappings()
        return [dict(r) for r in rows]

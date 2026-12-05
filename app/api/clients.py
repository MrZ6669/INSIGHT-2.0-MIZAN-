"""Clients and their e-invoicing readiness cards (pain point 2)."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import text

from app import db
from app.agent import orchestrator
from app.api.auth import current_user
from app.rules import einvoice

router = APIRouter(prefix="/api/clients", tags=["clients"])


@router.get("")
def list_clients(_: str = Depends(current_user)) -> list[dict]:
    with db.engine().connect() as conn:
        rows = [dict(r) for r in conn.execute(text("SELECT * FROM clients ORDER BY display_name")).mappings()]
    for c in rows:
        c["einvoice"] = einvoice.readiness(c, paper_sales_invoices=orchestrator.paper_sales_invoices(c["id"]))
    return rows


@router.post("/{client_id}/einvoice-advice", status_code=201)
def einvoice_advice(client_id: str, user: str = Depends(current_user)) -> dict:
    """Draft e-invoicing advice for this client. It goes to the approval queue, never straight out."""
    try:
        return {"file_id": orchestrator.propose_einvoice_advice(client_id, user)}
    except ValueError as exc:
        raise HTTPException(404, str(exc)) from exc

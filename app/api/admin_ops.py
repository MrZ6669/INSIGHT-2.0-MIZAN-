"""Export proposal, e-mail inbox scan, and the trust view of what was sent to the cloud."""
from __future__ import annotations

from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import text

from app import db
from app.api.auth import User, current_user, staff_user
from app.export import journal
from app.intake import email_in
from app.outbox import gate

router = APIRouter(prefix="/api", tags=["operations"])


class ExportIn(BaseModel):
    format: Literal["xlsx", "csv"] = "xlsx"


@router.post("/files/{file_id}/export", status_code=201)
def propose_export(file_id: str, body: ExportIn, user: str = Depends(current_user)) -> dict:
    """Prepare a journal export. It is a sensitive action: it waits for approval like a message."""
    rows = journal.entries(file_id)
    if not rows:
        raise HTTPException(409, "aucune écriture à exporter")
    debit = sum(r["debit_tnd"] for r in rows)
    item = gate.propose(file_id, "export", {
        "format": body.format, "lines": len(rows),
        "subject": f"Export du journal ({body.format.upper()})",
        "body": f"{len(rows)} lignes d'écriture, total débit = total crédit = {debit / 1000:,.3f} TND. "
                "Comptes à confirmer (TODO(confirm)).".replace(",", " "),
    }, {"plan": ["export_journal"], "documents": [], "rules": [], "alerts": [], "summary": []},
        proposed_by="accountant")
    return {"outbox_id": item}


@router.post("/intake/emails/scan")
def scan_emails(user: str = Depends(current_user)) -> dict:
    return {"file_ids": email_in.scan(user)}


@router.get("/trust/cloud-payloads")
def cloud_payloads(limit: int = Query(10, ge=1, le=50), _: User = Depends(staff_user)) -> list[dict]:
    """Exactly what left the laptop (masked), for the trust demo."""
    with db.engine().connect() as conn:
        rows = conn.execute(text("SELECT id, ts, file_id, task, sha256, payload FROM cloud_payloads"
                                 " ORDER BY id DESC LIMIT :n"), {"n": limit}).mappings().all()
    return [{**dict(r), "ts": r["ts"].isoformat() + "Z",
             "payload": r["payload"][r["payload"].find("<context>") if "<context>" in r["payload"] else
                                     max(0, r["payload"].find("<message>")):]} for r in rows]

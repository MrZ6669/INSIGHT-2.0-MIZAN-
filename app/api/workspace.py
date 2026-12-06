"""The team's front reads one role-scoped snapshot and writes through these routes. Every rule is here."""
from __future__ import annotations

from typing import Literal

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import Response
from pydantic import BaseModel, Field

from app import audit, workspace
from app.export import documents_xlsx
from app.api.auth import User, current_user, session_user

router = APIRouter(prefix="/api/workspace", tags=["workspace"])


@router.get("")
def snapshot(user: User = Depends(session_user)) -> dict:
    return workspace.snapshot(user)


XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


@router.get("/documents.xlsx")
def documents_excel(client_id: str | None = None, user: User = Depends(session_user)) -> Response:
    """The document register as Excel. Accountant: all clients or one; client: its own visible documents only
    (the client_id parameter is ignored for a client: the session decides)."""
    if user.role not in ("accountant", "client"):
        raise HTTPException(403, "not allowed for your role")
    scope = user.client_id if user.role == "client" else client_id
    data = documents_xlsx.build(user.role, scope)
    audit.write("documents.export_xlsx", actor=user.role, actor_id=user.username, step="export",
                input_summary=f"scope={scope or 'all'} bytes={len(data)}")
    name = f"documents_{scope or 'tous_clients'}.xlsx"
    return Response(data, media_type=XLSX, headers={"Content-Disposition": f'attachment; filename="{name}"'})


class RecordIn(BaseModel):
    data: dict


@router.put("/records/{kind}")
def save(kind: str, body: RecordIn, user: User = Depends(session_user)) -> dict:
    try:
        return workspace.save_record(kind, body.data, role=user.role, username=user.username, client_id=user.client_id)
    except PermissionError as exc:
        raise HTTPException(403, "not allowed for your role") from exc
    except workspace.RecordError as exc:
        raise HTTPException(422, str(exc)) from exc


@router.delete("/records/{kind}/{rid}")
def delete(kind: str, rid: str, user: User = Depends(session_user)) -> dict:
    try:
        workspace.delete_record(kind, rid, role=user.role, username=user.username, client_id=user.client_id)
    except PermissionError as exc:
        raise HTTPException(403, "not allowed") from exc
    return {"ok": True}


class FirmMessageIn(BaseModel):
    client_id: str = Field(max_length=36)
    subject: str = Field(default="", max_length=200)
    body: str = Field(min_length=1, max_length=5000)
    language: Literal["fr", "ar", "en"] = "fr"


@router.post("/messages", status_code=201)
def firm_message(body: FirmMessageIn, user: str = Depends(current_user)) -> dict:
    """An accountant writes to a client. It goes through the gate like any message, approved by this human."""
    from app.messages import send_firm_message
    try:
        return send_firm_message(body.client_id, body.subject, body.body, body.language, user)
    except KeyError as exc:
        raise HTTPException(404, "unknown client") from exc


@router.post("/bank/import", status_code=201)
async def import_bank(client_id: str = Form(max_length=36), file: UploadFile = File(...),
                      user: str = Depends(current_user)) -> dict:
    """A bank statement exported as CSV (date; label; amount, or date; label; debit; credit). Lines are stored
    for the client and matched against extracted invoices by the server."""
    data = await file.read(2_000_001)
    if len(data) > 2_000_000:
        raise HTTPException(413, "file too large")
    try:
        rows = workspace.parse_bank_csv(data.decode("utf-8-sig", errors="replace"))
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    saved = 0
    for r in rows:
        workspace.save_record("bank_tx", {**r, "clientId": client_id}, role="accountant", username=user,
                              client_id=None)
        saved += 1
    return {"imported": saved}


class AnalysisIn(BaseModel):
    client_id: str | None = Field(default=None, max_length=36)


@router.post("/analysis/run")
def run_analysis(body: AnalysisIn, user: str = Depends(current_user)) -> dict:
    """Accountant only: re-read the documents the agent could not finish, then rerun the checks and red flags."""
    from app.agent.orchestrator import reanalyze
    return reanalyze(body.client_id or None, user)

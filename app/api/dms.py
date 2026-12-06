"""Accountant side of the client folders: documents per client, filing uploads, asking for a missing
document (drafted for approval, never sent here), the monthly workflow and the tax calendar.
The admin has no route here (separation of duties); the client uses /api/portal."""
from __future__ import annotations

from datetime import date

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, HTTPException, UploadFile
from pydantic import BaseModel, Field
from sqlalchemy import text

from app import db, dms, gateway_client
from app.agent import orchestrator
from app.api.auth import current_user
from app.api.intake import _read_uploads

router = APIRouter(prefix="/api/dms", tags=["dms"])


def _client(client_id: str) -> dict:
    with db.engine().connect() as conn:
        c = conn.execute(text("SELECT * FROM clients WHERE id=:c"), {"c": client_id}).mappings().first()
    if c is None:
        raise HTTPException(404, "unknown client")
    return dict(c)


def _422(fn, *a, **kw):  # noqa: ANN001, ANN002, ANN003, ANN202
    try:
        return fn(*a, **kw)
    except dms.DmsError as exc:
        raise HTTPException(422, str(exc)) from exc


@router.get("/tree")
def tree(_: str = Depends(current_user)) -> list[dict]:
    return dms.TREE


@router.get("/calendar")
def all_obligations(_: str = Depends(current_user)) -> list[dict]:
    with db.engine().connect() as conn:
        clients = [dict(r) for r in conn.execute(text("SELECT * FROM clients ORDER BY display_name")).mappings()]
    return [{"client_id": c["id"], "client_name": c["display_name"], "obligations": dms.obligations(c)}
            for c in clients]


@router.get("/{client_id}")
def client_folder(client_id: str, _: str = Depends(current_user)) -> dict:
    c = _client(client_id)
    return {"client": {"id": c["id"], "name": c["display_name"]}, "tree": dms.TREE,
            "documents": dms.documents(client_id, client_view=False), "workflow": dms.workflow(client_id)}


@router.post("/{client_id}/upload", status_code=201)
async def upload(client_id: str, background: BackgroundTasks, folder: str = Form(...), period: str = Form(""),
                 note: str = Form("", max_length=2000), client_visible: bool = Form(True),
                 files: list[UploadFile] = File(...), user: str = Depends(current_user)) -> dict:
    _client(client_id)
    uploads = await _read_uploads(files)
    try:
        file_id = _422(dms.upload, client_id, folder, period or None, note, uploads, actor="accountant",
                       actor_id=user, client_visible=client_visible)
    except gateway_client.GatewayUnavailable as exc:
        raise HTTPException(503, "passerelle indisponible") from exc
    background.add_task(orchestrator.process, file_id, note or "Dépôt de documents")
    return {"file_id": file_id}


class MissingIn(BaseModel):
    label: str = Field(min_length=2, max_length=255)
    reason: str = Field(min_length=2, max_length=500)
    deadline: date | None = None
    folder: str | None = None
    period: str | None = None


@router.post("/{client_id}/missing", status_code=201)
def ask_missing(client_id: str, body: MissingIn, user: str = Depends(current_user)) -> dict:
    _client(client_id)
    try:
        return _422(dms.request_missing, client_id, label=body.label, reason=body.reason, deadline=body.deadline,
                    folder=body.folder, period=body.period, actor_id=user)
    except gateway_client.GatewayUnavailable as exc:
        raise HTTPException(503, "passerelle indisponible") from exc


class WorkflowIn(BaseModel):
    period: str
    stage: int


@router.put("/{client_id}/workflow")
def set_workflow(client_id: str, body: WorkflowIn, user: str = Depends(current_user)) -> list[dict]:
    _client(client_id)
    _422(dms.set_workflow, client_id, body.period, body.stage, user)
    return dms.workflow(client_id)

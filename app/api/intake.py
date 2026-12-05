"""Intake endpoints: the web form submits a request with attachments; processing runs in the background."""
from __future__ import annotations

from pathlib import Path

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, HTTPException, UploadFile

from app import gateway_client
from app.agent import orchestrator
from app.agent.states import State
from app.api.auth import current_user

router = APIRouter(prefix="/api", tags=["intake"])
MAX_FILES, MAX_BYTES = 10, 10 * 1024 * 1024
ALLOWED_EXT = {".pdf", ".xml", ".jpg", ".jpeg", ".png"}


async def _read_uploads(files: list[UploadFile]) -> list[tuple[str, bytes]]:
    if len(files) > MAX_FILES:
        raise HTTPException(422, f"{MAX_FILES} fichiers maximum")
    out = []
    for f in files:
        name = Path(f.filename or "document").name
        if Path(name).suffix.lower() not in ALLOWED_EXT:
            raise HTTPException(415, f"type de fichier non accepté : {name}")
        data = await f.read(MAX_BYTES + 1)
        if len(data) > MAX_BYTES:
            raise HTTPException(413, f"fichier trop volumineux : {name}")
        out.append((name, data))
    return out


@router.post("/requests", status_code=201)
async def create_request(background: BackgroundTasks, text: str = Form(min_length=1, max_length=8000),
                         client_id: str | None = Form(None), channel: str = Form("form", pattern="^(email|form|photo)$"),
                         sender_ref: str | None = Form(None, max_length=64),
                         files: list[UploadFile] = File(default_factory=list),
                         user: str = Depends(current_user)) -> dict:
    uploads = await _read_uploads(files)
    try:
        file_id = orchestrator.intake(text, client_id=client_id or None, channel=channel, sender_ref=sender_ref,
                                      actor_id=user, attachments=uploads)
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    except gateway_client.GatewayUnavailable as exc:
        raise HTTPException(503, "passerelle documents indisponible") from exc
    background.add_task(orchestrator.process, file_id, text)
    return {"file_id": file_id, "state": "RECEIVED"}


@router.post("/files/{file_id}/documents", status_code=201)
async def add_documents(file_id: str, background: BackgroundTasks, files: list[UploadFile] = File(...),
                        user: str = Depends(current_user)) -> dict:
    """Client sent the missing documents: store them and re-check the file (missing-document loop)."""
    state = orchestrator.file_state(file_id)
    if state is None:
        raise HTTPException(404, "dossier introuvable")
    if state != State.WAITING_DOCS:
        raise HTTPException(409, "le dossier n'attend pas de documents")
    uploads = await _read_uploads(files)
    ids = [orchestrator.add_document(file_id, name, data, actor_id=user) for name, data in uploads]
    background.add_task(orchestrator._safe, file_id, lambda: orchestrator.check_and_continue(file_id))
    return {"document_ids": ids}

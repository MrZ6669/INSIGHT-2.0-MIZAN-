"""Intake endpoint: the web form submits a request; classification runs in the background."""
from __future__ import annotations

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException

from app.agent import orchestrator
from app.api.auth import current_user
from app.models import RequestIn

router = APIRouter(prefix="/api", tags=["intake"])


@router.post("/requests", status_code=201)
def create_request(body: RequestIn, background: BackgroundTasks,
                   user: str = Depends(current_user)) -> dict:
    try:
        file_id = orchestrator.intake(body.text, client_id=body.client_id, channel=body.channel,
                                      sender_ref=body.sender_ref, actor_id=user)
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    background.add_task(orchestrator.process, file_id, body.text)
    return {"file_id": file_id, "state": "RECEIVED"}

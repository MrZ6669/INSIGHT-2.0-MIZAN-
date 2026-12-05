"""Copilot endpoint. The Copilot can navigate, query, explain or prepare; never approve or send."""
from __future__ import annotations

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from app.api.auth import current_user
from app.copilot import router as copilot

router = APIRouter(prefix="/api/copilot", tags=["copilot"])


class CopilotIn(BaseModel):
    message: str = Field(min_length=1, max_length=1000)


@router.post("")
def ask(body: CopilotIn, user: str = Depends(current_user)) -> dict:
    return copilot.handle(body.message, user)

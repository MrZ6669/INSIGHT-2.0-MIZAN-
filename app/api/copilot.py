"""Copilot endpoint, for every role. It can navigate, query, explain or prepare; never approve or send."""
from __future__ import annotations

from typing import Literal

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from app.api.auth import User, session_user
from app.copilot import router as copilot

router = APIRouter(prefix="/api/copilot", tags=["copilot"])


class CopilotIn(BaseModel):
    message: str = Field(min_length=1, max_length=1000)
    lang: Literal["fr", "ar", "en"] | None = None


@router.post("")
def ask(body: CopilotIn, user: User = Depends(session_user)) -> dict:
    return copilot.handle(body.message, user, body.lang)

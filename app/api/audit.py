"""Audit log reading and chain verification (read-only: nothing here can change the log)."""
from __future__ import annotations

from typing import Literal

from fastapi import APIRouter, Depends, Query

from app import audit
from app.api.auth import current_user
from app.audit.log import recent

router = APIRouter(prefix="/api/audit", tags=["audit"])


@router.get("")
def list_entries(file_id: str | None = None, limit: int = Query(200, ge=1, le=1000),
                 actor: Literal["agent", "accountant", "copilot", "system", "gateway"] | None = None,
                 action: str | None = Query(None, max_length=40, pattern=r"^[a-z_.]+$"),
                 result: Literal["ok", "error", "blocked", "flagged"] | None = None,
                 data_class: Literal["SENSITIVE", "MASKED", "PUBLIC"] | None = None,
                 _: str = Depends(current_user)) -> list[dict]:
    rows = recent(limit=limit, file_id=file_id, actor=actor, action=action, result=result, data_class=data_class)
    for r in rows:
        r["ts"] = r["ts"].isoformat() + "Z"
    return rows


@router.get("/verify")
def verify_chain(user: str = Depends(current_user)) -> dict:
    result = audit.verify()
    audit.write("audit.verify", actor="accountant", actor_id=user, step="audit",
                result="ok" if result["status"] == "intact" else "flagged", input_summary=result["message"])
    return result

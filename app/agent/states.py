"""File state machine. Only `transition()` changes a file's state, and every transition is logged."""
from __future__ import annotations

from datetime import UTC, datetime
from enum import StrEnum

from sqlalchemy import text

from app import audit, db


class State(StrEnum):
    RECEIVED = "RECEIVED"
    CLASSIFIED = "CLASSIFIED"
    CHECKING_DOCS = "CHECKING_DOCS"
    WAITING_DOCS = "WAITING_DOCS"
    EXTRACTING = "EXTRACTING"
    VALIDATED = "VALIDATED"
    DRAFTED = "DRAFTED"
    WAITING_VALIDATION = "WAITING_VALIDATION"
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"
    EDITED = "EDITED"
    SENT = "SENT"
    DONE = "DONE"
    NEEDS_HUMAN = "NEEDS_HUMAN"


S = State
TRANSITIONS: dict[State, set[State]] = {
    S.RECEIVED: {S.CLASSIFIED},
    S.CLASSIFIED: {S.CHECKING_DOCS, S.DRAFTED},  # DRAFTED directly when the firm writes on its own initiative
    S.CHECKING_DOCS: {S.WAITING_DOCS, S.EXTRACTING},
    S.WAITING_DOCS: {S.CHECKING_DOCS, S.DRAFTED},  # DRAFTED = reminder drafted for the client
    S.EXTRACTING: {S.VALIDATED},
    S.VALIDATED: {S.DRAFTED},
    S.DRAFTED: {S.WAITING_VALIDATION},
    S.WAITING_VALIDATION: {S.APPROVED, S.REJECTED, S.EDITED},
    S.REJECTED: {S.DRAFTED},
    S.EDITED: {S.DRAFTED, S.APPROVED},
    S.APPROVED: {S.SENT},
    S.SENT: {S.DONE, S.WAITING_DOCS},
    S.DONE: set(),
    # The accountant resolves a NEEDS_HUMAN file by sending it back into the flow.
    S.NEEDS_HUMAN: {S.RECEIVED, S.CLASSIFIED, S.CHECKING_DOCS, S.DRAFTED, S.DONE},
}


class InvalidTransition(ValueError):
    """Raised when a transition is not in the table."""


def allowed(src: State, dst: State) -> bool:
    """Any state may go to NEEDS_HUMAN on error or doubt; otherwise follow the table."""
    return (dst == S.NEEDS_HUMAN and src != S.DONE) or dst in TRANSITIONS[src]


def transition(file_id: str, dst: State, *, reason: str = "", actor: str = "agent",
               actor_id: str | None = None) -> None:
    """Move a file to `dst` (checked against the table) and log it."""
    with db.engine().begin() as conn:
        cur = conn.execute(text("SELECT state FROM files WHERE id = :id FOR UPDATE"),
                           {"id": file_id}).scalar()
        if cur is None:
            raise KeyError(file_id)
        src = State(cur)
        if not allowed(src, dst):
            audit.write("state.transition", actor=actor, actor_id=actor_id, file_id=file_id,
                        step="state", result="blocked", reason=f"{src} -> {dst} not allowed")
            raise InvalidTransition(f"{src} -> {dst}")
        conn.execute(text("UPDATE files SET state = :s, state_reason = :r, updated_at = :t WHERE id = :id"),
                     {"s": dst.value, "r": reason[:255], "t": datetime.now(UTC).replace(tzinfo=None),
                      "id": file_id})
    audit.write("state.transition", actor=actor, actor_id=actor_id, file_id=file_id, step="state",
                input_summary=f"{src} -> {dst}", reason=reason or None)

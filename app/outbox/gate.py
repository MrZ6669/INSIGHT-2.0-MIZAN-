"""Approval gate + outbox (feature 22). Enforced HERE, on the server, not in prompts or in React.

The agent can only PROPOSE. `approve`/`reject` need an accountant username (from the session cookie).
`send` refuses anything that is not approved with an approver, and logs the refusal.
Neither the agent nor the Copilot has a tool that calls approve, reject or send.
"""
from __future__ import annotations

import json
import uuid
from datetime import UTC, datetime

from sqlalchemy import text

from app import audit, db
from app.agent.states import State, transition

KINDS = {"client_message", "reminder", "export", "master_data_change", "close_file"}
MESSAGE_KINDS = {"client_message", "reminder"}  # only these move the file through the state machine


class GateError(PermissionError):
    """A sensitive action was attempted without a valid approval."""


def _now() -> datetime:
    return datetime.now(UTC).replace(tzinfo=None)


def get(item_id: str) -> dict | None:
    with db.engine().connect() as conn:
        row = conn.execute(text("SELECT * FROM outbox WHERE id = :id"), {"id": item_id}).mappings().first()
    if row is None:
        return None
    item = dict(row)
    for key in ("payload", "why"):
        item[key] = json.loads(item[key]) if item[key] else None
    return item


def propose(file_id: str, kind: str, payload: dict, why: dict, proposed_by: str = "agent") -> str:
    """Create a pending_approval item. This is all the agent can do."""
    if kind not in KINDS:
        raise ValueError(kind)
    item_id = str(uuid.uuid4())
    with db.engine().begin() as conn:
        conn.execute(text("INSERT INTO outbox (id, file_id, kind, payload, why, proposed_by, status, created_at)"
                          " VALUES (:id, :f, :k, :p, :w, :by, 'pending_approval', :t)"),
                     {"id": item_id, "f": file_id, "k": kind, "p": json.dumps(payload, ensure_ascii=False),
                      "w": json.dumps(why, ensure_ascii=False), "by": proposed_by, "t": _now()})
    audit.write("outbox.proposed", actor=proposed_by, file_id=file_id, step="outbox",
                input_ref=f"outbox:{item_id}", input_summary=f"kind={kind}")
    _notify_proposed(file_id, kind, item_id)
    return item_id


def _client_of(file_id: str) -> str | None:
    with db.engine().connect() as conn:
        return conn.execute(text("SELECT client_id FROM files WHERE id=:f"), {"f": file_id}).scalar()


def _notify_proposed(file_id: str, kind: str, item_id: str) -> None:
    from app import platform
    cid = _client_of(file_id)
    platform.notify_accountants(cid, "toApprove", {"client": platform.client_name(cid), "kind": kind},
                                f"/validation/{item_id}")


def _notify_sent(item: dict) -> None:
    """The client is told a message arrived; only the subject, never anything internal."""
    from app import platform
    payload = item["payload"] if isinstance(item["payload"], dict) else json.loads(item["payload"])
    reminder = item["kind"] == "reminder"
    platform.notify_client(_client_of(item["file_id"]), "documentRequested" if reminder else "messageReceived",
                           {"subject": payload.get("subject", "")}, "/documents-demandes" if reminder else "/messages")


def _require_accountant(user: str | None, action: str, item_id: str, file_id: str | None) -> None:
    if not user:
        audit.write(action, actor="system", file_id=file_id, step="gate", result="blocked",
                    input_ref=f"outbox:{item_id}", reason="no authenticated accountant")
        raise GateError("an authenticated accountant is required")


def approve(item_id: str, user: str, *, subject: str | None = None, body: str | None = None) -> dict:
    """Approve (optionally after editing) a pending item, then send it."""
    item = get(item_id)
    if item is None:
        raise KeyError(item_id)
    _require_accountant(user, "outbox.approve", item_id, item["file_id"])
    edited = False
    payload = dict(item["payload"])
    if subject is not None and subject != payload.get("subject"):
        payload["subject"], edited = subject, True
    if body is not None and body != payload.get("body"):
        payload["body"], edited = body, True
    with db.engine().begin() as conn:
        n = conn.execute(text("UPDATE outbox SET status='approved', approved_by=:u, approved_at=:t, edited=:e,"
                              " payload=:p WHERE id=:id AND status='pending_approval'"),
                         {"u": user, "t": _now(), "e": edited, "p": json.dumps(payload, ensure_ascii=False),
                          "id": item_id}).rowcount
    if n != 1:
        raise GateError(f"item is {item['status']}, not pending_approval")
    if item["kind"] in MESSAGE_KINDS:
        if edited:
            transition(item["file_id"], State.EDITED, reason="message modifié par le comptable",
                       actor="accountant", actor_id=user)
        transition(item["file_id"], State.APPROVED, reason="approuvé", actor="accountant", actor_id=user)
    audit.write("outbox.approved", actor="accountant", actor_id=user, file_id=item["file_id"], step="gate",
                input_ref=f"outbox:{item_id}", input_summary=f"kind={item['kind']} edited={edited}")
    return send(item_id, actor="system", actor_id=user)


def reject(item_id: str, user: str, reason: str) -> None:
    item = get(item_id)
    if item is None:
        raise KeyError(item_id)
    _require_accountant(user, "outbox.reject", item_id, item["file_id"])
    if not reason or len(reason.strip()) < 3:
        raise ValueError("a reason is required to reject")
    with db.engine().begin() as conn:
        n = conn.execute(text("UPDATE outbox SET status='rejected', rejected_reason=:r, approved_by=NULL"
                              " WHERE id=:id AND status='pending_approval'"),
                         {"r": reason.strip()[:500], "id": item_id}).rowcount
    if n != 1:
        raise GateError(f"item is {item['status']}, not pending_approval")
    if item["kind"] in MESSAGE_KINDS:
        transition(item["file_id"], State.REJECTED, reason="rejeté par le comptable", actor="accountant",
                   actor_id=user)
    audit.write("outbox.rejected", actor="accountant", actor_id=user, file_id=item["file_id"], step="gate",
                input_ref=f"outbox:{item_id}", reason=reason.strip()[:500])


def send(item_id: str, *, actor: str = "system", actor_id: str | None = None) -> dict:
    """Deliver an APPROVED item (simulated e-mail). Anything else is refused and logged."""
    item = get(item_id)
    if item is None:
        raise KeyError(item_id)
    if item["status"] != "approved" or not item["approved_by"]:
        audit.write("outbox.send", actor=actor, actor_id=actor_id, file_id=item["file_id"], step="gate",
                    result="blocked", input_ref=f"outbox:{item_id}",
                    reason=f"send refused: status={item['status']}, approved_by={'set' if item['approved_by'] else 'none'}")
        raise GateError("not approved by an accountant")
    with db.engine().begin() as conn:
        conn.execute(text("UPDATE outbox SET status='sent', sent_at=:t WHERE id=:id AND status='approved'"),
                     {"t": _now(), "id": item_id})
    audit.write("outbox.sent", actor=actor, actor_id=actor_id, file_id=item["file_id"], step="gate",
                input_ref=f"outbox:{item_id}", input_summary=f"kind={item['kind']} channel=email(simulated)")
    if item["kind"] not in MESSAGE_KINDS:
        return get(item_id)
    _notify_sent(item)
    transition(item["file_id"], State.SENT, reason="message envoyé", actor="system")
    if item["kind"] == "reminder":
        transition(item["file_id"], State.WAITING_DOCS, reason="relance envoyée, en attente du client")
    else:
        transition(item["file_id"], State.DONE, reason="dossier traité")
    return get(item_id)

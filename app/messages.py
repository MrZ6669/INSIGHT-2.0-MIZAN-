"""Messages written by the accountant from the conversation screen. The accountant is the human approver:
the message is proposed to the gate and approved by that same person, so it is logged like any other."""
from __future__ import annotations

from sqlalchemy import text as sql

from app import db
from app.agent import orchestrator
from app.agent.states import State, transition
from app.outbox import gate


def send_firm_message(client_id: str, subject: str, body: str, language: str, user: str) -> dict:
    with db.engine().connect() as conn:
        if not conn.execute(sql("SELECT 1 FROM clients WHERE id=:c"), {"c": client_id}).first():
            raise KeyError(client_id)
    subject = subject.strip() or {"fr": "Message du cabinet", "ar": "رسالة من المكتب",
                                  "en": "Message from the firm"}[language]
    file_id = orchestrator.intake(f"Message du cabinet : {subject}", client_id=client_id, channel="firm",
                                  sender_ref=f"accountant:{user}", actor_id=user)
    with db.engine().begin() as conn:
        conn.execute(sql("UPDATE requests r JOIN files f ON f.request_id = r.id SET r.type='other', r.language=:l,"
                         " r.urgency='normal' WHERE f.id=:f"), {"l": language, "f": file_id})
    transition(file_id, State.CLASSIFIED, reason="message du cabinet", actor="accountant", actor_id=user)
    transition(file_id, State.DRAFTED, reason="rédigé par le comptable", actor="accountant", actor_id=user)
    why = {"plan": ["firm_message"], "draft_source": "accountant", "alerts": [], "documents": [], "rules": [],
           "checklist": [], "summary": ["Message écrit par le comptable"]}
    item_id = gate.propose(file_id, "client_message", {"subject": subject, "body": body, "language": language}, why,
                           proposed_by="accountant")
    transition(file_id, State.WAITING_VALIDATION, reason="en attente de validation", actor="accountant", actor_id=user)
    gate.approve(item_id, user)
    return {"file_id": file_id, "outbox_id": item_id}

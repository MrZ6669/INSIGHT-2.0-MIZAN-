"""Orchestrator: drives one file through the pipeline. Phase 1 covers intake -> classify -> checklist.

The raw request text is held in memory only: it is stored in the vault by the gateway and the
`insight` schema keeps the masked text. Any error moves the file to NEEDS_HUMAN instead of crashing.
"""
from __future__ import annotations

import json
import logging
import uuid
from datetime import UTC, datetime

from sqlalchemy import text as sql

from app import audit, db, gateway_client
from app.agent import classify as classify_mod
from app.agent.states import State, transition
from app.config import ROOT
from app.llm.router import LocalModelUnavailable

log = logging.getLogger(__name__)
REQUEST_TYPES = json.loads((ROOT / "app/rules/request_types.json").read_text(encoding="utf-8"))["types"]
PRIORITY = {"high": 2, "normal": 1, "low": 0}


def _now() -> datetime:
    return datetime.now(UTC).replace(tzinfo=None)


def intake(text: str, *, client_id: str | None, channel: str, sender_ref: str | None,
           actor_id: str) -> str:
    """Register a new request and its file (state RECEIVED). Returns the file id."""
    file_id, request_id = str(uuid.uuid4()), str(uuid.uuid4())
    known_names: list[dict] = []
    if client_id:
        with db.engine().connect() as conn:
            row = conn.execute(sql("SELECT display_name, name_token FROM clients WHERE id = :id"),
                               {"id": client_id}).mappings().first()
        if row is None:
            raise ValueError("unknown client")
        known_names.append({"token": row["name_token"], "value": row["display_name"], "kind": "CLIENT"})

    masked, raw_ref, summary, reason = None, None, f"channel={channel} chars={len(text)}", None
    try:
        red = gateway_client.redact(file_id, text, known_names)
        masked, raw_ref = red["masked"], red["raw_ref"]
        summary += " masked=" + ",".join(f"{k}:{v}" for k, v in sorted(red["counts"].items()))
    except gateway_client.GatewayUnavailable as exc:
        reason = f"gateway unavailable ({exc}); raw text not stored"

    now = _now()
    with db.engine().begin() as conn:
        conn.execute(sql("INSERT INTO requests (id, channel, received_at, sender_ref, client_id, body_masked, raw_ref)"
                         " VALUES (:id, :ch, :t, :s, :c, :m, :r)"),
                     {"id": request_id, "ch": channel, "t": now, "s": sender_ref, "c": client_id,
                      "m": masked, "r": raw_ref})
        conn.execute(sql("INSERT INTO files (id, client_id, request_id, state, priority, created_at, updated_at)"
                         " VALUES (:id, :c, :r, 'RECEIVED', 1, :t, :t)"),
                     {"id": file_id, "c": client_id, "r": request_id, "t": now})
    audit.write("request.received", actor="accountant", actor_id=actor_id, file_id=file_id,
                step="intake", input_ref=f"request:{request_id}", input_summary=summary,
                result="flagged" if reason else "ok", reason=reason)
    return file_id


def process(file_id: str, text: str) -> None:
    """Classify the request and build the document checklist. Never raises."""
    try:
        _process(file_id, text)
    except Exception as exc:  # reliability rule: flag, never crash
        log.exception("processing failed for %s", file_id)
        audit.write("file.error", actor="agent", file_id=file_id, step="orchestrator",
                    result="error", reason=type(exc).__name__)
        try:
            transition(file_id, State.NEEDS_HUMAN, reason=f"erreur interne ({type(exc).__name__})")
        except Exception:
            log.exception("could not move %s to NEEDS_HUMAN", file_id)


def _process(file_id: str, text: str) -> None:
    with db.engine().connect() as conn:
        request_id = conn.execute(sql("SELECT request_id FROM files WHERE id = :id"), {"id": file_id}).scalar()
    try:
        result, source = classify_mod.classify(text, file_id=file_id)
    except LocalModelUnavailable:
        hint = classify_mod.keyword_classify(text)
        _save_classification(request_id, hint)
        audit.write("request.classify", actor="agent", file_id=file_id, step="classify",
                    result="blocked", data_class="SENSITIVE", target="local",
                    reason="local model unavailable: fail closed, no cloud fallback",
                    input_summary=f"keyword_hint type={hint.type} language={hint.language}")
        transition(file_id, State.NEEDS_HUMAN, reason="modèle local indisponible")
        return

    _save_classification(request_id, result)
    with db.engine().begin() as conn:
        conn.execute(sql("UPDATE files SET priority = :p WHERE id = :id"),
                     {"p": PRIORITY[result.urgency], "id": file_id})
    audit.write("request.classify", actor="agent", file_id=file_id, step="classify",
                result="flagged" if result.injection_suspected else "ok",
                input_summary=f"type={result.type} language={result.language} urgency={result.urgency} "
                              f"source={source}",
                reason="possible instruction inside the request" if result.injection_suspected else None)
    transition(file_id, State.CLASSIFIED, reason=f"type {result.type}")

    required = REQUEST_TYPES.get(result.type, REQUEST_TYPES["other"])["required_docs"]
    checklist = [{"doc_type": d, "status": "missing"} for d in required]
    with db.engine().begin() as conn:
        conn.execute(sql("UPDATE files SET required_docs = :d WHERE id = :id"),
                     {"d": json.dumps(checklist), "id": file_id})
    transition(file_id, State.CHECKING_DOCS, reason=f"{len(checklist)} document(s) requis")
    audit.write("documents.checklist", actor="agent", file_id=file_id, step="documents",
                input_summary=f"required={len(checklist)} missing={len(checklist)}")
    if checklist:
        transition(file_id, State.WAITING_DOCS, reason="documents manquants")


def file_state(file_id: str) -> str | None:
    """Current state of a file (None if unknown)."""
    with db.engine().connect() as conn:
        return conn.execute(sql("SELECT state FROM files WHERE id = :id"), {"id": file_id}).scalar()


def _save_classification(request_id: str, c) -> None:  # noqa: ANN001 - Classification
    with db.engine().begin() as conn:
        conn.execute(sql("UPDATE requests SET type = :t, language = :l, urgency = :u, needs = :n WHERE id = :id"),
                     {"t": c.type, "l": c.language, "u": c.urgency, "n": json.dumps(c.needs, ensure_ascii=False),
                      "id": request_id})

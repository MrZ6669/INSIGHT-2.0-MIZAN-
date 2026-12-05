"""Client portal: a client sees and does ONLY what concerns their own company.

Suspicion firewall: the portal never returns alerts, internal notes, drafts waiting for approval,
priorities, extraction details or state reasons. Every internal state is mapped to one of three
neutral statuses, so "À vérifier" (NEEDS_HUMAN) looks the same as any file in progress.
A file of another client answers 404 (not 403), so its existence is not revealed.
"""
from __future__ import annotations

import json

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy import bindparam, text

from app import audit, db, gateway_client
from app.agent import orchestrator
from app.agent.states import State
from app.api.auth import User, client_user
from app.api.intake import _read_uploads
from app.rules import einvoice

router = APIRouter(prefix="/api/portal", tags=["portal"])
CLIENT_KINDS = ("client_message", "reminder")


def client_status(state: str) -> str:
    """Neutral status shown to the client: waiting_for_you | done | in_progress."""
    if state == State.WAITING_DOCS:
        return "waiting_for_you"
    if state == State.DONE:
        return "done"
    return "in_progress"


def _iso(v) -> str | None:  # noqa: ANN001
    return v.isoformat() + "Z" if v is not None else None


def _own_file(conn, file_id: str, user: User) -> dict:  # noqa: ANN001
    r = conn.execute(text("SELECT f.id, f.state, f.created_at, f.updated_at, r.type FROM files f"
                          " JOIN requests r ON r.id = f.request_id WHERE f.id = :f AND f.client_id = :c"),
                     {"f": file_id, "c": user.client_id}).mappings().first()
    if r is None:
        raise HTTPException(404, "not found")
    return {"id": r["id"], "status": client_status(r["state"]), "type": r["type"],
            "created_at": _iso(r["created_at"]), "updated_at": _iso(r["updated_at"])}


@router.get("/files")
def my_files(user: User = Depends(client_user)) -> list[dict]:
    with db.engine().connect() as conn:
        ids = [r[0] for r in conn.execute(text("SELECT id FROM files WHERE client_id = :c ORDER BY updated_at DESC"
                                               " LIMIT 100"), {"c": user.client_id})]
        files = [_own_file(conn, i, user) for i in ids]
        counts = text("SELECT file_id, COUNT(*) FROM outbox WHERE status = 'sent' AND kind IN :k"
                      " AND file_id IN :ids GROUP BY file_id").bindparams(bindparam("k", expanding=True),
                                                                          bindparam("ids", expanding=True))
        unread = dict(conn.execute(counts, {"k": list(CLIENT_KINDS), "ids": ids or ["-"]}).all())
    for f in files:
        f["messages"] = unread.get(f["id"], 0)
    return files


@router.get("/files/{file_id}")
def my_file(file_id: str, user: User = Depends(client_user)) -> dict:
    with db.engine().connect() as conn:
        out = _own_file(conn, file_id, user)
        out["documents"] = [{"filename": r[0], "created_at": _iso(r[1])} for r in conn.execute(text(
            "SELECT filename, created_at FROM documents WHERE file_id = :f ORDER BY created_at"), {"f": file_id})]
        out["messages"] = [{"subject": json.loads(p).get("subject"), "body": json.loads(p).get("body"),
                            "sent_at": _iso(t)} for p, t in conn.execute(text(
            "SELECT payload, sent_at FROM outbox WHERE file_id = :f AND status = 'sent'"
            " AND kind IN ('client_message', 'reminder') ORDER BY sent_at"), {"f": file_id})]
    audit.write("portal.file_viewed", actor="client", actor_id=user.username, file_id=file_id, step="portal")
    return out


@router.post("/requests", status_code=201)
async def new_request(background: BackgroundTasks, text_: str = Form(alias="text", min_length=1, max_length=8000),
                      files: list[UploadFile] = File(default_factory=list),
                      user: User = Depends(client_user)) -> dict:
    """The client is always the logged-in client: a client_id sent by the browser is never trusted."""
    uploads = await _read_uploads(files)
    try:
        file_id = orchestrator.intake(text_, client_id=user.client_id, channel="portal",
                                      sender_ref=f"portal:{user.username}", actor_id=user.username,
                                      attachments=uploads, actor="client")
    except gateway_client.GatewayUnavailable as exc:
        raise HTTPException(503, "service temporarily unavailable") from exc
    background.add_task(orchestrator.process, file_id, text_)
    return {"file_id": file_id, "status": "in_progress"}


@router.post("/files/{file_id}/documents", status_code=201)
async def send_documents(file_id: str, background: BackgroundTasks, files: list[UploadFile] = File(...),
                         user: User = Depends(client_user)) -> dict:
    with db.engine().connect() as conn:
        f = _own_file(conn, file_id, user)
    if f["status"] != "waiting_for_you":
        raise HTTPException(409, "no document is expected for this file")
    uploads = await _read_uploads(files)
    for name, data in uploads:
        orchestrator.add_document(file_id, name, data, actor_id=user.username, actor="client")
    background.add_task(orchestrator._safe, file_id, lambda: orchestrator.check_and_continue(file_id))
    return {"received": len(uploads)}


@router.get("/einvoice")
def my_einvoice(user: User = Depends(client_user)) -> dict:
    with db.engine().connect() as conn:
        c = dict(conn.execute(text("SELECT * FROM clients WHERE id = :c"), {"c": user.client_id}).mappings().one())
    return {"client_name": c["display_name"],
            "einvoice": einvoice.readiness(c, paper_sales_invoices=orchestrator.paper_sales_invoices(c["id"]))}

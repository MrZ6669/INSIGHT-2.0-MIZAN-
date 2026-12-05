"""Simulated e-mail intake (feature 1): reads .eml files from a folder (INBOX_DIR, mounted read-only).

The sender is matched to a client by the SHA-256 of the address (no address is stored). Each mail is
processed once (remembered by the SHA-256 of the file). Attachments go to the gateway like uploads.
"""
from __future__ import annotations

import hashlib
import os
import threading
from datetime import UTC, datetime
from email import policy
from email.parser import BytesParser
from email.utils import parseaddr
from pathlib import Path

from sqlalchemy import text

from app import audit, db
from app.agent import orchestrator

INBOX = Path(os.environ.get("INBOX_DIR", "/srv/inbox"))
ALLOWED_EXT = {".pdf", ".xml", ".jpg", ".jpeg", ".png"}


def parse(raw: bytes) -> dict:
    """{sender_sha256, subject, body, attachments: [(name, bytes)]}."""
    msg = BytesParser(policy=policy.default).parsebytes(raw)
    sender = parseaddr(str(msg.get("From", "")))[1].strip().lower()
    body_part = msg.get_body(preferencelist=("plain",))
    body = body_part.get_content().strip() if body_part else ""
    attachments = []
    for part in msg.iter_attachments():
        name = Path(part.get_filename() or "piece").name
        if Path(name).suffix.lower() in ALLOWED_EXT:
            attachments.append((name, part.get_payload(decode=True) or b""))
    return {"sender_sha256": hashlib.sha256(sender.encode()).hexdigest(), "subject": str(msg.get("Subject", "")),
            "body": body, "attachments": attachments}


def scan(actor_id: str) -> list[str]:
    """Register every new .eml as a request; processing runs in background threads. Returns file ids."""
    created = []
    if not INBOX.exists():
        return created
    for path in sorted(INBOX.glob("*.eml")):
        raw = path.read_bytes()
        sha = hashlib.sha256(raw).hexdigest()
        with db.engine().connect() as conn:
            if conn.execute(text("SELECT 1 FROM inbox_seen WHERE sha256 = :h"), {"h": sha}).first():
                continue
        mail = parse(raw)
        with db.engine().connect() as conn:
            client_id = conn.execute(text("SELECT client_id FROM client_contacts WHERE email_sha256 = :h"),
                                     {"h": mail["sender_sha256"]}).scalar()
        body = f"{mail['subject']}\n{mail['body']}".strip()
        file_id = orchestrator.intake(body, client_id=client_id, channel="email", sender_ref=f"email:{sha[:12]}",
                                      actor_id=actor_id, attachments=mail["attachments"])
        with db.engine().begin() as conn:
            conn.execute(text("INSERT INTO inbox_seen VALUES (:h, :f, :t)"),
                         {"h": sha, "f": file_id, "t": datetime.now(UTC).replace(tzinfo=None)})
        audit.write("email.received", actor="system", file_id=file_id, step="intake",
                    input_summary=f"attachments={len(mail['attachments'])} known_sender={client_id is not None}")
        threading.Thread(target=orchestrator.process, args=(file_id, body), daemon=True).start()
        created.append(file_id)
    return created

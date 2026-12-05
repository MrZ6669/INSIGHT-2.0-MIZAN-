"""Redaction: replace identifiers and known names with stable per-file tokens ([IBAN_1], [CLIENT_1]...).

The token <-> value map is stored in the vault schema, which only gateway_user can read.
"""
from __future__ import annotations

import hashlib
import re
import uuid
from datetime import UTC, datetime

from sqlalchemy import text

from gateway.db import engine, vault
from shared.patterns import find_identifiers


def _now() -> datetime:
    return datetime.now(UTC).replace(tzinfo=None)


def _token_for(conn, scope: str, kind: str, value: str, fixed_token: str | None = None) -> str:  # noqa: ANN001
    """Return the existing token for this value in this scope, or create the next one."""
    digest = hashlib.sha256(value.encode("utf-8")).hexdigest()
    existing = conn.execute(text(f"SELECT token FROM {vault()}.token_map WHERE scope=:s AND value_sha256=:h"),
                            {"s": scope, "h": digest}).scalar()
    if existing:
        return existing
    if fixed_token:
        token = fixed_token
    else:
        n = conn.execute(text(f"SELECT COUNT(*) FROM {vault()}.token_map WHERE scope=:s AND kind=:k"),
                         {"s": scope, "k": kind}).scalar()
        token = f"[{kind}_{n + 1}]"
    conn.execute(text(f"INSERT INTO {vault()}.token_map (scope, token, kind, value, value_sha256, created_at)"
                      " VALUES (:s, :t, :k, :v, :h, :c)"),
                 {"s": scope, "t": token, "k": kind, "v": value, "h": digest, "c": _now()})
    return token


def redact(scope: str, raw: str, known_names: list[dict]) -> dict:
    """Store the raw text in the vault and return the masked text plus counts (no values)."""
    counts: dict[str, int] = {}
    raw_ref = str(uuid.uuid4())
    with engine().begin() as conn:
        conn.execute(text(f"INSERT INTO {vault()}.raw_texts (ref, scope, body, created_at) VALUES (:r,:s,:b,:c)"),
                     {"r": raw_ref, "s": scope, "b": raw, "c": _now()})
        masked = raw
        # 1) known names (client/supplier dictionary), longest first, case-insensitive.
        for name in sorted(known_names, key=lambda n: -len(n["value"])):
            rx = re.compile(re.escape(name["value"]), re.IGNORECASE)
            if rx.search(masked):
                tok = _token_for(conn, scope, name.get("kind", "CLIENT"), name["value"], name.get("token"))
                masked, n = rx.subn(tok, masked)
                counts[name.get("kind", "CLIENT")] = counts.get(name.get("kind", "CLIENT"), 0) + n
        # 2) identifier patterns, replaced from the end so offsets stay valid.
        for kind, start, end in reversed(find_identifiers(masked)):
            tok = _token_for(conn, scope, kind, masked[start:end])
            masked = masked[:start] + tok + masked[end:]
            counts[kind] = counts.get(kind, 0) + 1
    return {"raw_ref": raw_ref, "masked": masked, "counts": counts}

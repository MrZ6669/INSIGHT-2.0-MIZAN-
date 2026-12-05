"""Recompute the audit hash chain and report `intact (n)` or `broken at seq k`."""
from __future__ import annotations

import re
from collections.abc import Iterable

from sqlalchemy import text

from app import db
from app.audit.log import GENESIS, compute_hash, entry_for_hash, table

_SAFE_TABLE = re.compile(r"^`?[A-Za-z0-9_]+`?\.`?[A-Za-z0-9_]+`?$")


def verify(table_name: str | None = None) -> dict:
    """Walk the chain in seq order. `table_name` lets the tamper demo check a copy."""
    name = table_name or table()
    if not _SAFE_TABLE.match(name):
        raise ValueError("invalid table name")
    with db.engine().connect() as conn:
        rows = conn.execute(text(f"SELECT * FROM {name} ORDER BY seq")).mappings()
        return verify_rows(dict(r) for r in rows)


def verify_rows(rows: Iterable[dict]) -> dict:
    """Pure chain check over rows already sorted by seq (also used by tests)."""
    prev = GENESIS
    count = 0
    for row in rows:
        if row["prev_hash"] != prev or compute_hash(prev, entry_for_hash(row)) != row["hash"]:
            return {"status": "broken", "seq": row["seq"], "count": count,
                    "message": f"broken at seq {row['seq']}"}
        prev = row["hash"]
        count += 1
    return {"status": "intact", "count": count, "message": f"intact ({count})"}

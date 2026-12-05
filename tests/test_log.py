"""Audit log: the chain verifies, and any change to a stored row is detected."""
from datetime import datetime, timedelta

from app import audit
from app.audit.log import GENESIS, compute_hash, entry_for_hash
from app.audit.verify import verify_rows
from tests.conftest import requires_db


def _chain(n: int) -> list[dict]:
    """Build a valid chain of n rows in memory, exactly as write() would."""
    rows, prev = [], GENESIS
    for i in range(n):
        row = {"seq": i + 1, "ts": datetime(2026, 12, 5, 20, 0) + timedelta(seconds=i), "actor": "agent",
               "actor_id": None, "file_id": "f-1", "step": "s", "action": f"a{i}", "input_ref": None,
               "input_summary": "مرحبا", "result": "ok", "reason": None, "model": None, "data_class": None,
               "target": None, "duration_ms": i}
        row["prev_hash"] = prev
        row["hash"] = prev = compute_hash(prev, entry_for_hash(row))
        rows.append(row)
    return rows


def test_valid_chain_is_intact():
    assert verify_rows(_chain(5)) == {"status": "intact", "count": 5, "message": "intact (5)"}


def test_edited_row_is_detected():
    rows = _chain(5)
    rows[2]["reason"] = "edited by root"
    assert verify_rows(rows)["message"] == "broken at seq 3"


def test_deleted_row_is_detected():
    rows = _chain(5)
    del rows[1]
    assert verify_rows(rows)["message"] == "broken at seq 3"


def test_rehashed_row_breaks_the_next_link():
    rows = _chain(4)
    rows[1]["reason"] = "edited"
    rows[1]["hash"] = compute_hash(rows[1]["prev_hash"], entry_for_hash(rows[1]))
    assert verify_rows(rows)["message"] == "broken at seq 3"


@requires_db
def test_real_chain_intact_after_writes():
    for i in range(3):
        audit.write("test.write", actor="system", input_summary=f"n={i} اختبار")
    result = audit.verify()
    assert result["status"] == "intact" and result["count"] >= 3


@requires_db
def test_recent_filters():
    from app.audit.log import recent
    audit.write("filter.test_one", actor="copilot", step="t", result="blocked")
    audit.write("filter.test_two", actor="agent", step="t", result="ok")
    got = recent(limit=20, action="filter.", actor="copilot")
    assert got and all(e["actor"] == "copilot" and e["action"].startswith("filter.") for e in got)
    assert all(e["result"] == "blocked" for e in recent(limit=20, action="filter.", result="blocked"))

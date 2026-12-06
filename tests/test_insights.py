"""Deadline radar and cash-flow forecast on the seeded-style data."""
from datetime import date

from app import insights


def test_risk_levels():
    assert insights._risk(False, -2, 100) == "critical"
    assert insights._risk(False, 4, 70) == "critical"
    assert insights._risk(False, 10, 60) == "high"
    assert insights._risk(False, 22, 57) == "medium"
    assert insights._risk(False, 22, 100) == "low"
    assert insights._risk(True, -5, 10) == "done"


def test_months_helpers():
    assert insights._add_months("2026-11", 3) == "2027-02"
    assert insights._months_back(date(2026, 2, 10), 3) == ["2025-12", "2026-01", "2026-02"]


def test_cashflow_forecast_starts_with_the_current_month(monkeypatch):
    class Conn:
        def __enter__(self): return self
        def __exit__(self, *a): return False
        def execute(self, *a, **k):
            class R:
                def all(self): return [("2026-11", "sales", 10_000_000), ("2026-10", "sales", 8_000_000),
                                       ("2026-11", "purchase", 4_000_000)]
            return R()
    class Eng:
        def connect(self): return Conn()
    monkeypatch.setattr(insights.db, "engine", lambda: Eng())
    inv = [{"clientId": "c", "remainingBalance": 1000, "status": "sent", "dueDate": "2026-11-20"}]
    cf = insights.cashflow("c", inv, today=date(2026, 12, 6))
    assert [h["month"] for h in cf["history"]][-1] == "2026-11"
    assert cf["forecast"][0]["month"] == "2026-12"
    assert cf["overdueReceivables"] == 1000

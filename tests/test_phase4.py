"""Planner allow-list, journal export (balanced, approval required) and .eml parsing."""
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.agent.tools import MANDATORY, validate_plan
from app.intake.email_in import parse
from tests.conftest import requires_db

EMAILS = Path(__file__).resolve().parents[1] / "data" / "samples" / "generated" / "emails"
H = {"X-Requested-With": "insight-ui"}


def test_planner_cannot_add_tools_or_drop_safety_steps():
    plan, dropped, added = validate_plan(["draft_client_reply", "approve_and_send", "propose_for_approval"])
    assert "approve_and_send" in dropped and "approve_and_send" not in plan
    assert set(MANDATORY) <= set(plan) and "red_flags" in added
    assert plan.index("red_flags") < plan.index("draft_client_reply") < plan.index("propose_for_approval")


def test_optional_summary_can_be_skipped():
    plan, _, _ = validate_plan(MANDATORY)
    assert "summarize_for_accountant" not in plan


@pytest.mark.skipif(not EMAILS.exists(), reason="run the generator first")
def test_eml_parsing_hashes_sender_and_keeps_attachments():
    mail = parse((EMAILS / "01_atlas_tva_fr.eml").read_bytes())
    assert len(mail["sender_sha256"]) == 64 and "@" not in mail["sender_sha256"]
    assert [n for n, _ in mail["attachments"]] == ["ATL-XML-01.xml", "ATL-PDF-01.pdf"]
    assert "TVA" in mail["body"]


@requires_db
def test_export_is_balanced_and_needs_approval(monkeypatch, settings_patch, tmp_path):
    from app.agent import orchestrator
    from app.export import journal
    from tests.helpers import FakeGateway, clean_invoice, install_llms
    settings_patch(llm_cache_dir=tmp_path)
    gw = FakeGateway().install(monkeypatch)
    monkeypatch.setattr("app.gateway_client.resolve_tokens", lambda scopes, toks: {})
    gw.by_name.update({"v.xml": clean_invoice("sales", "S-9", "[CLIENT_2]"), "a.pdf": clean_invoice("purchase", "P-9")})
    install_llms(monkeypatch, classification={"type": "vat_monthly", "language": "fr", "urgency": "normal", "needs": []})
    fid = orchestrator.intake("TVA", client_id="c-atlas-textile", channel="form", sender_ref=None, actor_id="comptable",
                              attachments=[("v.xml", b"<x/>"), ("a.pdf", b"%PDF")])
    orchestrator.process(fid, "TVA")
    rows = journal.entries(fid)
    assert sum(r["debit_tnd"] for r in rows) == sum(r["credit_tnd"] for r in rows) > 0
    with TestClient(__import__("app.main", fromlist=["app"]).app) as client:
        client.post("/api/auth/login", json={"username": "comptable", "password": "test-password"}, headers=H)
        item = client.post(f"/api/files/{fid}/export", json={"format": "csv"}, headers=H).json()["outbox_id"]
        assert client.get(f"/api/outbox/{item}/download").status_code == 403
        assert client.post(f"/api/outbox/{item}/approve", json={}, headers=H).json()["status"] == "sent"
        r = client.get(f"/api/outbox/{item}/download")
        assert r.status_code == 200 and b"compte" in r.content
    assert orchestrator.file_state(fid) == "WAITING_VALIDATION"  # an export never moves the file

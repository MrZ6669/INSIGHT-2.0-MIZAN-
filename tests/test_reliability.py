"""Reliability: unreadable file, blurry scan, missing profile, LLM timeout -> flagged, never a crash."""
import httpx
import pytest

from app.agent import orchestrator
from app.llm import ollama_client
from app.rules.einvoice import status
from gateway.extract import extract
from tests.conftest import requires_db
from tests.helpers import FakeGateway, clean_invoice, install_llms


def test_unreadable_bytes_do_not_crash_extraction():
    assert extract(b"\x00garbage" * 100, "x.pdf")["status"] == "unreadable"
    assert extract(b"<TEIF><broken", "x.xml")["status"] == "unreadable"
    assert extract(b"\xff\xd8\xff\x00not-really-a-jpeg", "x.jpg")["status"] == "unreadable"


def test_xxe_entity_is_not_resolved():
    xxe = b'<?xml version="1.0"?><!DOCTYPE t [<!ENTITY x SYSTEM "file:///etc/passwd">]><TEIF>&x;</TEIF>'
    res = extract(xxe, "x.xml")
    assert "root:" not in (res.get("text") or "")


def test_missing_profile_is_unsure():
    assert status({})["status"] == "unsure"


def test_ollama_timeout_becomes_local_model_unavailable(monkeypatch):
    def boom(*a, **kw):
        raise httpx.ReadTimeout("slow")
    monkeypatch.setattr(httpx, "post", boom)
    with pytest.raises(ollama_client.LocalModelUnavailable):
        ollama_client.chat("s", "u", {})


@requires_db
def test_blurry_photo_leads_to_reminder_not_crash(monkeypatch, settings_patch, tmp_path):
    settings_patch(llm_cache_dir=tmp_path)
    gw = FakeGateway().install(monkeypatch)
    gw.by_name["flou.jpg"] = {"source_format": "photo", "kind": "other", "status": "unreadable",
                              "ocr_confidence": 0.31, "reason": "OCR confidence 0.31 below 0.8",
                              "invoice": None, "text_masked": ""}
    install_llms(monkeypatch, classification={"type": "invoice_to_record", "language": "darija",
                                              "urgency": "normal", "needs": []})
    fid = orchestrator.intake("3aslema, ba3athtelkom factura", client_id="c-pixel-print", channel="photo",
                              sender_ref=None, actor_id="comptable", attachments=[("flou.jpg", b"\xff\xd8\xff")])
    orchestrator.process(fid, "3aslema, ba3athtelkom factura")
    assert orchestrator.file_state(fid) == "WAITING_VALIDATION"
    from app.outbox import gate
    from sqlalchemy import text

    from app import db
    with db.engine().connect() as conn:
        item = conn.execute(text("SELECT id, kind FROM outbox WHERE file_id=:f"), {"f": fid}).first()
    assert item[1] == "reminder"
    gate.approve(item[0], "comptable")
    assert orchestrator.file_state(fid) == "WAITING_DOCS"
    # the client sends a clean photo: the loop re-checks and drafts the final reply
    gw.by_name["propre.jpg"] = clean_invoice("purchase", "BM-3342")
    orchestrator.add_document(fid, "propre.jpg", b"\xff\xd8\xffclean", actor_id="comptable")
    orchestrator.check_and_continue(fid)
    assert orchestrator.file_state(fid) == "WAITING_VALIDATION"
    with db.engine().connect() as conn:
        kinds = [r[0] for r in conn.execute(text("SELECT kind FROM outbox WHERE file_id=:f ORDER BY created_at"),
                                            {"f": fid})]
    assert kinds == ["reminder", "client_message"]


@requires_db
def test_internal_error_goes_to_needs_human(monkeypatch, settings_patch, tmp_path):
    settings_patch(llm_cache_dir=tmp_path)
    FakeGateway().install(monkeypatch)
    install_llms(monkeypatch, classification={"type": "other", "language": "fr", "urgency": "normal", "needs": []})
    monkeypatch.setattr(orchestrator, "check_and_continue", lambda fid: 1 / 0)
    fid = orchestrator.intake("Bonjour", client_id=None, channel="form", sender_ref=None, actor_id="comptable")
    orchestrator.process(fid, "Bonjour")
    assert orchestrator.file_state(fid) == "NEEDS_HUMAN"

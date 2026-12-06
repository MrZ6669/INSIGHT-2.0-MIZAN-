"""Images the OCR cannot read get a second, LOCAL reader; the result is parsed and tokenized by the gateway."""
import json

import pytest

from app import gateway_client
from app.agent import orchestrator
from app.llm import cloud_client, ollama_client, router
from gateway import extract as gw_extract

UNREADABLE = {"source_format": "photo", "kind": "other", "status": "unreadable", "ocr_confidence": 0.24,
              "reason": "OCR confidence 0.24 below 0.8", "invoice": None, "text_masked": ""}


def test_transcript_is_parsed_like_ocr_text():
    r = gw_extract.from_transcript("FACTURE N° F-9\nDate 30/11/2026\nTotal HT 300,000\nTVA 19% 57,000\n"
                                   "Timbre fiscal 1,000\nTotal TTC 358,000")
    assert r["source_format"] == "photo" and r["kind"] == "invoice"
    assert r["status"] == "present" and r["fields"]["ttc_m"] == 358000 and "vision" in r["reason"]
    assert gw_extract.from_transcript("")["status"] == "unreadable"


def test_vision_is_local_only_and_its_text_goes_to_the_gateway(monkeypatch, settings_patch, tmp_path):
    settings_patch(llm_cache_dir=tmp_path)
    seen = {}
    monkeypatch.setattr(cloud_client, "generate", lambda *a, **kw: pytest.fail("an image never goes to the cloud"))
    monkeypatch.setattr(gateway_client, "raw", lambda ref: (b"\x89PNG fake", "image/png"))

    def chat(system, user, schema, images_b64=None, **kw):
        seen["images"] = images_b64
        return json.dumps({"readable": True, "text": "Total TTC 360,000"}), {}
    monkeypatch.setattr(ollama_client, "chat", chat)

    def extract_text(ref, text, names):
        seen["text"] = text
        return {**UNREADABLE, "status": "present", "kind": "invoice", "ocr_confidence": None, "reason": "vision",
                "invoice": {"ht_m": 300000, "vat_m": 60000, "timbre_m": 0, "ttc_m": 360000}}
    monkeypatch.setattr(gateway_client, "extract_text", extract_text)
    monkeypatch.setattr(orchestrator.audit, "write", lambda *a, **kw: None)
    monkeypatch.setattr(router, "_log", lambda *a, **kw: None)
    out = orchestrator._read_with_vision("f1", "ref1", None, {**UNREADABLE, "text_masked": "Total TTC 360,000"})
    assert out["status"] == "present" and seen["images"] and seen["text"] == "Total TTC 360,000"
    assert router.TASKS["transcribe_image"].data_class == router.SENSITIVE


def test_vision_down_keeps_the_document_unreadable(monkeypatch):
    monkeypatch.setattr(gateway_client, "raw", lambda ref: (b"x", "image/png"))

    def down(*a, **kw):
        raise ollama_client.LocalModelUnavailable("timeout")
    monkeypatch.setattr(ollama_client, "chat", down)
    monkeypatch.setattr(orchestrator.audit, "write", lambda *a, **kw: None)
    monkeypatch.setattr(router, "_log", lambda *a, **kw: None)
    assert orchestrator._read_with_vision("f1", "ref1", None, UNREADABLE) == UNREADABLE


def test_parser_reads_common_invoice_layouts():
    from gateway.parse import parse_amount_m, parse_text
    assert parse_amount_m("1.234,56") == 1234560 and parse_amount_m("2 900,000") == 2900000
    assert parse_amount_m("360,00") == 360000 and parse_amount_m("1234.560") == 1234560
    f = parse_text("FACTURE N°2016-0001\nRéalisée le 30/01/2017\nTOTAL HT\n300,00 € ht\nTVA 20%\n60,00 €\n"
                   "Net à payer\n360,00 €")
    assert (f["number"], f["date"], f["ht_m"], f["vat_m"], f["ttc_m"]) == ("2016-0001", "2017-01-30", 300000, 60000,
                                                                         360000)
    assert parse_text("TVA 20,00%")["vat_m"] is None  # a rate is never read as an amount


def test_a_vision_read_is_shown_as_to_check():
    from datetime import datetime

    from app import workspace
    d = {"id": "d", "filename": "x.png", "created_at": datetime(2026, 12, 6), "client_name": "", "client_id": None,
         "file_id": "f", "status": "present", "ht_m": 300000, "vat_m": 60000, "ttc_m": 360000, "timbre_m": 0,
         "status_reason": "transcribed by the local vision model: check against the image"}
    a = workspace._analyzed(d, {})["analysis"]
    # No fixed score any more: without checks run, the confidence is unknown (None), never an invented 70.
    assert a["confidenceScore"] is None and a["validity"] == "warning"
    assert "modèle local de vision" in a["explanation"]
    assert any("vérifier les montants" in m for m in a["missingInformation"])
    assert workspace._reason_fr("OCR confidence 0.24 below 0.8").startswith("Lecture OCR incertaine")


def test_a_vision_reading_needs_a_second_check():
    inv = {"ht_m": 300000, "vat_m": 60000, "timbre_m": 0, "ttc_m": 360000}
    vision = {"status": "present", "invoice": inv}
    blurred = {"ocr_confidence": 0.34, "text_masked": "~~ ## ~~"}
    assert orchestrator.vision_confirmed(blurred, vision)[0] is False            # too blurred, nothing confirms
    assert orchestrator.vision_confirmed({**blurred, "text_masked": "TOTAL TTC 360,00"}, vision)[0] is True
    partly = {"ocr_confidence": 0.59, "text_masked": "TOTAL 340.00"}
    assert orchestrator.vision_confirmed(partly, vision)[0] is True               # legible enough + totals add up
    bad = {"status": "present", "invoice": {**inv, "ttc_m": 400000}}
    assert orchestrator.vision_confirmed(partly, bad)[0] is False                # totals do not add up

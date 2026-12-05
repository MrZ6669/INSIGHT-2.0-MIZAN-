"""E-invoicing radar: rules R1-R4, unsure on nulls, countdown to 1 Jan 2028."""
from datetime import date

from app.rules.einvoice import readiness, status

BASE = {"sector": "services", "regime": "reel", "vat_registered": True, "public_entity_supplier": False}


def test_r1_services_vat_registered_required():
    assert status(BASE) == {"status": "required", "rule": "R1", "note": None}


def test_r2_public_entity_supplier_required():
    assert status({**BASE, "sector": "goods", "public_entity_supplier": True})["rule"] == "R2"


def test_r3_forfait_not_public_not_required():
    p = {"sector": "goods", "regime": "forfait", "vat_registered": False, "public_entity_supplier": False}
    assert status(p)["status"] == "not_required"


def test_r4_any_null_is_unsure():
    for field in ("sector", "regime", "vat_registered", "public_entity_supplier"):
        assert status({**BASE, field: None})["status"] == "unsure", field


def test_no_rule_applies_is_unsure_not_guessed():
    p = {"sector": "goods", "regime": "reel", "vat_registered": True, "public_entity_supplier": False}
    assert status(p)["status"] == "unsure"


def test_readiness_card_countdown_and_items():
    card = readiness({**BASE, "certificate_ok": False, "el_fatoora_subscribed": None, "teif_software": True},
                     today=date(2026, 12, 5), paper_sales_invoices=2)
    assert card["days_until_sanctions"] == 392
    assert [i["state"] for i in card["items"]] == ["missing", "unknown", "ok"]
    assert card["ready"] is False
    assert card["reported_exposure_tnd"] == [200, 1000]

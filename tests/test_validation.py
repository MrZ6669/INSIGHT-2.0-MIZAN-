"""Validation rules, and the generated dataset checked against data/expected/expected.json."""
import json
import shutil
from datetime import date
from pathlib import Path

import pytest

from app.rules.validation import failed_rules, validate

ROOT = Path(__file__).resolve().parents[1]
SAMPLES = ROOT / "data" / "samples" / "generated" / "invoices"
EXPECTED = json.loads((ROOT / "data" / "expected" / "expected.json").read_text(encoding="utf-8"))
NOV = date(2026, 12, 5)


def inv(**kw):
    base = {"number": "F-1", "date": "2026-11-10", "ht_m": 100_000, "vat_m": 19_000, "timbre_m": 1000,
            "ttc_m": 120_000, "lines": [{"label": "x", "qty": 1, "unit_ht_m": 100_000, "vat_rate": 19}],
            "seller_tax_id_present": True, "seller_tax_id_format_ok": True}
    return {**base, **kw}


def test_clean_invoice_passes():
    assert failed_rules(validate(inv(), request_type="vat_monthly", received=NOV)) == []


def test_total_mismatch():
    assert "TOTAL_MISMATCH" in failed_rules(validate(inv(ttc_m=170_000), received=NOV))


def test_one_millime_tolerance():
    assert "TOTAL_MISMATCH" not in failed_rules(validate(inv(ttc_m=120_001), received=NOV))


def test_unusual_vat_rate():
    lines = [{"label": "x", "qty": 1, "unit_ht_m": 100_000, "vat_rate": 18}]
    assert "VAT_RATE_UNUSUAL" in failed_rules(validate(inv(lines=lines, vat_m=18_000, ttc_m=119_000), received=NOV))


def test_missing_tax_id():
    assert "TAX_ID_MISSING" in failed_rules(validate(inv(seller_tax_id_present=False), received=NOV))


def test_future_and_out_of_period_dates():
    assert "DATE_FUTURE" in failed_rules(validate(inv(date="2027-01-02"), received=NOV))
    assert "DATE_OUT_OF_PERIOD" in failed_rules(validate(inv(date="2026-09-02"), request_type="vat_monthly",
                                                         received=NOV))


def test_unread_fields_are_to_check_not_guessed():
    checks = validate(inv(ttc_m=None), received=NOV)
    assert "FIELDS_PRESENT" in failed_rules(checks)
    assert all(c["rule"] != "TOTAL_MISMATCH" for c in checks)


def test_low_ocr_confidence_flagged():
    assert "LOW_CONFIDENCE" in failed_rules(validate(inv(), ocr_confidence=0.5, received=NOV))


# --- dataset vs expected.json (text PDFs and XML on the host; photos need Tesseract) ---
def _cases():
    for name, exp in sorted(EXPECTED.items()):
        if name.endswith(".jpg") and not shutil.which("tesseract"):
            continue
        yield pytest.param(name, exp, id=name)


@pytest.mark.skipif(not SAMPLES.exists(), reason="run data/generator/generate.py first")
@pytest.mark.parametrize("name,exp", list(_cases()))
def test_dataset_matches_expected(name, exp):
    from gateway.extract import extract
    from shared.patterns import PATTERNS
    res = extract((SAMPLES / name).read_bytes(), name)
    assert res["status"] == exp["status"], res["reason"]
    if res["status"] != "present":
        return
    f = res["fields"]
    mf = dict(PATTERNS)["MF"]
    masked_like = {**f, "seller_tax_id_present": bool(f.get("seller_tax_id")),
                   "seller_tax_id_format_ok": bool(f.get("seller_tax_id") and mf.fullmatch(f["seller_tax_id"]))}
    for key in ("number", "date", "ht_m", "vat_m", "timbre_m", "ttc_m"):
        assert f[key] == exp[key], key
    got = set(failed_rules(validate(masked_like, ocr_confidence=res["ocr_confidence"], request_type="vat_monthly",
                                    received=NOV)))
    assert got == set(exp["checks_failed"])

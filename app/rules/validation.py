"""Invoice validation with deterministic rules (MASTER_PROMPT 9.2). All amounts are integer millimes.

Input is the MASKED invoice from the gateway (tokens only). Each check is {rule, ok, detail}.
A field that could not be read is reported as `to_check`, never guessed.
"""
from __future__ import annotations

from datetime import date, timedelta

from app import rules

CFG = rules.load("config.json")


def _check(rule: str, ok: bool, detail: str = "") -> dict:
    return {"rule": rule, "ok": ok, "detail": detail}


def expected_period(request_type: str | None, received: date) -> tuple[date, date] | None:
    """Monthly VAT: the month before the request. Otherwise no strict period."""
    if request_type != "vat_monthly":
        return None
    first_this = received.replace(day=1)
    last_prev = first_this - timedelta(days=1)
    return last_prev.replace(day=1), last_prev


def validate(inv: dict, *, ocr_confidence: float | None = None, request_type: str | None = None,
             received: date | None = None) -> list[dict]:
    """Return the list of checks for one invoice."""
    received = received or date.today()
    checks: list[dict] = []
    tol = CFG["amount_tolerance_m"]
    lines = inv.get("lines") or []
    ht, vat, timbre, ttc = inv.get("ht_m"), inv.get("vat_m"), inv.get("timbre_m") or 0, inv.get("ttc_m")

    missing = [k for k in ("number", "date", "ht_m", "vat_m", "ttc_m") if inv.get(k) in (None, "")]
    checks.append(_check("FIELDS_PRESENT", not missing, f"à vérifier : {', '.join(missing)}" if missing else ""))

    if None not in (ht, vat, ttc):
        diff = ht + vat + timbre - ttc
        checks.append(_check("TOTAL_MISMATCH", abs(diff) <= tol,
                             f"HT + TVA + timbre - TTC = {diff} millimes" if abs(diff) > tol else ""))
    if lines and ht is not None:
        line_tol = tol * max(1, len(lines))
        lines_ht = sum(ln["qty"] * (ln["unit_ht_m"] or 0) for ln in lines)
        checks.append(_check("LINES_SUM", abs(lines_ht - ht) <= line_tol,
                             f"somme des lignes {lines_ht} ≠ HT {ht}" if abs(lines_ht - ht) > line_tol else ""))
        if vat is not None:
            lines_vat = sum(round(ln["qty"] * (ln["unit_ht_m"] or 0) * ln["vat_rate"] / 100) for ln in lines)
            checks.append(_check("VAT_SUM", abs(lines_vat - vat) <= line_tol,
                                 f"TVA calculée {lines_vat} ≠ TVA {vat}" if abs(lines_vat - vat) > line_tol else ""))
        bad = sorted({ln["vat_rate"] for ln in lines} - set(CFG["vat_rates_percent"]))
        checks.append(_check("VAT_RATE_UNUSUAL", not bad, f"taux {bad}" if bad else ""))

    if not inv.get("seller_tax_id_present"):
        checks.append(_check("TAX_ID_MISSING", False, "matricule fiscal du fournisseur absent"))
    else:
        checks.append(_check("TAX_ID_MISSING", True))
        checks.append(_check("TAX_ID_MALFORMED", bool(inv.get("seller_tax_id_format_ok")),
                             "" if inv.get("seller_tax_id_format_ok") else "format du matricule fiscal inattendu"))

    if inv.get("date"):
        try:
            d = date.fromisoformat(str(inv["date"]))
            checks.append(_check("DATE_FUTURE", d <= received, "date dans le futur" if d > received else ""))
            too_old = (received - d).days > CFG["max_invoice_age_days"]
            checks.append(_check("DATE_TOO_OLD", not too_old, "facture trop ancienne" if too_old else ""))
            period = expected_period(request_type, received)
            if period:
                inside = period[0] <= d <= period[1]
                checks.append(_check("DATE_OUT_OF_PERIOD", inside,
                                     "" if inside else f"hors période {period[0]:%m/%Y}"))
        except ValueError:
            checks.append(_check("DATE_INVALID", False, "date illisible"))

    if inv.get("schema_ok") is False:
        checks.append(_check("XML_SCHEMA", False, "; ".join(inv.get("schema_errors") or [])[:200]))
    if ocr_confidence is not None:
        ok = ocr_confidence >= CFG["ocr_confidence_min"]
        checks.append(_check("LOW_CONFIDENCE", ok, "" if ok else f"lecture incertaine ({ocr_confidence:.2f})"))
    return checks


def failed_rules(checks: list[dict]) -> list[str]:
    return [c["rule"] for c in checks if not c["ok"]]

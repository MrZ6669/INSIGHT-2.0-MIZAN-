"""TEIF-inspired XML invoices: safe parsing (no entities, no network), XSD check, field extraction."""
from __future__ import annotations

from pathlib import Path

from lxml import etree

from gateway.parse import parse_amount_m

_SCHEMA = etree.XMLSchema(etree.parse(str(Path(__file__).with_name("teif.xsd"))))


def _parser() -> etree.XMLParser:
    # XXE defence: never resolve entities, never load a DTD, never touch the network.
    return etree.XMLParser(resolve_entities=False, no_network=True, load_dtd=False, huge_tree=False)


def parse(data: bytes) -> dict:
    """Return raw invoice fields, plus `schema_ok` and `schema_errors` (first 3)."""
    root = etree.fromstring(data, parser=_parser())
    schema_ok = _SCHEMA.validate(root)
    t = lambda path: (root.findtext(path) or "").strip() or None  # noqa: E731
    lines = [{"label": (ln.findtext("Label") or "").strip(),
              "qty": int(float(ln.findtext("Qty") or 0)),
              "unit_ht_m": parse_amount_m(ln.findtext("UnitPriceHT")),
              "vat_rate": int(float(ln.findtext("VATRate") or 0))}
             for ln in root.iterfind("Lines/Line")]
    return {
        "seller_name": t("Seller/Name"), "seller_tax_id": t("Seller/TaxId"), "iban": t("Seller/IBAN"),
        "buyer_name": t("Buyer/Name"), "buyer_tax_id": t("Buyer/TaxId"),
        "number": t("Header/Number"), "date": t("Header/Date"), "lines": lines,
        "ht_m": parse_amount_m(t("Totals/TotalHT")), "vat_m": parse_amount_m(t("Totals/TotalVAT")),
        "timbre_m": parse_amount_m(t("Totals/Stamp")) or 0, "ttc_m": parse_amount_m(t("Totals/TotalTTC")),
        "schema_ok": bool(schema_ok), "schema_errors": [str(e.message) for e in list(_SCHEMA.error_log)[:3]],
        "text": etree.tostring(root, encoding="unicode", method="text"),
    }

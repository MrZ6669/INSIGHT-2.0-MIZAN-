"""Turn invoice TEXT (from a text PDF or OCR) into raw fields with simple, explainable regexes."""
from __future__ import annotations

import re
from datetime import date
from decimal import Decimal, InvalidOperation

# 1 234,567 · 1.234,56 · 1234.560 · 360,00 (2 or 3 decimals; thousands by space, nbsp or dot).
AMOUNT = r"(\d{1,3}(?:[ \u00a0\u202f.]\d{3})+[.,]\d{2,3}|\d+[.,]\d{2,3})(?!\s*%)"
# Between a label and its value: optional colon/equals, currency words, at most one line break.
SEP = r"[ \t]*[:=]?[ \t]*(?:\n[ \t]*)?(?:(?:TND|DT|EUR|€)[ \t]*)?"
FIELDS = {
    "seller_name": r"Fournisseur\s*:\s*(.+)",
    "seller_tax_id": r"MF\s+fournisseur\s*:\s*(.+)",
    "iban": r"IBAN\s*:\s*(TN[\d ]{22,30})",
    "buyer_name": r"Client\s*:\s*(.+)",
    "buyer_tax_id": r"MF\s+client\s*:\s*(.+)",
    "number": r"Facture\s+N[°ºo.]*\s*:?\s*([A-Z0-9][\w\-/]*)",
    "date": r"(?:Date(?:\s+de\s+facture)?|R[ée]alis[ée]e\s+le|[ÉE]mise\s+le)\s*:?\s*(\d{1,2}/\d{1,2}/\d{4})",
    "ht_m": r"Total\s+HT" + SEP + AMOUNT,
    "vat_m": r"^[ \t]*(?:Total\s+|Montant\s+)?TVA(?:[ \t]*\(?\d{1,2}(?:[.,]\d+)?[ \t]*%\)?)?" + SEP + AMOUNT,
    "timbre_m": r"Timbre(?:\s+fiscal)?" + SEP + AMOUNT,
    "ttc_m": r"(?:Total\s+TTC|Montant\s+TTC|Net\s+[àa]\s+payer)" + SEP + AMOUNT,
}
# "label | qty | unit | rate%"; OCR may read the bar as l, I or !.
LINE = re.compile(r"^(?P<label>[^|\n]+?)\s*[|lI!]\s*(?P<qty>\d+)\s*[|lI!]\s*" + AMOUNT.replace("(", "(?P<unit>", 1)
                  + r"\s*[|lI!]\s*(?P<rate>\d{1,2})\s*%", re.MULTILINE)


def parse_amount_m(s: str | None) -> int | None:
    """'2 900,000' or '2900.000' -> 2900000 millimes. None if not a number."""
    if not s:
        return None
    s = re.sub(r"[\s\u00a0\u202f]", "", s)
    if "," in s and "." in s:  # 1.234,56 -> the dot separates thousands
        s = s.replace(".", "")
    elif s.count(".") > 1:  # 1.234.567 -> keep only the last dot
        s = s.replace(".", "", s.count(".") - 1)
    s = s.replace(",", ".")
    try:
        return int((Decimal(s) * 1000).to_integral_value())
    except InvalidOperation:
        return None


def parse_text(text: str) -> dict:
    """Extract raw invoice fields; missing ones are None (never guessed)."""
    out: dict = {}
    for key, rx in FIELDS.items():
        m = re.search(rx, text, re.IGNORECASE | re.MULTILINE)
        val = m.group(1).strip() if m else None
        out[key] = parse_amount_m(val) if key.endswith("_m") else val
    if out["date"]:
        d, mth, y = (int(x) for x in out["date"].split("/"))
        try:
            out["date"] = date(y, mth, d).isoformat()
        except ValueError:
            out["date"] = None
    out["lines"] = [{"label": m["label"].strip(), "qty": int(m["qty"]), "unit_ht_m": parse_amount_m(m["unit"]),
                     "vat_rate": int(m["rate"])} for m in LINE.finditer(text)
                    if not m["label"].strip().lower().startswith("désignation")]
    out["timbre_m"] = out["timbre_m"] or 0
    return out


def detect_kind(text: str) -> str:
    """Rough document kind from its text."""
    low = text.lower()
    if "facture" in low or "<teif" in low or "invoice" in low:
        return "invoice"
    if "relevé" in low or "releve de compte" in low:
        return "bank_statement"
    if "bulletin de paie" in low:
        return "payslip"
    if "contrat" in low:
        return "contract"
    return "other"

"""The AI analysis screen shows only what was read in the document: no default, no fixed score."""
import json
from datetime import datetime

from app import workspace


def _doc(**kw):
    base = {"id": "d1", "file_id": "f1", "filename": "FA-1.pdf", "client_name": "X", "client_id": "c-x",
            "created_at": datetime(2026, 12, 1), "status": "present", "status_reason": None, "source_format": "pdf_text",
            "ocr_confidence": None, "inv_confidence": 1.0, "currency_tnd": 0, "inv_id": "i1", "direction": "purchase",
            "supplier_token": None, "supplier_tax_id_token": None, "number": None, "inv_date": None, "ht_m": None,
            "vat_m": None, "timbre_m": None, "ttc_m": None, "invoice_lines": "[]", "checks": None}
    return {**base, **kw}


def test_fields_missing_from_the_pdf_stay_empty_and_are_listed():
    checks = [{"rule": "FIELDS_PRESENT", "ok": False, "detail": "à vérifier : number, date"},
              {"rule": "TAX_ID_MISSING", "ok": False, "detail": "matricule fiscal du fournisseur absent"}]
    out = workspace._analyzed(_doc(ttc_m=1190000, checks=json.dumps(checks)), {})
    e, a = out["extracted"], out["analysis"]
    assert (e["htAmount"], e["vatAmount"], e["timbreFiscal"], e["vatRate"]) == (None, None, None, None)
    assert e["ttcAmount"] == 1190.0 and e["currency"] == "" and e["supplierName"] == "" and e["taxId"] == ""
    assert "Total HT : absent du document" in a["missingInformation"]
    assert "Fournisseur : absent du document" in a["missingInformation"]
    assert a["confidenceScore"] == 0  # 1.0 reading x 0/2 checks passed: measured, not a fixed 60 or 95
    assert a["validity"] == "warning" and len(a["detectedInconsistencies"]) == 2


def test_a_complete_invoice_scores_from_its_real_checks():
    checks = [{"rule": r, "ok": True, "detail": ""} for r in ("FIELDS_PRESENT", "TOTAL_MISMATCH", "VAT_SUM")]
    checks.append({"rule": "TAX_ID_MALFORMED", "ok": False, "detail": "format du matricule fiscal inattendu"})
    lines = [{"label": "Achat", "qty": 2, "unit_ht_m": 500000, "vat_rate": 19}]
    out = workspace._analyzed(_doc(number="FA-1", inv_date=datetime(2026, 11, 2).date(), ht_m=1000000, vat_m=190000,
                                   timbre_m=1000, ttc_m=1191000, supplier_token="ACME", supplier_tax_id_token="1/A",
                                   currency_tnd=1, invoice_lines=json.dumps(lines), checks=json.dumps(checks)), {})
    e, a = out["extracted"], out["analysis"]
    assert e["vatRate"] == 19 and e["currency"] == "TND"  # the rate printed on the lines, the currency in the text
    assert e["lineItems"] == [{"description": "Achat", "qty": 2, "unitPrice": 500.0, "total": 1000.0}]
    assert a["confidenceScore"] == 75 and a["missingInformation"] == []
    assert [c["ok"] for c in a["checks"]] == [True, True, True, False]


def test_an_unread_document_claims_nothing():
    out = workspace._analyzed(_doc(inv_id=None, status="unreadable", status_reason="PDF without text layer"), {})
    a = out["analysis"]
    assert a["confidenceScore"] is None and a["validity"] == "invalid" and a["checks"] == []
    assert a["missingInformation"] == ["PDF scanné sans texte"]


def test_documents_lists_only_the_current_version():
    t = datetime(2026, 12, 6, 8, 0)
    def d(i, minute, **kw):
        return {"id": i, "file_id": "f1", "client_id": "c", "folder": "achats", "filename": "A.pdf", "sha256": i,
                "status": "present", "created_at": t.replace(minute=minute), **kw}
    docs = [d("old", 1), d("new", 5),                                     # same name re-uploaded
            d("x1", 2, filename="B.pdf", sha256="same"), d("x2", 6, filename="B2.pdf", sha256="same"),  # same content
            d("blur", 3, filename="p.jpg", status="unreadable"), d("clean", 4, filename="q.jpg"),       # retake
            d("other", 7, filename="C.pdf", file_id="f2", status="unreadable")]                         # kept
    assert [x["id"] for x in workspace.current_documents(docs)] == ["new", "x2", "clean", "other"]

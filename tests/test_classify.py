"""Keyword fallback and the Arabizi / Darija language heuristic."""
from app.agent.classify import detect_language_hint, keyword_classify


def test_arabizi_is_darija():
    assert detect_language_hint("3aslema, nheb nab3ath el factures mta3 chhar hedha") == "darija"


def test_arabic_script():
    assert detect_language_hint("أرجو إعداد التصريح بالأداء على القيمة المضافة") == "ar"


def test_french_has_no_hint():
    assert detect_language_hint("Bonjour, voici les factures pour la TVA.") is None


def test_keyword_fallback_type_and_urgency():
    c = keyword_classify("URGENT : déclaration TVA de novembre, pénalité demain")
    assert (c.type, c.urgency, c.language) == ("vat_monthly", "high", "fr")


def test_keyword_fallback_other():
    assert keyword_classify("Bonjour, comment allez-vous ?").type == "other"


def test_einvoicing_question_is_not_an_invoice_to_record():
    from app.agent.classify import keyword_classify
    assert keyword_classify("السلام عليكم، هل نحن ملزمون بالفوترة الإلكترونية؟").type == "other"
    assert keyword_classify("Ci-joint la facture du fournisseur à enregistrer").type == "invoice_to_record"

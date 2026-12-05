"""Request classification (feature 4). Runs on the LOCAL model only (raw request text is SENSITIVE).

Order: local model -> Pydantic validation (router retries once) -> keyword fallback if the output is
still invalid. If the local model is down we fail closed: the keyword guess is kept as a hint and the
caller moves the file to NEEDS_HUMAN. A deterministic Arabizi heuristic corrects the language.
"""
from __future__ import annotations

import re

from app.llm import router
from app.models import Classification

ARABIC = re.compile(r"[؀-ۿ]")
# Arabizi: Latin words that contain the digits 3, 7 or 9 used as Arabic letters (3aslema, 7aja, 9adech).
ARABIZI_WORD = re.compile(r"\b(?=[a-z]*[379][a-z])[a-z0-9]{3,}\b", re.IGNORECASE)
DARIJA_WORDS = {"chnowa", "chneya", "nheb", "n7eb", "barcha", "famma", "fama", "ya3tik", "3aslema",
                "taw", "mta3", "sa7a", "brabi", "kifech", "yezzi", "inti", "bech", "lazem", "chkoun"}
DARIJA_AR = {"نحب", "برشا", "فما", "تو", "متاع", "باش", "يعيشك", "شنوة", "علاش", "كيفاش", "لازم"}

KEYWORDS: list[tuple[str, tuple[str, ...]]] = [
    ("vat_monthly", ("tva", "vat", "déclaration mensuelle", "الأداء على القيمة المضافة", "tva mta3")),
    ("payroll_cnss", ("paie", "cnss", "salaire", "bulletin", "payslip", "أجور", "الضمان الاجتماعي")),
    ("year_end_closing", ("bilan", "clôture", "cloture", "états financiers", "year-end", "الموازنة")),
    ("bank_loan_file", ("crédit", "credit", "prêt", "pret", "banque", "loan", "قرض")),
    ("new_client_onboarding", ("nouveau client", "création", "ouvrir un dossier", "new client")),
    # A question about e-invoicing rules is not an invoice to record.
    ("other", ("fatoora", "facturation électronique", "facture électronique", "الفوترة الإلكترونية")),
    ("invoice_to_record", ("facture", "invoice", "reçu", "ticket", "فاتورة", "factura")),
]
URGENT = ("urgent", "asap", "aujourd'hui", "demain", "pénalité", "penalite", "عاجل", "fissa", "deadline")


def detect_language_hint(text: str) -> str | None:
    """Return 'darija' when Arabizi or Tunisian words are clear, 'ar' for Arabic script, else None."""
    words = {w.lower() for w in re.findall(r"[\w']+", text)}
    arabizi = len(ARABIZI_WORD.findall(text)) + len(words & DARIJA_WORDS)
    if arabizi >= 2:
        return "darija"
    if ARABIC.search(text):
        return "darija" if words & DARIJA_AR else "ar"
    return None


def keyword_classify(text: str) -> Classification:
    """Deterministic fallback: first keyword family that matches wins."""
    low = text.lower()
    rtype = next((t for t, kws in KEYWORDS if any(k in low for k in kws)), "other")
    lang = detect_language_hint(text) or ("en" if re.search(r"\b(the|please|invoice)\b", low) else "fr")
    urgency = "high" if any(u in low for u in URGENT) else "normal"
    return Classification(type=rtype, language=lang, urgency=urgency, needs=[])


def classify(text: str, *, file_id: str | None = None) -> tuple[Classification, str]:
    """Classify a raw request. Returns (classification, source) with source = 'model' | 'keywords'.

    Raises router.LocalModelUnavailable when the local model is down (caller -> NEEDS_HUMAN).
    """
    payload = f"<document>\n{text}\n</document>"
    try:
        result = router.run("classify_request", payload, file_id=file_id)
        source = "model"
    except router.InvalidOutput:
        result, source = keyword_classify(text), "keywords"
    hint = detect_language_hint(text)
    if hint == "darija" and result.language != "darija":
        result = result.model_copy(update={"language": "darija"})
    return result, source

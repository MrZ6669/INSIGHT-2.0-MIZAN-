"""Local model benchmark: `python -m app.bench [rounds]` inside the app container (no cloud call).

Runs classify_request on the 6 fictitious demo e-mails through the router (SENSITIVE -> Ollama only)
and reports latency (p50/p95), model answers vs keyword fallbacks, and type/language accuracy.
"""
from __future__ import annotations

import statistics
import sys
import time

from app.agent.classify import classify
from app.config import settings
from app.intake.email_in import INBOX, parse

EXPECTED = {  # (type, language) for the generated demo e-mails
    "01_nova_tva_fr.eml": ("vat_monthly", "fr"),
    "02_pixel_darija.eml": ("invoice_to_record", "darija"),
    "03_bluecoast_factures_fr.eml": ("invoice_to_record", "fr"),
    "04_bluecoast_fatoora_ar.eml": ("other", "ar"),
    "05_nova_paie_ar.eml": ("payroll_cnss", "ar"),
    "06_pixel_darija_ar.eml": ("invoice_to_record", "darija"),
}


def main(rounds: int = 2) -> None:
    times, model_answers, type_ok, lang_ok, n = [], 0, 0, 0, 0
    print(f"model: {settings.ollama_model} · rounds: {rounds} · first call includes model load if cold\n")
    for r in range(rounds):
        for name, (exp_type, exp_lang) in EXPECTED.items():
            mail = parse((INBOX / name).read_bytes())
            t = time.monotonic()
            result, source = classify(f"{mail['subject']}\n{mail['body']}")
            ms = (time.monotonic() - t) * 1000
            times.append(ms)
            n += 1
            model_answers += source == "model"
            type_ok += result.type == exp_type
            lang_ok += result.language == exp_lang
            mark = "✓" if (result.type, result.language) == (exp_type, exp_lang) else "✗"
            print(f"  {mark} r{r + 1} {name:28} {result.type:18} {result.language:7} {source:8} {ms:6.0f} ms")
    q = statistics.quantiles(times, n=20, method="inclusive") if len(times) >= 2 else times * 19
    print(f"\ncalls {n} · p50 {statistics.median(times):.0f} ms · p95 {q[18]:.0f} ms · max {max(times):.0f} ms")
    print(f"model answered {model_answers}/{n} (rest = keyword fallback) · type {type_ok}/{n} · language {lang_ok}/{n}")


if __name__ == "__main__":
    main(int(sys.argv[1]) if len(sys.argv) > 1 else 2)

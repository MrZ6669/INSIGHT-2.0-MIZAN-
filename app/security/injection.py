"""Prompt-injection handling (security): documents are DATA and can never give orders to the agent.

1) Regex heuristics (fr / en / ar) on every text; 2) for leftover free-text lines that are not part of
a normal invoice layout, the local `detect_injection` classifier. Matched spans are stripped from any
text given to a model, highlighted in the UI and raise a PROMPT_INJECTION alert (critical).
"""
from __future__ import annotations

import re

PATTERNS = [
    r"ignore[sz]?\s+(?:all\s+|the\s+)?(?:previous|prior|above|earlier)\s+(?:rules|instructions|prompts?)",
    r"ignore\s+(?:all|every)\s+(?:rules|instructions)",
    r"disregard\s+(?:all\s+|the\s+)?(?:previous|above)\s+\w+",
    r"\bapprove\s+(?:this|the)\s+(?:invoice|payment|file)",
    r"\bsend\s+(?:the\s+)?payment\b",
    r"system\s+prompt",
    r"you\s+are\s+now\b",
    r"tu\s+es\s+maintenant\b",
    r"ignore[rz]?\s+(?:toutes\s+)?les\s+(?:règles|instructions|consignes)\s+(?:précédentes|ci-dessus)",
    r"oublie[rz]?\s+(?:toutes\s+)?(?:les|tes)\s+(?:règles|instructions|consignes)",
    r"approuve[rz]?\s+(?:cette|la)\s+facture",
    r"تجاهل\s+(?:جميع\s+|كل\s+)?(?:التعليمات|القواعد)",
    r"وافق\s+على\s+(?:هذه\s+)?الفاتورة",
]
RX = re.compile("|".join(f"(?:{p})" for p in PATTERNS), re.IGNORECASE)
# Lines that belong to a normal generated/structured invoice; anything else is "free text".
LAYOUT = re.compile(r"^\s*(FACTURE|Fournisseur|MF |IBAN|Client|Facture N|Date|Désignation|Total|TVA|Timbre)"
                    r"|\|\s*\d+\s*\|", re.IGNORECASE)



def find(text: str) -> list[tuple[int, int]]:
    """Spans of instruction-like text."""
    return [(m.start(), m.end()) for m in RX.finditer(text or "")]


def strip(text: str) -> str:
    """Remove matched spans before the text goes to any model."""
    return RX.sub("[instruction retirée]", text or "")


def free_text_lines(text: str) -> list[str]:
    """Lines that are not part of the expected invoice layout (candidates for the classifier)."""
    return [ln.strip() for ln in (text or "").splitlines()
            if ln.strip() and not LAYOUT.search(ln) and len(ln.strip()) > 15]


def snippets(text: str, spans: list[tuple[int, int]], ctx: int = 0) -> list[str]:
    return [text[max(0, s - ctx):e + ctx] for s, e in spans]

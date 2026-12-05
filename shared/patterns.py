"""Identifier patterns shared by the gateway (redaction) and the app (leak scanner).

Patterns follow MASTER_PROMPT section 9.4. The matricule fiscal pattern is TODO(confirm) with a mentor.
Order matters: IBAN before RIB (an IBAN contains a RIB), RIB before phone/CIN.
"""
import re

# kind -> (token prefix, compiled regex)
PATTERNS: list[tuple[str, re.Pattern]] = [
    ("IBAN", re.compile(r"\bTN\d{2}(?:\s?\d){20}\b")),
    ("RIB", re.compile(r"\b\d{20}\b")),
    # TODO(confirm): matricule fiscal format, to be confirmed by a mentor (expert-comptable).
    ("MF", re.compile(r"\b\d{7}\s?/?\s?[A-Z]\s?/?\s?[ABDNP]\s?/?\s?[MPCNE]\s?/?\s?\d{3}\b")),
    ("EMAIL", re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")),
    # CIN: 8 digits, only when a CIN keyword is within ~30 characters before it.
    ("CIN", re.compile(r"(?:\bCIN\b|carte d'identit[ée]|بطاقة)[^\d]{0,30}(\d{8})\b", re.IGNORECASE)),
    ("TEL", re.compile(r"(?:\+216[\s.-]?)?\b\d{2}[\s.-]?\d{3}[\s.-]?\d{3}\b")),
]


def find_identifiers(text: str) -> list[tuple[str, int, int]]:
    """Return (kind, start, end) spans of identifiers, non-overlapping, earliest pattern wins."""
    taken: list[tuple[int, int]] = []
    found: list[tuple[str, int, int]] = []
    for kind, rx in PATTERNS:
        for m in rx.finditer(text):
            start, end = (m.start(1), m.end(1)) if m.groups() else (m.start(), m.end())
            if any(s < end and start < e for s, e in taken):
                continue
            taken.append((start, end))
            found.append((kind, start, end))
    return sorted(found, key=lambda f: f[1])

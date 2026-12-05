"""Leak scanner: runs on every MASKED payload before a cloud call.

It looks for identifier patterns (section 9.4) and for real values known to belong to the file
(names, IBANs...) passed in by the caller. It returns findings WITHOUT the matched values, so the
findings can be logged safely.
"""
from __future__ import annotations

from dataclasses import dataclass

from shared.patterns import find_identifiers


@dataclass(frozen=True)
class Finding:
    kind: str
    start: int
    end: int


def scan(text: str, known_values: list[str] | tuple[str, ...] = ()) -> list[Finding]:
    """Return every identifier or known real value found in `text` (empty list = clean)."""
    findings = [Finding(kind, s, e) for kind, s, e in find_identifiers(text)]
    lowered = text.lower()
    for value in known_values:
        v = value.strip().lower()
        if len(v) >= 3:
            idx = lowered.find(v)
            if idx >= 0:
                findings.append(Finding("KNOWN_VALUE", idx, idx + len(v)))
    return findings

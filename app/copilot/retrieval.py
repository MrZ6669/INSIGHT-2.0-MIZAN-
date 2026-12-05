"""BM25 retrieval over the legal-basis catalogue and the FAQ of one role, in one language (PUBLIC data).

Each role has its own FAQ (faq/<role>.<lang>.md). A client never retrieves the anti-money-laundering
or security entries: explaining those to a client could tip them off.
"""
from __future__ import annotations

import re
from functools import lru_cache
from pathlib import Path

from rank_bm25 import BM25Okapi

from app import rules

FAQ_DIR = Path(__file__).with_name("faq")
LEGAL_FOR_ROLE = {
    "accountant": None,  # None = every entry
    "admin": ("data_2004_63", "security_policy"),
    "client": ("lf2026_art53", "plf2027_art73", "code_tva", "data_2004_63"),
}


def _tokens(text: str) -> list[str]:
    return [t for t in re.findall(r"\w+", text.lower()) if len(t) > 2]


@lru_cache(maxsize=16)
def corpus(role: str = "accountant", lang: str = "fr") -> list[dict]:
    """[{id, kind, title, text, ...}] for this role and language."""
    docs = []
    allowed = LEGAL_FOR_ROLE.get(role, ())
    for key, e in rules.load("legal_basis.json")["entries"].items():
        if allowed is None or key in allowed:
            docs.append({"id": key, "kind": "legal", "title": e["text_title"],
                         "text": f"{key} {e['text_title']} {e['plain_explanation_fr']} {e['status_note']}", "entry": e})
    faq = FAQ_DIR / f"{role}.{lang}.md"
    for block in faq.read_text(encoding="utf-8").split("## ")[1:]:
        title, _, body = block.partition("\n")
        docs.append({"id": f"faq:{title.strip()}", "kind": "faq", "title": title.strip(), "text": f"{title} {body}",
                     "answer": body.strip()})
    return docs


@lru_cache(maxsize=16)
def _index(role: str, lang: str) -> BM25Okapi:
    return BM25Okapi([_tokens(d["text"]) for d in corpus(role, lang)])


def search(query: str, k: int = 3, *, role: str = "accountant", lang: str = "fr") -> list[dict]:
    """Top-k documents with a positive score."""
    docs = corpus(role, lang)
    scores = _index(role, lang).get_scores(_tokens(query))
    ranked = sorted(zip(scores, docs, strict=True), key=lambda x: -x[0])
    return [d for s, d in ranked[:k] if s > 0]

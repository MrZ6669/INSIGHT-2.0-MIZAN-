"""BM25 retrieval over the legal-basis catalogue and the FAQ (PUBLIC data only)."""
from __future__ import annotations

import re
from functools import lru_cache
from pathlib import Path

from rank_bm25 import BM25Okapi

from app import rules

FAQ = Path(__file__).with_name("faq.md")


def _tokens(text: str) -> list[str]:
    return [t for t in re.findall(r"\w+", text.lower()) if len(t) > 2]


@lru_cache(maxsize=1)
def corpus() -> list[dict]:
    """[{id, kind, title, text}] from legal_basis.json and faq.md."""
    docs = []
    for key, e in rules.load("legal_basis.json")["entries"].items():
        docs.append({"id": key, "kind": "legal", "title": e["text_title"],
                     "text": f"{key} {e['text_title']} {e['plain_explanation_fr']} {e['status_note']}", "entry": e})
    for block in FAQ.read_text(encoding="utf-8").split("## ")[1:]:
        title, _, body = block.partition("\n")
        docs.append({"id": f"faq:{title.strip()}", "kind": "faq", "title": title.strip(), "text": f"{title} {body}",
                     "answer": body.strip()})
    return docs


@lru_cache(maxsize=1)
def _index() -> BM25Okapi:
    return BM25Okapi([_tokens(d["text"]) for d in corpus()])


def search(query: str, k: int = 3) -> list[dict]:
    """Top-k documents with a positive score."""
    scores = _index().get_scores(_tokens(query))
    ranked = sorted(zip(scores, corpus()), key=lambda x: -x[0])
    return [d for s, d in ranked[:k] if s > 0]

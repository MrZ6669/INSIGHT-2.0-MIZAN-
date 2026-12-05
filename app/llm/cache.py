"""Disk cache for MASKED/PUBLIC cloud answers, keyed by prompt SHA-256 (.cache/llm/, git-ignored).

It is a demo fallback (no internet / quota exhausted) and is documented in the README.
SENSITIVE answers are never cached: the router only calls this for MASKED/PUBLIC tasks.
"""
from __future__ import annotations

import json

from app import config


def get(key: str) -> dict | None:
    path = config.settings.llm_cache_dir / f"{key}.json"
    if path.exists():
        return json.loads(path.read_text(encoding="utf-8"))
    return None


def put(key: str, value: dict) -> None:
    config.settings.llm_cache_dir.mkdir(parents=True, exist_ok=True)
    (config.settings.llm_cache_dir / f"{key}.json").write_text(
        json.dumps(value, ensure_ascii=False), encoding="utf-8")

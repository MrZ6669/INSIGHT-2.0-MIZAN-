"""HTTP client for the gateway (documents, redaction, vault). The app never reads the vault directly."""
from __future__ import annotations

import httpx

from app import config

GLOBAL = "global"


class GatewayUnavailable(RuntimeError):
    """The gateway did not answer; callers keep the data local and flag the file."""


def _post(path: str, timeout: float = 20, **kw) -> dict:
    try:
        resp = httpx.post(f"{config.settings.gateway_url}{path}", timeout=timeout, **kw)
        resp.raise_for_status()
    except httpx.HTTPError as exc:
        raise GatewayUnavailable(type(exc).__name__) from exc
    return resp.json()


def redact(scope: str, text: str, known_names: list[dict] | None = None) -> dict:
    """Store `text` in the vault and return {raw_ref, masked, counts}."""
    return _post("/redact", json={"scope": scope, "text": text, "known_names": known_names or []})


def store_document(scope: str, filename: str, data: bytes) -> dict:
    """Send raw bytes to the gateway. Returns {raw_ref, sha256, size, ext}."""
    return _post("/documents", data={"scope": scope}, files={"file": (filename, data)})


def extract(raw_ref: str, known_names: list[dict]) -> dict:
    """Masked extraction result (OCR can take a while)."""
    return _post(f"/documents/{raw_ref}/extract", json={"known_names": known_names}, timeout=120)


def extract_text(raw_ref: str, text: str, known_names: list[dict]) -> dict:
    """Parse and tokenize a transcript of the stored image (the raw text never stays in the app)."""
    return _post(f"/documents/{raw_ref}/extract_text", json={"known_names": known_names, "text": text}, timeout=60)


def raw(raw_ref: str) -> tuple[bytes, str]:
    try:
        resp = httpx.get(f"{config.settings.gateway_url}/documents/{raw_ref}/raw", timeout=20)
        resp.raise_for_status()
    except httpx.HTTPError as exc:
        raise GatewayUnavailable(type(exc).__name__) from exc
    return resp.content, resp.headers.get("content-type", "application/octet-stream")


def rehydrate(scopes: list[str], text: str) -> str:
    return _post("/rehydrate", json={"scopes": scopes, "text": text})["text"]


def resolve_tokens(scopes: list[str], tokens: set[str]) -> dict[str, str]:
    """Map tokens to real values for display to the accountant."""
    tokens = {t for t in tokens if t}
    if not tokens:
        return {}
    order = sorted(tokens)
    values = rehydrate(scopes, "\n".join(order)).split("\n")
    return dict(zip(order, values)) if len(values) == len(order) else {}


def scan_known(scopes: list[str], text: str) -> dict[str, int]:
    """Counts of vault values present in `text` (no values returned)."""
    return _post("/scan", json={"scopes": scopes, "text": text})["counts"]


def purge(scopes: list[str], refs: list[str]) -> dict:
    """Erase raw files, raw texts and token values of a deleted client (file-id scopes, raw refs)."""
    return _post("/purge", timeout=60, json={"scopes": scopes, "refs": refs})


def health() -> bool:
    try:
        return httpx.get(f"{config.settings.gateway_url}/health", timeout=3).status_code == 200
    except httpx.HTTPError:
        return False

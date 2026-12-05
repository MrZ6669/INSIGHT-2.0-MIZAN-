"""HTTP client for the gateway (redaction + vault). The app never reads the vault directly."""
from __future__ import annotations

import httpx

from app import config


class GatewayUnavailable(RuntimeError):
    """The gateway did not answer; callers keep the data local and flag the file."""


def redact(scope: str, text: str, known_names: list[dict] | None = None) -> dict:
    """Store `text` in the vault and return {raw_ref, masked, counts, events}."""
    try:
        resp = httpx.post(f"{config.settings.gateway_url}/redact",
                          json={"scope": scope, "text": text, "known_names": known_names or []},
                          timeout=20)
        resp.raise_for_status()
    except httpx.HTTPError as exc:
        raise GatewayUnavailable(type(exc).__name__) from exc
    return resp.json()


def health() -> bool:
    try:
        return httpx.get(f"{config.settings.gateway_url}/health", timeout=3).status_code == 200
    except httpx.HTTPError:
        return False

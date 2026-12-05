"""Client for the local model (Ollama, Qwen3.5). Used for every SENSITIVE task.

Any connection error or timeout raises LocalModelUnavailable; the router then fails closed
(NEEDS_HUMAN) and never falls back to the cloud.
"""
from __future__ import annotations

import httpx

from app import config


class LocalModelUnavailable(RuntimeError):
    """The local model cannot answer (down, timeout, model missing)."""


def chat(system: str, user: str, schema: dict, *, images_b64: list[str] | None = None,
         timeout: float = 60.0) -> tuple[str, dict]:
    """Send one chat turn constrained to `schema`. Returns (content, usage)."""
    s = config.settings
    message: dict = {"role": "user", "content": user}
    if images_b64:
        message["images"] = images_b64
    body = {
        "model": s.ollama_model,
        "stream": False,
        "think": False,
        "format": schema,
        "options": {"temperature": 0, "num_ctx": 8192},
        "keep_alive": "30m",
        "messages": [{"role": "system", "content": system}, message],
    }
    try:
        resp = httpx.post(f"{s.ollama_url}/api/chat", json=body, timeout=timeout)
        resp.raise_for_status()
    except httpx.TimeoutException as exc:
        raise LocalModelUnavailable("timeout") from exc
    except httpx.HTTPError as exc:
        raise LocalModelUnavailable(type(exc).__name__) from exc
    data = resp.json()
    usage = {"tokens_in": data.get("prompt_eval_count"), "tokens_out": data.get("eval_count")}
    return data["message"]["content"], usage


def warm_up() -> bool:
    """Load the model into GPU memory at app start. Returns False if Ollama is not reachable."""
    s = config.settings
    try:
        httpx.post(f"{s.ollama_url}/api/generate",
                   json={"model": s.ollama_model, "keep_alive": "30m"}, timeout=120)
        return True
    except httpx.HTTPError:
        return False


def is_up() -> bool:
    try:
        return httpx.get(f"{config.settings.ollama_url}/api/tags", timeout=3).status_code == 200
    except httpx.HTTPError:
        return False

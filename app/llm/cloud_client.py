"""Client for the hosted model (Gemini). The ONLY module allowed to call the cloud.

It refuses SENSITIVE data outright (defence in depth: the router already prevents it).
The model id comes from GEMINI_MODEL in .env; never hard-code it.
"""
from __future__ import annotations

import time

from app import config


class CloudUnavailable(RuntimeError):
    """No key/model configured, no network, or the API keeps failing."""


class SensitiveDataRefused(RuntimeError):
    """Raised if anything tries to send SENSITIVE data to the cloud."""


def generate(system: str, user: str, schema: dict, *, data_class: str,
             temperature: float = 0.0, timeout_s: float = 30.0) -> tuple[str, dict]:
    """One JSON-constrained call. Retries once with backoff on 429/5xx. Returns (text, usage)."""
    if data_class not in ("MASKED", "PUBLIC"):
        raise SensitiveDataRefused(data_class)
    s = config.settings
    if not s.gemini_api_key or not s.gemini_model:
        raise CloudUnavailable("GEMINI_API_KEY or GEMINI_MODEL missing")

    from google import genai  # imported lazily so tests and local_only mode don't need it
    from google.genai import errors, types

    client = genai.Client(api_key=s.gemini_api_key,
                          http_options=types.HttpOptions(timeout=int(timeout_s * 1000)))
    cfg = types.GenerateContentConfig(
        system_instruction=system,
        temperature=temperature,
        response_mime_type="application/json",
        response_json_schema=schema,
        thinking_config=types.ThinkingConfig(thinking_level=s.gemini_thinking_level),
    )
    last_exc: Exception | None = None
    for attempt in range(2):
        try:
            resp = client.models.generate_content(model=s.gemini_model, contents=user, config=cfg)
            meta = resp.usage_metadata
            usage = {"tokens_in": getattr(meta, "prompt_token_count", None),
                     "tokens_out": getattr(meta, "candidates_token_count", None)}
            return resp.text or "", usage
        except errors.APIError as exc:
            last_exc = exc
            if attempt == 0 and (exc.code == 429 or (exc.code or 0) >= 500):
                time.sleep(2)
                continue
            break
        except Exception as exc:  # network errors, timeouts
            last_exc = exc
            break
    if isinstance(last_exc, errors.APIError):
        raise CloudUnavailable(f"http_{last_exc.code}")  # status code only: never the request or the key
    raise CloudUnavailable(type(last_exc).__name__ if last_exc else "unknown")

"""Client for the hosted model (Gemini). The ONLY module allowed to call the cloud.

It refuses SENSITIVE data outright (defence in depth: the router already prevents it).
The model id comes from GEMINI_MODEL in .env; never hard-code it.
"""
from __future__ import annotations

import re
import time

from app import config

# After a DAILY quota error, calling again is pointless until Google's retryDelay has passed.
# Meanwhile calls fail at once (no network), so the router goes straight to the cache or local model.
_paused_until = 0.0
DEFAULT_PAUSE_S = 3600.0


def pause_remaining() -> int:
    """Seconds left in a quota pause (0 when the cloud may be called)."""
    return max(0, int(_paused_until - time.monotonic()))


def reset_pause() -> None:
    global _paused_until
    _paused_until = 0.0


def _daily_quota_pause(exc: Exception) -> float | None:
    """Pause length in seconds if `exc` is a per-day quota 429, else None."""
    text = str(exc)
    if getattr(exc, "code", None) != 429 or "PerDay" not in text:
        return None
    m = re.search(r"retryDelay'?\"?:\s*'?\"?(\d+(?:\.\d+)?)s", text)
    return float(m.group(1)) if m else DEFAULT_PAUSE_S


class CloudUnavailable(RuntimeError):
    """No key/model configured, no network, or the API keeps failing."""


class SensitiveDataRefused(RuntimeError):
    """Raised if anything tries to send SENSITIVE data to the cloud."""


def generate(system: str, user: str, schema: dict, *, data_class: str,
             temperature: float = 0.0, timeout_s: float = 30.0) -> tuple[str, dict]:
    """One JSON-constrained call. Retries once with backoff on 429/5xx. Returns (text, usage)."""
    if data_class not in ("MASKED", "PUBLIC"):
        raise SensitiveDataRefused(data_class)
    global _paused_until
    if pause_remaining():
        raise CloudUnavailable(f"quota_paused_{pause_remaining()}s")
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
            pause = _daily_quota_pause(exc)
            if pause is not None:
                _paused_until = time.monotonic() + pause
                raise CloudUnavailable("http_429_daily_quota") from None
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

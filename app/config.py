"""Runtime settings read from the environment.

Values come from `.env` (loaded with python-dotenv at runtime, never committed) or from the
container environment set by docker-compose. Nothing secret is hard-coded here.
"""
from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parent.parent
load_dotenv(ROOT / ".env", override=False)


def _env(name: str, default: str = "") -> str:
    return os.environ.get(name, default).strip()


@dataclass(frozen=True)
class Settings:
    llm_mode: str  # hybrid | local_only
    ollama_url: str
    ollama_model: str
    gemini_api_key: str
    gemini_model: str
    gemini_thinking_level: str  # MINIMAL | LOW | MEDIUM | HIGH (low saves time and quota)
    mysql_host: str
    mysql_port: int
    mysql_app_password: str
    insight_db: str
    audit_db: str
    gateway_url: str
    app_secret_key: str
    accountant_password: str
    admin_password: str
    demo_client_password: str
    tz_display: str
    llm_cache_dir: Path


def load() -> Settings:
    """Build Settings from the current environment (called again by tests after monkeypatching)."""
    return Settings(
        llm_mode=_env("LLM_MODE", "hybrid"),
        ollama_url=_env("OLLAMA_URL", "http://ollama:11434").rstrip("/"),
        ollama_model=_env("OLLAMA_MODEL", "qwen3.5:4b"),
        gemini_api_key=_env("GEMINI_API_KEY"),
        # Gemini model ids are lowercase ("gemini-4-hydrogen"); "Gemini-4-Hydrogen" gets HTTP 400.
        gemini_model=_env("GEMINI_MODEL").lower(),
        gemini_thinking_level=_env("GEMINI_THINKING_LEVEL", "LOW").upper(),
        mysql_host=_env("MYSQL_HOST", "mysql"),
        mysql_port=int(_env("MYSQL_PORT", "3306")),
        mysql_app_password=_env("MYSQL_APP_PASSWORD"),
        insight_db=_env("INSIGHT_DB", "insight"),
        audit_db=_env("AUDIT_DB", "audit"),
        gateway_url=_env("GATEWAY_URL", "http://gateway:8001").rstrip("/"),
        app_secret_key=_env("APP_SECRET_KEY"),
        accountant_password=_env("ACCOUNTANT_PASSWORD"),
        admin_password=_env("ADMIN_PASSWORD"),
        demo_client_password=_env("DEMO_CLIENT_PASSWORD"),
        tz_display=_env("TZ_DISPLAY", "Africa/Tunis"),
        llm_cache_dir=ROOT / ".cache" / "llm",
    )


settings = load()

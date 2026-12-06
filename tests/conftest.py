"""Test setup: point the app at the *_test schemas through the dev DB relay (127.0.0.1:3307).

Start it with `docker compose --profile dev up -d mysql dbrelay`. DB tests are skipped if it is down.
Both LLM clients are mocked in unit tests.
"""
import os
import socket

os.environ.update({"INSIGHT_DB": "insight_test", "AUDIT_DB": "audit_test",
                   "MYSQL_HOST": os.environ.get("TEST_MYSQL_HOST", "127.0.0.1"),
                   "MYSQL_PORT": os.environ.get("TEST_MYSQL_PORT", "3307"),
                   "APP_SECRET_KEY": "test-secret-not-used-in-prod", "ACCOUNTANT_PASSWORD": "test-password",
                   "ADMIN_PASSWORD": "test-admin-password", "DEMO_CLIENT_PASSWORD": "test-client-password",
                   "LLM_MODE": "hybrid", "GEMINI_API_KEY": "test-key", "GEMINI_MODEL": "test-model",
                   "OLLAMA_URL": "http://127.0.0.1:9"})

import pytest  # noqa: E402
from sqlalchemy import text  # noqa: E402

from app import config, db, migrate  # noqa: E402


def _db_reachable() -> bool:
    try:
        with socket.create_connection((os.environ["MYSQL_HOST"], int(os.environ["MYSQL_PORT"])), timeout=1):
            return True
    except OSError:
        return False


DB_UP = _db_reachable()
requires_db = pytest.mark.skipif(not DB_UP, reason="MySQL dev relay not running on 127.0.0.1:3307")


@pytest.fixture(scope="session", autouse=True)
def test_schema():
    """Recreate the insight_test tables once per session (audit_test is append-only and kept)."""
    if not DB_UP:
        yield
        return
    db.reset_engine()
    with db.engine().begin() as conn:
        conn.execute(text("SET FOREIGN_KEY_CHECKS=0"))
        for (name,) in conn.execute(text("SHOW TABLES")).all():
            conn.execute(text(f"DROP TABLE `{name}`"))
    migrate.run()
    yield
    db.reset_engine()


@pytest.fixture()
def settings_patch(monkeypatch):
    """Replace fields of the frozen settings for one test."""
    import dataclasses

    def _patch(**kw):
        monkeypatch.setattr(config, "settings", dataclasses.replace(config.settings, **kw))
    return _patch


@pytest.fixture(autouse=True)
def _fresh_rate_limits():
    """Login/sign-up limits are per process: each test starts with a clean slate."""
    from app.security import ratelimit
    ratelimit.clear()
    yield

"""MySQL access with SQLAlchemy Core (no ORM). The app always connects as `app_user`, never root."""
from __future__ import annotations

from sqlalchemy import Engine, create_engine, event

from app import config

_engine: Engine | None = None


def engine() -> Engine:
    """Return the shared engine, created on first use. Sessions run in UTC."""
    global _engine
    if _engine is None:
        s = config.settings
        url = (
            f"mysql+pymysql://app_user:{s.mysql_app_password}@{s.mysql_host}:{s.mysql_port}/"
            f"{s.insight_db}?charset=utf8mb4"
        )
        _engine = create_engine(url, pool_pre_ping=True, pool_recycle=1800, future=True)

        @event.listens_for(_engine, "connect")
        def _utc(dbapi_conn, _record):  # noqa: ANN001 - DBAPI callback signature
            with dbapi_conn.cursor() as cur:
                cur.execute("SET time_zone = '+00:00'")

    return _engine


def reset_engine() -> None:
    """Drop the cached engine (tests switch schemas)."""
    global _engine
    if _engine is not None:
        _engine.dispose()
    _engine = None

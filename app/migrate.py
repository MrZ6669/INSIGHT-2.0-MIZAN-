"""Tiny migration runner for the `insight` schema.

Applies `db/migrations/*insight*.sql` in name order and records each applied file in
`schema_migrations`. The `audit` and `vault` schemas are created by the MySQL init script as root
(app_user may only INSERT/SELECT on audit and has no access to vault), so they are not applied here.
"""
from __future__ import annotations

from sqlalchemy import text

from app import config, db

MIGRATIONS_DIR = config.ROOT / "db" / "migrations"


def _statements(sql: str) -> list[str]:
    """Split a migration file on `;` at end of line. Migrations must not contain procedures."""
    lines = [ln for ln in sql.splitlines() if not ln.strip().startswith("--")]
    return [s.strip() for s in "\n".join(lines).split(";\n") if s.strip().strip(";")]


def run() -> list[str]:
    """Apply pending migrations; return the names applied in this run."""
    applied_now: list[str] = []
    with db.engine().begin() as conn:
        conn.execute(text(
            "CREATE TABLE IF NOT EXISTS schema_migrations ("
            " name VARCHAR(128) PRIMARY KEY, applied_at DATETIME(6) NOT NULL)"
            " ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci"))
        done = {r[0] for r in conn.execute(text("SELECT name FROM schema_migrations"))}
    for path in sorted(MIGRATIONS_DIR.glob("*insight*.sql")):
        if path.name in done:
            continue
        with db.engine().begin() as conn:
            for stmt in _statements(path.read_text(encoding="utf-8")):
                conn.execute(text(stmt.rstrip(";")))
            conn.execute(text("INSERT INTO schema_migrations VALUES (:n, UTC_TIMESTAMP(6))"),
                         {"n": path.name})
        applied_now.append(path.name)
    return applied_now

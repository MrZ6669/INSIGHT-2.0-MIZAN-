"""Admin commands run inside the app container: `python -m app.admin reset`.

reset: recreates the `insight` tables (demo data) and reseeds suppliers. The audit log is append-only
and is NEVER reset (the chain keeps verifying); the vault keeps its tokens.
"""
from __future__ import annotations

import sys

from sqlalchemy import text

from app import audit, db, migrate, seed
from app.api import auth


def reset() -> None:
    with db.engine().begin() as conn:
        conn.execute(text("SET FOREIGN_KEY_CHECKS=0"))
        for (name,) in conn.execute(text("SHOW TABLES")).all():
            conn.execute(text(f"DROP TABLE `{name}`"))
    migrate.run()
    auth.ensure_accountant()
    n = seed.seed_suppliers()
    audit.write("demo.reset", actor="system", step="admin", input_summary=f"suppliers={n}")
    print(f"insight schema reset, {n} suppliers seeded (audit log kept: append-only)")


if __name__ == "__main__":
    {"reset": reset}[sys.argv[1] if len(sys.argv) > 1 else "reset"]()

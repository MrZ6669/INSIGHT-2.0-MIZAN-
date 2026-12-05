"""Seed supplier master data (tokens only) from the gateway, once, when the table is empty."""
from __future__ import annotations

import uuid

import httpx
from sqlalchemy import text

from app import audit, config, db


def seed_suppliers() -> int:
    """Returns the number of suppliers inserted (0 if already seeded or the gateway is not ready)."""
    with db.engine().connect() as conn:
        if conn.execute(text("SELECT COUNT(*) FROM suppliers")).scalar():
            return 0
    try:
        resp = httpx.post(f"{config.settings.gateway_url}/seed/suppliers", timeout=20)
        resp.raise_for_status()
    except httpx.HTTPError:
        return 0
    rows = resp.json()["suppliers"]
    with db.engine().begin() as conn:
        for s in rows:
            conn.execute(text("INSERT IGNORE INTO suppliers (id, name_token, tax_id_token, known_iban_token,"
                              " usual_min_m, usual_max_m, first_seen) VALUES (:id, :n, :t, :i, :lo, :hi, :fs)"),
                         {"id": str(uuid.uuid4()), "n": s["name_token"], "t": s["tax_id_token"],
                          "i": s["known_iban_token"], "lo": s["usual_amount_range_m"][0],
                          "hi": s["usual_amount_range_m"][1], "fs": s["first_seen"]})
    audit.write("suppliers.seeded", actor="system", step="seed", input_summary=f"suppliers={len(rows)}")
    return len(rows)


def seed_with_retry(attempts: int = 20, delay_s: float = 3.0) -> None:
    """Called at startup in a thread: the gateway may still be starting."""
    import time
    for _ in range(attempts):
        try:
            with db.engine().connect() as conn:
                if conn.execute(text("SELECT COUNT(*) FROM suppliers")).scalar():
                    return
            if seed_suppliers():
                return
        except Exception:  # never crash the app because of seeding
            pass
        time.sleep(delay_s)

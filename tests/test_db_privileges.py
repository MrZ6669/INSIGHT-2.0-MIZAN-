"""Least privilege: app_user cannot change or delete audit rows and cannot read the vault."""
import pytest
from sqlalchemy import text
from sqlalchemy.exc import DBAPIError

from app import audit, db
from tests.conftest import requires_db

pytestmark = requires_db


def test_app_user_cannot_update_audit_log():
    audit.write("test.entry", actor="system")
    with pytest.raises(DBAPIError):
        with db.engine().begin() as conn:
            conn.execute(text("UPDATE audit_test.audit_log SET reason = 'x' ORDER BY seq DESC LIMIT 1"))


def test_app_user_cannot_delete_audit_log():
    with pytest.raises(DBAPIError):
        with db.engine().begin() as conn:
            conn.execute(text("DELETE FROM audit_test.audit_log ORDER BY seq DESC LIMIT 1"))


def test_app_user_cannot_truncate_or_drop_audit_log():
    for stmt in ("TRUNCATE TABLE audit_test.audit_log", "DROP TABLE audit_test.audit_log"):
        with pytest.raises(DBAPIError):
            with db.engine().begin() as conn:
                conn.execute(text(stmt))


@pytest.mark.parametrize("schema", ["vault", "vault_test"])
def test_app_user_cannot_read_vault(schema):
    with pytest.raises(DBAPIError):
        with db.engine().connect() as conn:
            conn.execute(text(f"SELECT * FROM {schema}.token_map LIMIT 1")).all()

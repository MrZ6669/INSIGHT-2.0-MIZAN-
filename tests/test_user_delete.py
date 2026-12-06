"""Admin deletes an account: a client account removes its company and ALL its data; the audit log stays."""
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text

from app import db, gateway_client
from tests.conftest import requires_db

H = {"X-Requested-With": "insight-ui"}
SIGNUP = {"full_name": "Sami Demo", "email": "sami@delete-demo.tn", "phone": "+216 22 111 222",
          "company_name": "Delete Demo SARL (fictitious)", "username": "sami.delete", "password": "Efface-2026x",
          "locale": "fr"}


@pytest.fixture()
def api():
    from app.main import app
    with TestClient(app) as c:
        yield c


def _count(conn, table, col, val):
    return conn.execute(text(f"SELECT COUNT(*) FROM {table} WHERE {col}=:v"), {"v": val}).scalar()


@requires_db
def test_deleting_a_suspended_client_removes_the_company_and_all_its_data(api, monkeypatch):
    purged = {}
    monkeypatch.setattr(gateway_client, "purge", lambda scopes, refs: purged.update(scopes=scopes, refs=refs) or
                        {"files": len(refs)})
    assert api.post("/api/auth/signup", json=SIGNUP, headers=H).status_code == 201  # pending = not active
    with db.engine().begin() as conn:
        cid = conn.execute(text("SELECT client_id FROM users WHERE username='sami.delete'")).scalar()
        conn.execute(text("INSERT INTO requests (id, client_id, channel, received_at, raw_ref)"
                          " VALUES ('rq-del', :c, 'portal', NOW(), 'ref-text')"), {"c": cid})
        conn.execute(text("INSERT INTO files (id, client_id, request_id, state, created_at, updated_at)"
                          " VALUES ('f-del', :c, 'rq-del', 'Done', NOW(), NOW())"), {"c": cid})
        conn.execute(text("INSERT INTO documents (id, file_id, raw_ref, sha256, created_at)"
                          " VALUES ('d-del', 'f-del', 'ref-doc', REPEAT('a', 64), NOW())"))
        conn.execute(text("INSERT INTO alerts (id, file_id, doc_id, code, severity, created_at)"
                          " VALUES ('a-del', 'f-del', 'd-del', 'NEW_SUPPLIER', 'low', NOW())"))
        conn.execute(text("INSERT INTO workspace_records (id, client_id, kind, data, created_by, created_at, updated_at)"
                          " VALUES ('w-del', :c, 'quote', '{}', 'sami.delete', NOW(), NOW())"), {"c": cid})
        conn.execute(text("INSERT INTO notifications (id, username, kind, params, route, created_at)"
                          " VALUES ('n-del', 'sami.delete', 'x', '{}', '/', NOW())"))
    api.post("/api/auth/login", json={"username": "admin", "password": "test-admin-password"}, headers=H)
    assert api.post("/api/admin/users/sami.delete/delete", json={"confirm": "wrong"}, headers=H).status_code == 422
    r = api.post("/api/admin/users/sami.delete/delete", json={"confirm": "sami.delete"}, headers=H)
    assert r.status_code == 200, r.text
    with db.engine().connect() as conn:
        for table, col, val in (("clients", "id", cid), ("users", "username", "sami.delete"),
                                ("requests", "id", "rq-del"), ("files", "id", "f-del"), ("documents", "id", "d-del"),
                                ("alerts", "id", "a-del"), ("workspace_records", "id", "w-del"),
                                ("notifications", "id", "n-del")):
            assert _count(conn, table, col, val) == 0, table
    assert purged == {"scopes": ["f-del"], "refs": ["ref-doc", "ref-text"]}
    assert r.json()["vault_purged"] is True


@requires_db
def test_staff_deletion_guards(api):
    api.post("/api/auth/login", json={"username": "admin", "password": "test-admin-password"}, headers=H)
    assert api.post("/api/admin/users/admin/delete", json={"confirm": "admin"}, headers=H).status_code == 409
    assert api.post("/api/admin/users/nobody.here/delete", json={"confirm": "nobody.here"}, headers=H).status_code == 404
    api.post("/api/admin/users", json={"username": "acc.delete", "password": "Compta-2026x", "role": "accountant"},
             headers=H)
    assert api.post("/api/admin/users/acc.delete/delete", json={"confirm": "acc.delete"}, headers=H).status_code == 200
    with db.engine().connect() as conn:
        assert _count(conn, "users", "username", "acc.delete") == 0


@requires_db
def test_only_the_admin_can_delete(api):
    api.post("/api/admin/users", json={}, headers=H)  # not logged in
    assert api.post("/api/admin/users/admin/delete", json={"confirm": "admin"}, headers=H).status_code in (401, 403)

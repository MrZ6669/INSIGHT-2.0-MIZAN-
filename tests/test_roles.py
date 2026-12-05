"""Three roles: each one reaches only its own endpoints; clients see only their own files."""
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text

from app import db
from tests.conftest import requires_db

H = {"X-Requested-With": "insight-ui"}
PW = {"comptable": "test-password", "admin": "test-admin-password", "dar-yasmine": "test-client-password",
      "atlas-textile": "test-client-password"}


@pytest.fixture()
def login():
    from app.main import app
    clients = []

    def _login(username):
        c = TestClient(app)
        c.__enter__()
        clients.append(c)
        r = c.post("/api/auth/login", json={"username": username, "password": PW[username]}, headers=H)
        assert r.status_code == 200, r.text
        return c
    yield _login
    for c in clients:
        c.__exit__(None, None, None)


@requires_db
def test_each_role_reaches_only_its_endpoints(login):
    client, acc, admin = login("dar-yasmine"), login("comptable"), login("admin")
    assert client.get("/api/auth/me").json()["role"] == "client"
    for path in ("/api/files", "/api/outbox", "/api/notes", "/api/audit", "/api/admin/users", "/api/clients"):
        assert client.get(path).status_code == 403, path
    for path in ("/api/files", "/api/outbox", "/api/notes", "/api/portal/files"):
        assert admin.get(path).status_code == 403, path
    assert admin.post("/api/outbox/x/approve", json={}, headers=H).status_code == 403
    assert admin.get("/api/audit").status_code == 200 and admin.get("/api/admin/users").status_code == 200
    assert acc.get("/api/admin/users").status_code == 403 and acc.get("/api/portal/files").status_code == 403
    assert acc.get("/api/files").status_code == 200
    legal = client.get("/api/legal-basis").json()
    assert "lf2026_art53" in legal and "aml_2015_26" not in legal and "aml_2015_26" in acc.get("/api/legal-basis").json()


def _file_for(client_id: str, state: str) -> str:
    import uuid
    from datetime import datetime
    fid, rid, now = str(uuid.uuid4()), str(uuid.uuid4()), datetime.now()
    with db.engine().begin() as conn:
        conn.execute(text("INSERT INTO requests (id, channel, received_at, client_id) VALUES (:r, 'form', :t, :c)"),
                     {"r": rid, "t": now, "c": client_id})
        conn.execute(text("INSERT INTO files (id, client_id, request_id, state, priority, created_at, updated_at)"
                          " VALUES (:f, :c, :r, :s, 3, :t, :t)"), {"f": fid, "c": client_id, "r": rid, "s": state, "t": now})
        conn.execute(text("INSERT INTO alerts (id, file_id, code, severity, legal_basis_key, evidence, status, created_at)"
                          " VALUES (:a, :f, 'BANK_DETAILS_CHANGED', 'critical', 'loi_2005_96', '{}', 'open', :t)"),
                     {"a": str(uuid.uuid4()), "f": fid, "t": now})
    return fid


@requires_db
def test_client_sees_only_own_files_and_nothing_internal(login):
    own = _file_for("c-dar-yasmine", "NEEDS_HUMAN")
    other = _file_for("c-atlas-textile", "WAITING_VALIDATION")
    client = login("dar-yasmine")
    ids = {f["id"] for f in client.get("/api/portal/files").json()}
    assert own in ids and other not in ids
    assert client.get(f"/api/portal/files/{other}").status_code == 404  # existence not revealed
    detail = client.get(f"/api/portal/files/{own}").json()
    assert detail["status"] == "in_progress"  # NEEDS_HUMAN is never shown as such
    body = str(detail)
    for word in ("NEEDS_HUMAN", "BANK_DETAILS", "alert", "note", "priority", "critical"):
        assert word not in body


@requires_db
def test_admin_deactivation_blocks_login(login):
    admin = login("admin")
    r = admin.post("/api/admin/users", headers=H, json={"username": "test-client-x", "password": "long-password-1",
                                                       "role": "client", "client_id": "c-cafe-ribat"})
    assert r.status_code in (201, 422)  # 422 when the test DB already has it
    assert admin.post("/api/admin/users/test-client-x/active", json={"active": False}, headers=H).status_code == 200
    from app.main import app
    with TestClient(app) as c:
        assert c.post("/api/auth/login", json={"username": "test-client-x", "password": "long-password-1"},
                      headers=H).status_code == 401
    assert admin.post("/api/admin/users/admin/active", json={"active": False}, headers=H).status_code == 409
    bad = admin.post("/api/admin/users", headers=H, json={"username": "bad-client", "password": "long-password-1",
                                                         "role": "client"})
    assert bad.status_code == 422  # a client account must be linked to a client company


@requires_db
def test_portal_request_is_always_for_the_logged_in_client(login, monkeypatch, settings_patch, tmp_path):
    from app.agent import orchestrator
    from tests.helpers import FakeGateway
    settings_patch(llm_cache_dir=tmp_path)
    FakeGateway().install(monkeypatch)
    monkeypatch.setattr(orchestrator, "process", lambda fid, t: None)
    client = login("dar-yasmine")
    r = client.post("/api/portal/requests", headers=H, data={"text": "Bonjour", "client_id": "c-atlas-textile"})
    assert r.status_code == 201
    with db.engine().connect() as conn:
        owner = conn.execute(text("SELECT client_id FROM files WHERE id = :f"), {"f": r.json()["file_id"]}).scalar()
    assert owner == "c-dar-yasmine"

"""Auth and CSRF: API needs the session cookie, and state-changing calls need the UI header."""
from fastapi.testclient import TestClient

from app.main import app
from tests.conftest import requires_db

pytestmark = requires_db
H = {"X-Requested-With": "insight-ui"}


def test_login_flow_and_csrf_header():
    with TestClient(app) as client:
        assert client.get("/api/files").status_code == 401
        r = client.post("/api/auth/login", json={"username": "comptable", "password": "test-password"})
        assert r.status_code == 403  # missing CSRF header
        r = client.post("/api/auth/login", json={"username": "comptable", "password": "wrong"}, headers=H)
        assert r.status_code == 401
        r = client.post("/api/auth/login", json={"username": "comptable", "password": "test-password"}, headers=H)
        assert r.status_code == 200
        cookie = r.headers["set-cookie"].lower()
        assert "httponly" in cookie and "samesite=strict" in cookie
        assert client.get("/api/files").status_code == 200
        assert client.get("/api/audit/verify").json()["status"] == "intact"

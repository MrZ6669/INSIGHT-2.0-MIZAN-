"""Sign-up, strict field rules, SQL-injection attempts, brute-force limits and browser security headers."""
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text

from app import db
from app.security import inputs
from tests.conftest import requires_db

H = {"X-Requested-With": "insight-ui"}
GOOD = {"full_name": "Amira Ben Salah", "email": "amira@exemple-demo.tn", "phone": "+216 22 333 444",
        "company_name": "Exemple Demo SARL (fictitious)", "city": "Sfax", "username": "amira.bs",
        "password": "Sol1de-Passe", "locale": "fr"}


@pytest.fixture()
def api():
    from app.main import app
    with TestClient(app) as c:
        yield c


def _login(c, username, password):
    return c.post("/api/auth/login", json={"username": username, "password": password}, headers=H)


# ---------------------------------------------------------------- field rules (no database needed)
@pytest.mark.parametrize("raw,ok", [("+216 22 333 444", "+216 22 333 444"), ("+21622333444", "+216 22 333 444"),
                                    ("+216-22.333.444", "+216 22 333 444")])
def test_phone_accepts_216_and_exactly_8_digits(raw, ok):
    assert inputs.phone(raw) == ok


@pytest.mark.parametrize("raw", ["+216 2233344", "+216 223334445", "22333444", "+33 6 12 34 56 78", "+216 22 333 44a",
                                 "+216 22 333 444\x00"])
def test_phone_rejects_anything_else(raw):
    with pytest.raises(ValueError):
        inputs.phone(raw)


@pytest.mark.parametrize("fn,raw", [(inputs.email, "a@b"), (inputs.email, "x..y@demo.tn"), (inputs.email, "a b@demo.tn"),
                                    (inputs.person_name, "R2D2"), (inputs.person_name, "Robert'); DROP TABLE users;--"),
                                    (inputs.company_name, "ACME'; DROP TABLE clients; --"),
                                    (inputs.username, "Ab"), (inputs.username, "admin' --"),
                                    (inputs.password, "short1"), (inputs.password, "onlyletterslong"),
                                    (inputs.password, "1234567890")])
def test_bad_values_are_refused(fn, raw):
    with pytest.raises(ValueError):
        fn(raw)


def test_names_keep_accents_arabic_and_apostrophes():
    assert inputs.person_name("  Léa  O'Brien ") == "Léa O'Brien"
    assert inputs.person_name("أمينة بن صالح") == "أمينة بن صالح"
    assert inputs.email(" Amira@Exemple-Demo.TN ") == "amira@exemple-demo.tn"


# ---------------------------------------------------------------- sign-up flow
@requires_db
def test_signup_creates_a_pending_account_that_the_admin_approves(api):
    r = api.post("/api/auth/signup", json=GOOD, headers=H)
    assert r.status_code == 201, r.text
    assert r.json()["status"] == "pending"
    assert "insight_session" not in r.cookies  # no session from a public form
    pending = _login(api, GOOD["username"], GOOD["password"])
    assert pending.status_code == 403 and "attente" in pending.json()["detail"]
    with db.engine().connect() as conn:
        u = conn.execute(text("SELECT active, pending_approval, phone, email, client_id FROM users WHERE username=:u"),
                         {"u": GOOD["username"]}).mappings().first()
        status = conn.execute(text("SELECT status FROM clients WHERE id=:c"), {"c": u["client_id"]}).scalar()
    assert (u["active"], u["pending_approval"], u["phone"], status) == (0, 1, "+216 22 333 444", "onboarding")
    assert _login(api, "admin", "test-admin-password").status_code == 200
    users = api.get("/api/admin/users").json()
    assert next(x for x in users if x["username"] == GOOD["username"])["pending_approval"] is True
    assert api.post(f"/api/admin/users/{GOOD['username']}/active", json={"active": True}, headers=H).status_code == 200
    api.post("/api/auth/logout", headers=H)
    assert _login(api, GOOD["username"], GOOD["password"]).status_code == 200
    with db.engine().connect() as conn:
        assert conn.execute(text("SELECT status FROM clients WHERE id=:c"), {"c": u["client_id"]}).scalar() == "active"


@requires_db
@pytest.mark.parametrize("field,value", [("phone", "+216 2233344"), ("phone", "+33612345678"), ("email", "nope"),
                                         ("full_name", "J0hn"), ("password", "weakpass"),
                                         ("password", "other.user-2026"), ("username", "x")])
def test_signup_refuses_bad_fields(api, field, value):
    r = api.post("/api/auth/signup", json={**GOOD, "username": "other.user", "email": "other@demo.tn", field: value},
                 headers=H)
    assert r.status_code == 422, r.text


@requires_db
def test_signup_refuses_duplicates_and_needs_the_csrf_header(api):
    body = {**GOOD, "username": "dup.user", "email": "dup@demo.tn", "company_name": "Duplicata Demo SA"}
    assert api.post("/api/auth/signup", json=body).status_code == 403  # no X-Requested-With
    assert api.post("/api/auth/signup", json=body, headers=H).status_code == 201
    again = api.post("/api/auth/signup", json={**body, "email": "dup2@demo.tn", "company_name": "Autre Demo"}, headers=H)
    assert again.status_code == 409
    same_mail = api.post("/api/auth/signup", json={**body, "username": "dup.user2", "company_name": "Autre Demo"},
                         headers=H)
    assert same_mail.status_code == 409


@requires_db
def test_signup_is_rate_limited(api):
    codes = [api.post("/api/auth/signup", json={**GOOD, "username": f"flood{i}", "email": f"flood{i}@demo.tn",
                                                "company_name": f"Flood Demo {chr(65 + i)}"}, headers=H).status_code
             for i in range(6)]
    assert codes[:5] == [201] * 5 and codes[5] == 429


# ---------------------------------------------------------------- SQL injection and brute force
@requires_db
@pytest.mark.parametrize("username", ["' OR '1'='1' -- ", "comptable' -- ", "admin\" OR 1=1 #",
                                      "x'; DROP TABLE users; --"])
def test_sql_injection_in_login_gets_nothing(api, username):
    r = _login(api, username, "' OR '1'='1")
    assert r.status_code in (401, 422)
    with db.engine().connect() as conn:  # every table still there, nobody logged in
        assert conn.execute(text("SELECT COUNT(*) FROM users")).scalar() >= 2
    assert api.get("/api/auth/me").status_code == 401


@requires_db
def test_quotes_are_stored_as_data_not_executed(api):
    body = {**GOOD, "username": "obrien", "email": "obrien@demo.tn", "full_name": "Seán O'Brien",
            "company_name": "O'Brien & Fils (fictitious)"}
    assert api.post("/api/auth/signup", json=body, headers=H).status_code == 201
    with db.engine().connect() as conn:
        assert conn.execute(text("SELECT full_name FROM users WHERE username='obrien'")).scalar() == "Seán O'Brien"
        assert conn.execute(text("SELECT COUNT(*) FROM clients")).scalar() >= 1


@requires_db
def test_repeated_wrong_passwords_are_blocked(api):
    codes = [_login(api, "comptable", f"wrong-{i}").status_code for i in range(9)]
    assert codes[:8] == [401] * 8 and codes[8] == 429
    assert _login(api, "comptable", "test-password").status_code == 429  # even the right one, until the wait ends


# ---------------------------------------------------------------- admin form and headers
@requires_db
def test_admin_create_user_needs_a_strong_password_and_a_valid_phone(api):
    assert _login(api, "admin", "test-admin-password").status_code == 200
    base = {"username": "new.acc", "role": "accountant", "full_name": "Nadia Trabelsi", "email": "nadia@demo.tn"}
    assert api.post("/api/admin/users", json=base, headers=H).status_code == 422  # no password
    assert api.post("/api/admin/users", json={**base, "password": "Bon-Passe-2026", "phone": "+216 7112345"},
                    headers=H).status_code == 422
    ok = api.post("/api/admin/users", json={**base, "password": "Bon-Passe-2026", "phone": "+216 71 123 456"},
                  headers=H)
    assert ok.status_code == 201, ok.text


def test_security_headers_on_every_response(api):
    r = api.get("/api/health")
    assert r.headers["X-Content-Type-Options"] == "nosniff"
    assert r.headers["X-Frame-Options"] == "SAMEORIGIN"
    assert "default-src 'self'" in r.headers["Content-Security-Policy"]
    assert r.headers["Cache-Control"] == "no-store"


@requires_db
@pytest.mark.parametrize("decision,shown", [("resolved", "resolved"), ("dismissed", "dismissed"),
                                            ("acknowledged", "investigating")])
def test_an_anomaly_decision_is_kept_exactly(api, decision, shown):
    """'Mark as resolved' used to be stored as 'acknowledged' and came back as 'under investigation'."""
    from app import workspace
    from tests.test_roles import _file_for
    fid = _file_for("c-bluecoast", "NEEDS_HUMAN")
    with db.engine().connect() as conn:
        alert_id = conn.execute(text("SELECT id FROM alerts WHERE file_id=:f"), {"f": fid}).scalar()
    assert _login(api, "comptable", "test-password").status_code == 200
    assert api.post(f"/api/alerts/{alert_id}/decision", json={"status": decision}, headers=H).status_code == 200
    row = next(a for a in workspace._alerts(None) if a["id"] == alert_id)
    out = workspace._anomaly(row, {})
    assert out["status"] == shown and out["decidedBy"] == "comptable" and out["decidedAt"]

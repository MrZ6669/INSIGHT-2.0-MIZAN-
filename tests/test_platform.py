"""Notifications, companies, accountants, settings and permissions, per role (from the ComptaFlow backend)."""
import pytest
from fastapi.testclient import TestClient

from app.agent import orchestrator
from tests.conftest import requires_db
from tests.helpers import FakeGateway, clean_invoice, install_llms

H = {"X-Requested-With": "insight-ui"}


@pytest.fixture()
def as_role(monkeypatch, settings_patch, tmp_path):
    from app.main import app
    settings_patch(llm_cache_dir=tmp_path)
    gw = FakeGateway().install(monkeypatch)
    gw.by_name["f.pdf"] = clean_invoice("purchase", "PLT-1")
    install_llms(monkeypatch, classification={"type": "invoice_to_record", "language": "fr", "urgency": "normal",
                                              "needs": []})
    opened = []

    def login(username, password):
        c = TestClient(app)
        c.__enter__()
        opened.append(c)
        assert c.post("/api/auth/login", json={"username": username, "password": password}, headers=H).status_code == 200
        return c
    yield login
    for c in opened:
        c.__exit__(None, None, None)


def test_contact_person_is_masked_like_the_company():
    names = orchestrator._known_names({"name_token": "[CLIENT_7]", "display_name": "Demo SARL (fictitious)",
                                       "contact_person": "Sami Demo"})
    assert names[1] == {"token": "[PERSON_7]", "value": "Sami Demo", "kind": "PERSON"}


@requires_db
def test_notifications_follow_the_gate(as_role):
    acc = as_role("comptable", "test-password")
    client = as_role("dar-yasmine", "test-client-password")
    acc.post("/api/notifications/read", json={}, headers=H)
    client.post("/api/notifications/read", json={}, headers=H)
    r = client.post("/api/portal/requests", headers=H, data={"text": "Bonjour, voici une facture"},
                    files=[("files", ("f.pdf", b"%PDF", "application/pdf"))])
    fid = r.json()["file_id"]
    kinds = [n["kind"] for n in acc.get("/api/notifications").json()["items"]]
    assert "newRequest" in kinds and "toApprove" in kinds
    assert client.get("/api/notifications").json()["unread"] == 0  # nothing before approval
    item = next(o for o in acc.get("/api/outbox").json() if o["file_id"] == fid)
    acc.post(f"/api/outbox/{item['id']}/approve", json={}, headers=H)
    mine = client.get("/api/notifications").json()
    assert mine["unread"] == 1 and mine["items"][0]["kind"] == "messageReceived"
    assert set(mine["items"][0]["params"]) == {"subject"}  # nothing internal
    client.post("/api/notifications/read", json={"ids": [mine["items"][0]["id"]]}, headers=H)
    assert client.get("/api/notifications").json()["unread"] == 0


@requires_db
def test_assignment_routes_notifications(as_role):
    admin = as_role("admin", "test-admin-password")
    assert admin.post("/api/admin/users", headers=H, json={"username": "comptable2", "password": "another-password-1",
                                                           "role": "accountant", "full_name": "Second Demo"}).status_code == 201
    assert admin.put("/api/admin/accountants/comptable2/clients", headers=H,
                     json={"client_ids": ["c-cafe-ribat"]}).status_code == 200
    assert admin.put("/api/admin/accountants/comptable2/clients", headers=H,
                     json={"client_ids": ["nope"]}).status_code == 422
    from app import platform
    assert platform.accountants_for("c-cafe-ribat") == ["comptable2"]
    assert "comptable" in platform.accountants_for("c-dar-yasmine")  # unassigned client: every accountant
    row = next(a for a in admin.get("/api/admin/accountants").json() if a["username"] == "comptable2")
    assert row["clients"] == ["c-cafe-ribat"] and row["full_name"] == "Second Demo"


@requires_db
def test_companies_and_profile(as_role):
    admin = as_role("admin", "test-admin-password")
    acc = as_role("comptable", "test-password")
    client = as_role("dar-yasmine", "test-client-password")
    r = admin.post("/api/admin/companies", headers=H, json={"display_name": "Nouvelle Demo SARL (fictitious)",
                                                           "regime": "reel", "sector": "services", "tax_id": "bad"})
    assert r.status_code == 201
    new = r.json()
    assert new["tax_id_format_ok"] is False  # TODO(confirm) pattern: warns, never rejects
    tokens = [c for c in admin.get("/api/admin/companies").json()]
    assert len({c["id"] for c in tokens}) == len(tokens)
    assert admin.post("/api/admin/companies", headers=H, json={"display_name": "Nouvelle Demo SARL (fictitious)"}).status_code == 422
    assert acc.get("/api/admin/companies").status_code == 403
    assert client.get("/api/admin/companies").status_code == 403
    p = client.patch("/api/portal/profile", headers=H, json={"contact_person": "Contact Demo", "tax_id": "X"}).json()
    assert p["contact_person"] == "Contact Demo" and p["tax_id"] != "X"  # only the contact can change
    assert admin.get("/api/portal/profile").status_code == 403


@requires_db
def test_settings_are_admin_only_and_human_approval_is_locked(as_role):
    admin = as_role("admin", "test-admin-password")
    client = as_role("dar-yasmine", "test-client-password")
    acc = as_role("comptable", "test-password")
    assert admin.put("/api/admin/settings", headers=H, json={"require_human_validation": False}).status_code == 422
    assert admin.put("/api/admin/settings", headers=H, json={"default_language": "de"}).status_code == 422
    assert acc.put("/api/admin/settings", headers=H, json={"platform_name": "X"}).status_code == 403
    s = admin.put("/api/admin/settings", headers=H, json={"allow_client_self_upload": False}).json()
    assert s["allow_client_self_upload"] is False and s["locked"]["require_human_validation"] is True
    r = client.post("/api/portal/dms/upload", headers=H, data={"folder": "01_juridique"},
                    files=[("files", ("f.pdf", b"%PDF", "application/pdf"))])
    assert r.status_code == 403
    admin.put("/api/admin/settings", headers=H, json={"allow_client_self_upload": True})
    perms = admin.get("/api/admin/permissions").json()
    assert all(v is False for v in perms["agent_or_copilot_approve"].values())
    assert perms["approve_and_send"]["admin"] is False


@requires_db
def test_admin_edits_user_profile(as_role):
    admin = as_role("admin", "test-admin-password")
    assert admin.put("/api/admin/users/comptable", headers=H, json={"full_name": "Comptable Demo", "email": "nope"}).status_code == 422
    assert admin.put("/api/admin/users/comptable", headers=H, json={"full_name": "Comptable Demo"}).status_code == 200
    u = next(x for x in admin.get("/api/admin/users").json() if x["username"] == "comptable")
    assert u["full_name"] == "Comptable Demo" and u["last_login_at"]

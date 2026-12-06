"""Client folders, missing-document requests, messages, monthly workflow and tax calendar, per role."""
import pytest
from fastapi.testclient import TestClient

from app import dms
from tests.conftest import requires_db
from tests.helpers import FakeGateway, clean_invoice, install_llms

H = {"X-Requested-With": "insight-ui"}
PDF = ("files", ("f.pdf", b"%PDF-1.4 demo", "application/pdf"))


@pytest.fixture()
def as_role(monkeypatch, settings_patch, tmp_path):
    from app.main import app
    settings_patch(llm_cache_dir=tmp_path)
    gw = FakeGateway().install(monkeypatch)
    gw.by_name["f.pdf"] = clean_invoice("purchase", "DMS-1")
    gw.by_name["g.pdf"] = clean_invoice("purchase", "DMS-2")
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


def test_folder_validation():
    assert dms.check_folder("02_comptabilite_mensuelle/factures_achat", "2026-11") == (
        "02_comptabilite_mensuelle/factures_achat", "2026-11")
    assert dms.check_folder("01_juridique", "2026-11") == ("01_juridique", None)
    for bad in (("02_comptabilite_mensuelle", "2026-11"), ("02_comptabilite_mensuelle/factures_achat", None),
                ("99_x", None), ("01_juridique/x", None)):
        with pytest.raises(dms.DmsError):
            dms.check_folder(*bad)


def test_calendar_follows_client_profile_and_is_marked_to_confirm():
    from datetime import date
    ribat = dms.obligations({"vat_registered": False}, date(2026, 12, 6))
    yasmine = dms.obligations({"vat_registered": True}, date(2026, 12, 6))
    assert "monthly_declaration" not in {o["key"] for o in ribat}
    assert {"monthly_declaration", "cnss_quarterly", "annual_return"} == {o["key"] for o in yasmine}
    assert all(o["to_confirm"] and o["days_left"] >= 0 for o in yasmine)


@requires_db
def test_upload_into_folder_by_accountant_and_client(as_role):
    acc = as_role("comptable", "test-password")
    client = as_role("dar-yasmine", "test-client-password")
    other = as_role("cafe-ribat", "test-client-password")
    r = acc.post("/api/dms/c-dar-yasmine/upload", headers=H, files=[PDF],
                 data={"folder": "02_comptabilite_mensuelle/factures_achat", "period": "2026-11", "client_visible": "true"})
    assert r.status_code == 201
    r = acc.post("/api/dms/c-dar-yasmine/upload", headers=H, files=[("files", ("g.pdf", b"%PDF firm", "application/pdf"))],
                 data={"folder": "05_etats_financiers", "client_visible": "false", "note": "Projet de bilan"})
    assert r.status_code == 201
    assert acc.post("/api/dms/c-dar-yasmine/upload", headers=H, files=[PDF],
                    data={"folder": "02_comptabilite_mensuelle/factures_achat"}).status_code == 422  # no period
    folder = acc.get("/api/dms/c-dar-yasmine").json()
    mine = {d["filename"]: d for d in folder["documents"]}
    assert mine["f.pdf"]["folder"] == "02_comptabilite_mensuelle/factures_achat" and mine["f.pdf"]["period"] == "2026-11"
    assert mine["g.pdf"]["client_visible"] is False and mine["g.pdf"]["uploaded_by"] == "accountant"
    # the agent read the upload like any request
    assert mine["f.pdf"]["status"] == "present"

    seen = client.get("/api/portal/dms").json()["documents"]
    assert "g.pdf" not in {d["filename"] for d in seen}  # firm-only document hidden
    assert "status" not in seen[0] and "ttc_m" not in seen[0]  # no extraction detail for the client
    hidden = mine["g.pdf"]["id"]
    assert client.get(f"/api/portal/documents/{hidden}/preview").status_code == 404
    assert other.get(f"/api/portal/documents/{mine['f.pdf']['id']}/preview").status_code == 404
    r = client.post("/api/portal/dms/upload", headers=H, files=[PDF], data={"folder": "01_juridique"})
    assert r.status_code == 201
    assert any(d["uploaded_by"] == "client" and d["folder"] == "01_juridique"
               for d in acc.get("/api/dms/c-dar-yasmine").json()["documents"])


@requires_db
def test_roles_cannot_cross(as_role):
    admin = as_role("admin", "test-admin-password")
    client = as_role("dar-yasmine", "test-client-password")
    for path in ("/api/dms/c-dar-yasmine", "/api/dms/calendar", "/api/dms/tree"):
        assert admin.get(path).status_code == 403
        assert client.get(path).status_code == 403
    assert admin.get("/api/portal/dms").status_code == 403
    assert client.put("/api/dms/c-dar-yasmine/workflow", json={"period": "2026-11", "stage": 7}, headers=H).status_code == 403


@requires_db
def test_missing_document_request_goes_through_the_gate(as_role):
    acc = as_role("comptable", "test-password")
    client = as_role("dar-yasmine", "test-client-password")
    r = acc.post("/api/dms/c-dar-yasmine/missing", headers=H, json={
        "label": "Relevé bancaire de novembre", "reason": "rapprochement de la TVA", "deadline": "2026-12-15",
        "folder": "02_comptabilite_mensuelle/releves_bancaires", "period": "2026-11"})
    assert r.status_code == 201
    fid, oid = r.json()["file_id"], r.json()["outbox_id"]
    assert client.get("/api/portal/missing").json() == []  # nothing before approval
    assert client.get("/api/portal/messages").json() == []
    assert acc.post(f"/api/outbox/{oid}/approve", json={}, headers=H).json()["status"] == "sent"
    (m,) = client.get("/api/portal/missing").json()
    assert m["status"] == "pending" and m["deadline"] == "2026-12-15" and m["file_id"] == fid
    (msg,) = client.get("/api/portal/messages").json()
    assert "Relevé bancaire de novembre" in msg["body"]
    assert client.post(f"/api/portal/files/{fid}/documents", headers=H, files=[PDF]).status_code == 201
    doc = next(d for d in acc.get("/api/dms/c-dar-yasmine").json()["documents"] if d["file_id"] == fid)
    assert doc["folder"] == "02_comptabilite_mensuelle/releves_bancaires" and doc["period"] == "2026-11"
    assert client.get("/api/portal/missing").json()[0]["status"] == "received"


@requires_db
def test_workflow_and_calendar(as_role):
    acc = as_role("comptable", "test-password")
    client = as_role("dar-yasmine", "test-client-password")
    assert acc.put("/api/dms/c-dar-yasmine/workflow", json={"period": "2026-11", "stage": 4}, headers=H).status_code == 200
    assert acc.put("/api/dms/c-dar-yasmine/workflow", json={"period": "2026-11", "stage": 9}, headers=H).status_code == 422
    assert client.get("/api/portal/workflow").json()[0] == {**client.get("/api/portal/workflow").json()[0],
                                                           "period": "2026-11", "stage": 4}
    cal = {c["client_id"]: c for c in acc.get("/api/dms/calendar").json()}
    assert "monthly_declaration" not in {o["key"] for o in cal["c-cafe-ribat"]["obligations"]}
    assert client.get("/api/portal/calendar").status_code == 200

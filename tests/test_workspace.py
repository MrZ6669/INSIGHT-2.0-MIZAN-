"""The team's front reads one snapshot per role. Each role sees only what it may see."""
import pytest
from fastapi.testclient import TestClient

from app import workspace
from tests.conftest import requires_db
from tests.helpers import FakeGateway, clean_invoice, install_llms

H = {"X-Requested-With": "insight-ui"}


def test_totals_are_computed_in_millimes():
    t = workspace.compute_totals([{"qty": 3, "unitPriceHt": 10.333, "discountPct": 10, "tvaRate": 19}], 1)
    assert t == {"ht_m": 27899, "tva_m": 5301, "timbre_m": 1000, "ttc_m": 34200}


@pytest.fixture()
def login(monkeypatch, settings_patch, tmp_path):
    from app.main import app
    settings_patch(llm_cache_dir=tmp_path)
    gw = FakeGateway().install(monkeypatch)
    gw.by_name["f.pdf"] = clean_invoice("purchase", "WS-1")
    install_llms(monkeypatch, classification={"type": "invoice_to_record", "language": "fr", "urgency": "normal",
                                              "needs": []})
    opened = []

    def go(username, password):
        c = TestClient(app)
        c.__enter__()
        opened.append(c)
        assert c.post("/api/auth/login", json={"username": username, "password": password}, headers=H).status_code == 200
        return c
    yield go
    for c in opened:
        c.__exit__(None, None, None)


@requires_db
def test_snapshots_are_scoped_by_role(login):
    client = login("dar-yasmine", "test-client-password")
    acc = login("comptable", "test-password")
    admin = login("admin", "test-admin-password")
    client.post("/api/portal/requests", headers=H, data={"text": "Bonjour, facture jointe"},
                files=[("files", ("f.pdf", b"%PDF", "application/pdf"))])
    a = acc.get("/api/workspace").json()
    assert a["role"] == "accountant" and any(v["status"] == "pending" for v in a["validations"])
    assert len(a["monthlyFinancial"]) == 12
    c = client.get("/api/workspace").json()
    assert {x["id"] for x in c["clientCompanies"]} == {"c-dar-yasmine"}
    assert all(r["status"] != "waiting_validation" and r["suggestedResponse"] == "" for r in c["clientRequests"])
    assert c["validations"] == [] and c["anomalies"] == [] and c["activityLogs"] == []
    # Neutral progress only: never the "error" verdict or a reason, never an amount.
    assert all(d["status"] in ("analyzed", "processing", "needs_review") and d["amountTnd"] is None
               and d["summary"] == "" for d in c["documents"])
    ad = admin.get("/api/workspace").json()
    assert ad["clientRequests"] == [] and ad["documents"] == [] and len(ad["platformActivity"]) == 6


@requires_db
def test_invoicing_records_belong_to_the_client(login):
    client = login("dar-yasmine", "test-client-password")
    acc = login("comptable", "test-password")
    inv = {"id": "inv-ws-test", "status": "sent", "items": [{"qty": 2, "unitPriceHt": 100, "discountPct": 0,
                                                             "tvaRate": 19}], "timbreFiscal": 1, "totalTtc": 1,
           "clientId": "c-cafe-ribat", "dueDate": "2999-01-01"}
    r = client.put("/api/workspace/records/invoice", headers=H, json={"data": inv}).json()
    assert r["clientId"] == "c-dar-yasmine" and r["totalTtc"] == 239.0 and r["remainingBalance"] == 239.0
    client.put("/api/workspace/records/payment", headers=H, json={"data": {
        "id": "pay-ws-test", "invoiceId": "inv-ws-test", "amountTnd": 239}})
    got = next(i for i in client.get("/api/workspace").json()["salesInvoices"] if i["id"] == "inv-ws-test")
    assert got["status"] == "paid" and got["remainingBalance"] == 0
    assert acc.put("/api/workspace/records/invoice", headers=H, json={"data": {**inv, "totalTtc": 5,
                   "accountantReviewed": True, "clientId": "c-dar-yasmine"}}).json()["totalTtc"] == 239.0
    assert acc.put("/api/workspace/records/quote", headers=H, json={"data": {"clientId": "c-dar-yasmine"}}).status_code == 403
    assert client.put("/api/workspace/records/task", headers=H, json={"data": {}}).status_code == 403
    assert client.delete("/api/workspace/records/invoice/inv-ws-test", headers=H).status_code == 403


@requires_db
def test_firm_message_goes_through_the_gate(login):
    acc = login("comptable", "test-password")
    client = login("dar-yasmine", "test-client-password")
    r = acc.post("/api/workspace/messages", headers=H, json={"client_id": "c-dar-yasmine", "body": "Bonjour test"})
    assert r.status_code == 201
    msgs = client.get("/api/workspace").json()["clientMessages"]
    assert any(m["senderRole"] == "accountant" and m["content"] == "Bonjour test" for m in msgs)
    assert client.post("/api/workspace/messages", headers=H, json={"client_id": "c-dar-yasmine", "body": "x"}).status_code == 403

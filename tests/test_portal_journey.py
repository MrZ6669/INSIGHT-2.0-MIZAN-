"""The full client journey through the HTTP API, as described in the pitch:
portal request -> agent -> reminder approved -> "Documents requested" -> client uploads -> re-check ->
reply approved -> client sees it, file Done. The client never sees a draft before approval."""
import pytest
from fastapi.testclient import TestClient

from app.agent import orchestrator
from tests.conftest import requires_db
from tests.helpers import FakeGateway, clean_invoice, install_llms

H = {"X-Requested-With": "insight-ui"}


@pytest.fixture()
def sessions():
    from app.main import app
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


def _pending(acc, file_id):
    return [o for o in acc.get("/api/outbox").json() if o["file_id"] == file_id]


@requires_db
def test_client_journey_from_portal_to_done(sessions, monkeypatch, settings_patch, tmp_path):
    settings_patch(llm_cache_dir=tmp_path)
    gw = FakeGateway().install(monkeypatch)
    gw.by_name["flou.jpg"] = {"source_format": "photo", "kind": "other", "status": "unreadable",
                              "ocr_confidence": 0.31, "reason": "OCR confidence 0.31 below 0.8",
                              "invoice": None, "text_masked": ""}
    gw.by_name["nette.jpg"] = clean_invoice("purchase", "BM-7781")
    install_llms(monkeypatch, classification={"type": "invoice_to_record", "language": "darija",
                                              "urgency": "normal", "needs": []})
    client = sessions("pixel-print", "test-client-password")
    acc = sessions("comptable", "test-password")

    # 1. Receives it: the client sends a Darija request with a blurry photo from the portal.
    r = client.post("/api/portal/requests", headers=H, data={"text": "3aslema, ba3athtelkom factura"},
                    files=[("files", ("flou.jpg", b"\xff\xd8\xff", "image/jpeg"))])
    assert r.status_code == 201
    fid = r.json()["file_id"]

    # 2-4. The agent understood it and drafted a reminder; the client sees nothing until approval.
    (reminder,) = _pending(acc, fid)
    assert reminder["kind"] == "reminder"
    mine = client.get(f"/api/portal/files/{fid}").json()
    assert mine["status"] == "in_progress" and mine["messages"] == []

    # The accountant approves the reminder -> the client sees "Documents requested" and the message.
    assert acc.post(f"/api/outbox/{reminder['id']}/approve", json={}, headers=H).json()["status"] == "sent"
    mine = client.get(f"/api/portal/files/{fid}").json()
    assert mine["status"] == "waiting_for_you" and len(mine["messages"]) == 1

    # The client uploads a clear photo -> the agent reads, checks and drafts the final reply.
    r = client.post(f"/api/portal/files/{fid}/documents", headers=H,
                    files=[("files", ("nette.jpg", b"\xff\xd8\xffclean", "image/jpeg"))])
    assert r.status_code == 201
    assert orchestrator.file_state(fid) == "WAITING_VALIDATION"
    (reply,) = _pending(acc, fid)
    assert reply["kind"] == "client_message"
    detail = acc.get(f"/api/files/{fid}").json()
    assert any(i["number"] == "BM-7781" for i in detail["invoices"])  # extracted data for the approval screen
    assert len(client.get(f"/api/portal/files/{fid}").json()["messages"]) == 1  # draft still invisible

    # 5. Delivers and tracks: approved -> visible in the portal, file Done, every step in the log.
    acc.post(f"/api/outbox/{reply['id']}/approve", json={}, headers=H)
    mine = client.get(f"/api/portal/files/{fid}").json()
    assert mine["status"] == "done" and len(mine["messages"]) == 2
    actions = {e["action"] for e in acc.get(f"/api/audit?file_id={fid}&limit=200").json()}
    assert {"request.received", "document.received", "outbox.proposed", "outbox.approved", "outbox.sent"} <= actions

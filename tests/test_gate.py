"""Approval gate: nothing is sent without an accountant; refusals are logged; copilot cannot approve."""
import pytest

from app.agent import orchestrator
from app.audit.log import recent
from app.outbox import gate
from tests.conftest import requires_db
from tests.helpers import FakeGateway, clean_invoice, install_llms

pytestmark = requires_db
VAT = {"type": "vat_monthly", "language": "fr", "urgency": "normal", "needs": []}


@pytest.fixture()
def pending_file(monkeypatch, settings_patch, tmp_path):
    settings_patch(llm_cache_dir=tmp_path)
    gw = FakeGateway().install(monkeypatch)
    gw.by_name["vente.xml"] = clean_invoice("sales", "S-1", "[CLIENT_2]")
    gw.by_name["achat.pdf"] = clean_invoice("purchase", "P-1")
    install_llms(monkeypatch, classification=VAT)
    fid = orchestrator.intake("TVA de novembre", client_id="c-atlas-textile", channel="form", sender_ref=None,
                              actor_id="comptable", attachments=[("vente.xml", b"<x/>"), ("achat.pdf", b"%PDF")])
    orchestrator.process(fid, "TVA de novembre")
    assert orchestrator.file_state(fid) == "WAITING_VALIDATION"
    items = [i for i in gate_items(fid)]
    return fid, items[0]


def gate_items(fid):
    from sqlalchemy import text

    from app import db
    with db.engine().connect() as conn:
        return [r[0] for r in conn.execute(text("SELECT id FROM outbox WHERE file_id = :f"), {"f": fid})]


def test_direct_send_is_refused_and_logged(pending_file):
    fid, item = pending_file
    with pytest.raises(gate.GateError):
        gate.send(item, actor="agent")
    last = recent(limit=1, file_id=fid)[0]
    assert (last["action"], last["result"]) == ("outbox.send", "blocked")
    assert gate.get(item)["status"] == "pending_approval"


def test_copilot_or_agent_cannot_approve_without_user(pending_file):
    _, item = pending_file
    for user in (None, ""):
        with pytest.raises(gate.GateError):
            gate.approve(item, user)
    assert gate.get(item)["status"] == "pending_approval"


def test_approve_sends_and_closes(pending_file):
    fid, item = pending_file
    out = gate.approve(item, "comptable")
    assert out["status"] == "sent" and out["approved_by"] == "comptable"
    assert orchestrator.file_state(fid) == "DONE"
    with pytest.raises(gate.GateError):
        gate.approve(item, "comptable")  # cannot approve twice


def test_edit_then_approve_marks_edited(pending_file):
    fid, item = pending_file
    out = gate.approve(item, "comptable", body="Texte corrigé par le comptable.")
    assert out["edited"] and out["payload"]["body"] == "Texte corrigé par le comptable."


def test_reject_requires_reason(pending_file):
    fid, item = pending_file
    with pytest.raises(ValueError):
        gate.reject(item, "comptable", "  ")
    gate.reject(item, "comptable", "Ton trop sec")
    assert gate.get(item)["status"] == "rejected"
    assert orchestrator.file_state(fid) == "REJECTED"
    with pytest.raises(gate.GateError):
        gate.send(item)


def test_no_gate_function_in_agent_tools():
    """The agent/copilot modules must not import approve/reject/send."""
    import pathlib
    for path in pathlib.Path("app/agent").glob("*.py"):
        src = path.read_text(encoding="utf-8")
        assert "gate.approve" not in src and "gate.send" not in src and "gate.reject" not in src, path

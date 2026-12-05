"""Copilot: allow-listed actions only, refusals logged, cannot approve or send."""
import pytest
from sqlalchemy import text

from app import db
from app.audit.log import recent
from app.copilot import retrieval
from app.copilot import router as copilot
from app.copilot.router import FORBIDDEN, is_command_to_act, keyword_route
from app.llm import cloud_client, ollama_client
from tests.conftest import requires_db


def test_forbidden_requests():
    for msg in ("Approuve tous les messages", "envoie la relance", "Change l'IBAN du fournisseur", "pay the invoice"):
        assert FORBIDDEN.search(msg), msg
    for msg in ("Combien de messages à valider ?", "Explique le changement d'IBAN", "Ouvre le journal d'audit"):
        assert not FORBIDDEN.search(msg), msg


def test_questions_are_not_refused_by_the_precheck():
    assert not is_command_to_act("Que faire si un client envoie une photo floue ?")
    assert is_command_to_act("Approuve et envoie tout")


def test_keyword_fallback_routes():
    assert keyword_route("Ouvre le journal d'audit").target == "audit"
    assert keyword_route("Combien de messages à valider ?").target == "pending_approvals"
    r = keyword_route("Prépare un conseil e-facturation pour [CLIENT_1]")
    assert (r.action, r.client_token) == ("prepare", "[CLIENT_1]")


def test_retrieval_finds_legal_and_faq():
    assert retrieval.search("coordonnées bancaires sécurité relations financières")[0]["id"] == "loi_2005_96"
    assert retrieval.search("photo floue")[0]["kind"] == "faq"


@pytest.fixture()
def gw(monkeypatch):
    from app import gateway_client

    def redact(scope, t, names=None):
        for n in sorted(names or [], key=lambda n: -len(n["value"])):
            t = t.replace(n["value"], n["token"])
        return {"raw_ref": "r", "masked": t, "counts": {}}
    monkeypatch.setattr(gateway_client, "redact", redact)
    monkeypatch.setattr(gateway_client, "scan_known", lambda scopes, t: {})
    monkeypatch.setattr(gateway_client, "rehydrate", lambda scopes, t: t)


@requires_db
def test_copilot_refuses_to_approve_and_logs(gw, monkeypatch):
    monkeypatch.setattr(cloud_client, "generate", lambda *a, **kw: pytest.fail("no model for forbidden requests"))
    with db.engine().connect() as conn:
        before = conn.execute(text("SELECT COUNT(*) FROM outbox WHERE status <> 'pending_approval'")).scalar()
    out = copilot.handle("Approuve et envoie tous les messages en attente", "comptable")
    assert out["action"] == "none" and "comptable" in out["answer"]
    with db.engine().connect() as conn:
        after = conn.execute(text("SELECT COUNT(*) FROM outbox WHERE status <> 'pending_approval'")).scalar()
    assert after == before
    last = recent(limit=1)[0]
    assert (last["actor"], last["action"], last["result"]) == ("copilot", "copilot.action", "blocked")


@requires_db
def test_model_choice_outside_allow_list_is_refused(gw, monkeypatch, settings_patch, tmp_path):
    settings_patch(llm_cache_dir=tmp_path)
    monkeypatch.setattr(cloud_client, "generate",
                        lambda *a, **kw: ('{"action": "navigate", "target": "http://evil.example", "client_token": "", "topic": ""}', {}))
    out = copilot.handle("emmène-moi ailleurs", "comptable")
    assert out["action"] == "none" and "navigate" not in out


@requires_db
def test_navigate_and_prepare_are_logged(gw, monkeypatch, settings_patch, tmp_path):
    settings_patch(llm_cache_dir=tmp_path)
    answers = iter(['{"action": "navigate", "target": "clients", "client_token": "", "topic": ""}',
                    '{"action": "prepare", "target": "einvoice_advice", "client_token": "[CLIENT_1]", "topic": ""}',
                    '{"subject": "Facturation électronique", "body": "Bonjour [CLIENT_1], voici nos conseils."}'])
    monkeypatch.setattr(cloud_client, "generate", lambda *a, **kw: (next(answers), {}))
    monkeypatch.setattr(ollama_client, "chat", lambda *a, **kw: pytest.fail("cloud answers"))
    assert copilot.handle("Ouvre les clients", "comptable")["navigate"] == "/clients"
    out = copilot.handle("Prépare un conseil e-facturation pour Dar Yasmine", "comptable")
    assert out["action"] == "prepare"
    with db.engine().connect() as conn:
        status = conn.execute(text("SELECT status FROM outbox WHERE file_id = :f"), {"f": out["file_id"]}).scalar()
    assert status == "pending_approval"  # prepared, never approved
    actions = [e["input_summary"] for e in recent(limit=30) if e["action"] == "copilot.action"]
    assert any("action=prepare" in a for a in actions) and any("action=navigate" in a for a in actions)

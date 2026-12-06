"""Copilot: allow-listed actions only, refusals logged, cannot approve or send."""
import pytest
from sqlalchemy import text

from app import db
from app.audit.log import recent
from app.copilot import retrieval
from app.copilot import router as copilot
from app.copilot.router import FORBIDDEN, is_command_to_act, keyword_route
from app.llm import cloud_client, ollama_client
from app.api.auth import User
from tests.conftest import requires_db

ACC = User("comptable", "accountant", None, "fr")
CLIENT = User("dar-yasmine", "client", "c-dar-yasmine", "ar")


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
    out = copilot.handle("Approuve et envoie tous les messages en attente", ACC)
    assert out["action"] == "none" and "décision humaine" in out["answer"]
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
    out = copilot.handle("emmène-moi ailleurs", ACC)
    # Never followed; the unplaced message falls back to a knowledge-base answer, never to an action.
    assert out["action"] in ("none", "explain") and "navigate" not in out and "evil" not in str(out)


@requires_db
def test_navigate_and_prepare_are_logged(gw, monkeypatch, settings_patch, tmp_path):
    settings_patch(llm_cache_dir=tmp_path)
    answers = iter(['{"action": "navigate", "target": "clients", "client_token": "", "topic": ""}',
                    '{"action": "prepare", "target": "einvoice_advice", "client_token": "[CLIENT_1]", "topic": ""}',
                    '{"subject": "Facturation électronique", "body": "Bonjour [CLIENT_1], voici nos conseils."}'])
    monkeypatch.setattr(cloud_client, "generate", lambda *a, **kw: (next(answers), {}))
    monkeypatch.setattr(ollama_client, "chat", lambda *a, **kw: pytest.fail("cloud answers"))
    assert copilot.handle("Ouvre les clients", ACC)["navigate"] == "/client-files"
    out = copilot.handle("Prépare un conseil e-facturation pour Dar Yasmine", ACC)
    assert out["action"] == "prepare"
    with db.engine().connect() as conn:
        status = conn.execute(text("SELECT status FROM outbox WHERE file_id = :f"), {"f": out["file_id"]}).scalar()
    assert status == "pending_approval"  # prepared, never approved
    actions = [e["input_summary"] for e in recent(limit=30) if e["action"] == "copilot.action"]
    assert any("action=prepare" in a for a in actions) and any("action=navigate" in a for a in actions)


def test_arabic_and_english_commands_are_refused_questions_are_not():
    for msg in ("صادق على كل الرسائل", "أرسل الرسالة للحريف", "غيّر الحساب البنكي للمزود", "Send all messages now"):
        assert is_command_to_act(msg), msg
    for msg in ("كيف أصادق على رسالة؟", "متى صدر القانون؟", "How do I approve a message?"):
        assert not is_command_to_act(msg), msg


def test_client_corpus_has_no_aml_or_security_entries():
    ids = {d["id"] for d in retrieval.corpus("client", "ar")}
    assert "aml_2015_26" not in ids and "security_policy" not in ids and "lf2026_art53" in ids
    assert not any("note interne" in d["title"].lower() for d in retrieval.corpus("client", "fr"))
    assert retrieval.search("photo floue facture", role="client", lang="fr")[0]["kind"] == "faq"
    assert retrieval.search("صورة فاتورة", role="client", lang="ar")[0]["kind"] == "faq"


def test_keyword_fallback_per_role():
    assert keyword_route("Ouvre les utilisateurs", "client").action == "explain"  # not a client screen
    assert keyword_route("افتح طلب جديد", "client").target == "new_request"
    assert keyword_route("How many files are waiting?", "client").target == "waiting_for_me"
    assert keyword_route("Open users", "admin").target == "users"


@requires_db
def test_client_copilot_cannot_use_accountant_actions(gw, monkeypatch, settings_patch, tmp_path):
    settings_patch(llm_cache_dir=tmp_path)
    monkeypatch.setattr(cloud_client, "generate", lambda *a, **kw: (
        '{"action": "query", "target": "pending_approvals", "client_token": "", "topic": ""}', {}))
    out = copilot.handle("كم رسالة في الانتظار؟", CLIENT)
    # The accountant query is never run: the question is answered from the client's own files, in Arabic.
    assert out["action"] == "query" and "في انتظار وثيقة منك" in out["answer"]
    assert "pending_approvals" not in recent(limit=1)[0]["input_summary"]


@requires_db
def test_client_query_counts_only_own_files(gw, monkeypatch, settings_patch, tmp_path):
    settings_patch(llm_cache_dir=tmp_path)
    monkeypatch.setattr(cloud_client, "generate", lambda *a, **kw: (
        '{"action": "query", "target": "my_files", "client_token": "", "topic": ""}', {}))
    out = copilot.handle("What about my files?", CLIENT, "en")
    assert out["action"] == "query" and out["answer"].startswith("Your files:")


def test_client_keyword_routes():
    assert keyword_route("Quels documents dois-je envoyer ?", "client").target == "missing_docs"
    assert keyword_route("Quelle est ma prochaine échéance fiscale ?", "client").target == "next_deadline"
    assert keyword_route("Où en est mon dossier ?", "client").target == "my_files"
    assert keyword_route("Envoie le virement", "client").action == "none"  # an order, not a question


@requires_db
def test_client_questions_are_answered_not_refused(gw, monkeypatch, settings_patch, tmp_path):
    settings_patch(llm_cache_dir=tmp_path)
    # The model returns nothing usable: the keyword router answers, with the client's own data only.
    monkeypatch.setattr(cloud_client, "generate", lambda *a, **kw: ('{"action": "none"}', {}))
    monkeypatch.setattr(ollama_client, "chat", lambda *a, **kw: ('{"action": "none"}', {}))
    fr = User("dar-yasmine", "client", "c-dar-yasmine", "fr")
    for q in ("Quels documents dois-je envoyer ?", "Quelle est ma prochaine échéance fiscale ?", "Où en est mon dossier ?"):
        out = copilot.handle(q, fr, "fr")
        assert out["action"] == "query" and "décision humaine" not in out["answer"], (q, out)
    assert "Prochaine échéance" in copilot.handle("Quelle est ma prochaine échéance ?", fr, "fr")["answer"]


def test_copilot_routes_cover_each_dashboard_but_never_settings():
    from app.copilot.router import ALLOWED
    for role, a in ALLOWED.items():
        assert not any("settings" in r or "parametre" in r for r in a["navigate"].values()), role
    assert keyword_route("Ouvre le rapprochement bancaire").target == "reconciliation"
    assert keyword_route("Affiche les messages", "client").target == "messages"
    assert keyword_route("Quelle est ma trésorerie prévue ?", "client").target == "cashflow"
    assert keyword_route("Quelles échéances sont à risque ?").target == "deadlines"


@requires_db
def test_copilot_refuses_to_open_settings(gw, monkeypatch):
    monkeypatch.setattr(cloud_client, "generate", lambda *a, **kw: pytest.fail("no model for settings"))
    out = copilot.handle("Ouvre les paramètres", ACC, "fr")
    assert out["action"] == "none" and "paramètres" in out["answer"] and "navigate" not in out

"""Router: SENSITIVE never goes to the cloud; local down -> NEEDS_HUMAN; leaks are blocked and re-routed."""
import json

import pytest
from pydantic import BaseModel

from app.agent import orchestrator
from app.audit.log import recent
from app.llm import cloud_client, ollama_client, router
from app.llm.router import Task
from tests.conftest import requires_db

pytestmark = requires_db
GOOD = json.dumps({"type": "vat_monthly", "language": "fr", "urgency": "normal", "needs": ["TVA"]})


class Echo(BaseModel):
    answer: str


@pytest.fixture()
def calls(monkeypatch):
    seen = {"local": 0, "cloud": 0, "cloud_payloads": []}

    def fake_local(system, user, schema, **kw):
        seen["local"] += 1
        return (GOOD if "type" in schema.get("properties", {}) else '{"answer": "local"}'), {}

    def fake_cloud(system, user, schema, **kw):
        seen["cloud"] += 1
        seen["cloud_payloads"].append(user)
        return '{"answer": "cloud"}', {}

    monkeypatch.setattr(ollama_client, "chat", fake_local)
    monkeypatch.setattr(cloud_client, "generate", fake_cloud)
    return seen


@pytest.fixture(autouse=True)
def no_gateway(monkeypatch):
    """The gateway is not reachable from host tests: its vault scan reports nothing."""
    from app import gateway_client
    monkeypatch.setattr(gateway_client, "scan_known", lambda scopes, text: {})


@pytest.fixture()
def masked_task(monkeypatch, tmp_path, settings_patch):
    monkeypatch.setitem(router.TASKS, "echo_masked", Task("echo_masked", "MASKED", "cloud", Echo))
    monkeypatch.setattr(router, "system_prompt", lambda name: "Return JSON.")
    settings_patch(llm_cache_dir=tmp_path)


def test_unknown_task_raises():
    with pytest.raises(router.UnknownTask):
        router.run("not_a_task", "x")


def test_sensitive_task_never_goes_to_cloud(calls, settings_patch):
    settings_patch(llm_mode="hybrid")
    out = router.run("classify_request", "<document>TVA du mois</document>")
    assert out.type == "vat_monthly"
    assert calls["cloud"] == 0 and calls["local"] == 1
    last = recent(limit=1)[0]
    assert (last["action"], last["data_class"], last["target"]) == ("llm.call", "SENSITIVE", "local")


def test_every_registered_sensitive_task_targets_local():
    for task in router.TASKS.values():
        if task.data_class == "SENSITIVE":
            assert router.choose_target(task) == "local"


def test_local_down_sends_file_to_needs_human(monkeypatch):
    from app import gateway_client
    monkeypatch.setattr(gateway_client, "redact",
                        lambda scope, t, names: {"raw_ref": "r-1", "masked": t, "counts": {}})

    def down(*a, **kw):
        raise ollama_client.LocalModelUnavailable("connect")
    monkeypatch.setattr(ollama_client, "chat", down)
    monkeypatch.setattr(cloud_client, "generate", lambda *a, **kw: pytest.fail("cloud must not be called"))
    file_id = orchestrator.intake("Bonjour, TVA de novembre svp", client_id=None, channel="form",
                                  sender_ref=None, actor_id="comptable")
    orchestrator.process(file_id, "Bonjour, TVA de novembre svp")
    assert orchestrator.file_state(file_id) == "NEEDS_HUMAN"


def test_leak_in_masked_payload_is_blocked_and_rerouted(calls, masked_task):
    out = router.run("echo_masked", "Virement vers TN59 1000 6035 1835 9847 8831 svp", file_id="f-leak")
    assert out.answer == "local" and calls["cloud"] == 0
    actions = [e["action"] for e in recent(limit=5, file_id="f-leak")]
    assert "leak.blocked" in actions


def test_clean_masked_payload_goes_to_cloud(calls, masked_task):
    out = router.run("echo_masked", "Le client [CLIENT_1] a payé sur [IBAN_1].")
    assert out.answer == "cloud" and calls["cloud"] == 1


def test_known_value_is_blocked(calls, masked_task):
    router.run("echo_masked", "Merci Dar Yasmine pour votre envoi", known_values=("Dar Yasmine",))
    assert calls["cloud"] == 0


def test_local_only_mode_keeps_masked_local(calls, masked_task, settings_patch):
    settings_patch(llm_mode="local_only")
    assert router.run("echo_masked", "[CLIENT_1]").answer == "local"
    assert calls["cloud"] == 0


def test_invalid_json_retried_then_raises(monkeypatch):
    monkeypatch.setattr(ollama_client, "chat", lambda *a, **kw: ('{"type": "nope"}', {}))
    with pytest.raises(router.InvalidOutput):
        router.run("classify_request", "<document>x</document>")


def test_cloud_client_refuses_sensitive():
    with pytest.raises(cloud_client.SensitiveDataRefused):
        cloud_client.generate("s", "u", {}, data_class="SENSITIVE")


def test_vault_value_found_by_gateway_blocks_cloud(calls, masked_task, monkeypatch):
    from app import gateway_client
    monkeypatch.setattr(gateway_client, "scan_known", lambda scopes, text: {"SUPPLIER": 1})
    assert router.run("echo_masked", "texte", file_id="f-vault").answer == "local"
    assert calls["cloud"] == 0


def test_gateway_down_blocks_cloud(calls, masked_task, monkeypatch):
    from app import gateway_client

    def down(scopes, text):
        raise gateway_client.GatewayUnavailable("x")
    monkeypatch.setattr(gateway_client, "scan_known", down)
    assert router.run("echo_masked", "texte").answer == "local"


def test_daily_quota_pauses_cloud_calls(monkeypatch, settings_patch):
    """A per-day 429 stops further cloud calls until retryDelay: no wasted network round trips."""
    from google import genai
    from google.genai import errors

    from app.llm import cloud_client
    settings_patch(gemini_api_key="k", gemini_model="gemini-test")
    calls = []

    class Models:
        def generate_content(self, **kw):
            calls.append(1)
            raise errors.APIError(429, {"error": {"code": 429, "status": "RESOURCE_EXHAUSTED", "details": [
                {"violations": [{"quotaId": "GenerateRequestsPerDayPerProjectPerModel-FreeTier"}]},
                {"retryDelay": "120s"}]}})

    class Client:
        def __init__(self, **kw):
            self.models = Models()
    monkeypatch.setattr(genai, "Client", Client)
    monkeypatch.setattr(cloud_client.time, "sleep", lambda s: None)
    cloud_client.reset_pause()
    try:
        with pytest.raises(cloud_client.CloudUnavailable, match="daily_quota"):
            cloud_client.generate("s", "u", {}, data_class="MASKED")
        assert 115 <= cloud_client.pause_remaining() <= 120
        with pytest.raises(cloud_client.CloudUnavailable, match="quota_paused"):
            cloud_client.generate("s", "u", {}, data_class="MASKED")
        assert len(calls) == 1  # no retry, and no call while paused
    finally:
        cloud_client.reset_pause()

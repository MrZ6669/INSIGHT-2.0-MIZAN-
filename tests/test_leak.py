"""No identifier in any cloud payload; a suspicion word in a client draft is blocked."""
import pytest
from sqlalchemy import text

from app import db
from app.agent import drafting, orchestrator
from app.llm import leak_scanner
from tests.conftest import requires_db
from tests.helpers import FakeGateway, clean_invoice, install_llms

VAT = {"type": "vat_monthly", "language": "fr", "urgency": "normal", "needs": []}


def test_suspicion_words_detected_in_fr_and_ar():
    assert drafting.suspicion_hits("Nous avons un soupçon de fraude")
    assert drafting.suspicion_hits("هناك شبهة تبييض الأموال")
    assert not drafting.suspicion_hits("Merci pour vos factures de novembre.")


@requires_db
def test_cloud_payloads_contain_no_identifiers(monkeypatch, settings_patch, tmp_path):
    settings_patch(llm_cache_dir=tmp_path)
    gw = FakeGateway().install(monkeypatch)
    gw.by_name["achat.pdf"] = clean_invoice()
    sent = install_llms(monkeypatch, classification=VAT)
    raw = "TVA novembre. IBAN TN59 1000 6035 1835 9847 8831, tel 98 123 456, compta@atlas.example.com"
    # The fake gateway does not mask, so the real redaction is applied to the request text here.
    from shared.patterns import find_identifiers

    def mask(scope, t, names=None):
        for kind, s, e in reversed(find_identifiers(t)):
            t = t[:s] + f"[{kind}_1]" + t[e:]
        return {"raw_ref": "r", "masked": t, "counts": {}}
    monkeypatch.setattr("app.gateway_client.redact", mask)
    fid = orchestrator.intake(raw, client_id="c-atlas-textile", channel="form", sender_ref=None,
                              actor_id="comptable", attachments=[("achat.pdf", b"%PDF")])
    orchestrator.process(fid, raw)
    assert sent, "the cloud should have been used for drafting"
    for payload in sent:
        assert leak_scanner.scan(payload) == [], payload
    with db.engine().connect() as conn:
        stored = [r[0] for r in conn.execute(text("SELECT payload FROM cloud_payloads WHERE file_id = :f"), {"f": fid})]
    assert stored and all(leak_scanner.scan(p) == [] for p in stored)


@requires_db
def test_suspicion_word_in_draft_is_blocked_then_needs_human(monkeypatch, settings_patch, tmp_path):
    settings_patch(llm_cache_dir=tmp_path)
    gw = FakeGateway().install(monkeypatch)
    gw.by_name["achat.pdf"] = clean_invoice()
    install_llms(monkeypatch, classification=VAT, draft_body="Nous suspectons une fraude sur votre facture.")
    fid = orchestrator.intake("TVA", client_id="c-atlas-textile", channel="form", sender_ref=None,
                              actor_id="comptable", attachments=[("achat.pdf", b"%PDF")])
    orchestrator.process(fid, "TVA")
    assert orchestrator.file_state(fid) == "NEEDS_HUMAN"
    with db.engine().connect() as conn:
        n = conn.execute(text("SELECT COUNT(*) FROM outbox WHERE file_id = :f"), {"f": fid}).scalar()
    assert n == 0


@pytest.mark.parametrize("draft", ["Bonjour, votre dossier est en cours.", "شكرا، الملف قيد الإعداد"])
def test_clean_drafts_pass(draft):
    assert drafting.suspicion_hits(draft) == []


def test_echo_draft_detected():
    req = "3aslema, ba3athtelkom taswira mta3 factura el boulangerie, nheb tsajlouha. ya3tikom sa7a"
    assert drafting.is_echo("Assalamou alaykoum, 3aslema ba3athtel taswira mta3 factura el boulangerie nheb "
                            "tsajlouha. Ya3tikom sa7a.", req)
    assert not drafting.is_echo("3aslema, wselna el factura w sajjelneha. Ya3tik sa7a, Le cabinet", req)

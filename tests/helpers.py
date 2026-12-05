"""Shared fakes for tests: a gateway that keeps everything in memory, and scripted LLM clients."""
import hashlib
import json
import uuid

from app import gateway_client
from app.llm import cloud_client, ollama_client


class FakeGateway:
    """In-memory gateway: documents are given pre-extracted results."""

    def __init__(self):
        self.extract_results: dict[str, dict] = {}
        self.by_name: dict[str, dict] = {}

    def install(self, monkeypatch):
        monkeypatch.setattr(gateway_client, "redact",
                            lambda scope, text, names=None: {"raw_ref": str(uuid.uuid4()), "masked": text, "counts": {}})
        monkeypatch.setattr(gateway_client, "store_document", self.store)
        monkeypatch.setattr(gateway_client, "extract", lambda ref, names: self.extract_results[ref])
        monkeypatch.setattr(gateway_client, "rehydrate", lambda scopes, text: text.replace("[CLIENT_2]", "Atlas"))
        monkeypatch.setattr(gateway_client, "scan_known", lambda scopes, text: {})
        return self

    def store(self, scope, filename, data):
        ref = str(uuid.uuid4())
        self.extract_results[ref] = self.by_name[filename]
        return {"raw_ref": ref, "sha256": hashlib.sha256(data).hexdigest(), "size": len(data), "ext": ".pdf"}


def clean_invoice(direction="purchase", number="F-1", seller="[SUPPLIER_1]"):
    return {"source_format": "pdf_text", "kind": "invoice", "status": "present", "ocr_confidence": None,
            "reason": None, "text_masked": "FACTURE",
            "invoice": {"direction": direction, "number": number, "date": "2026-11-10",
                        "lines": [{"label": "x", "qty": 1, "unit_ht_m": 100_000, "vat_rate": 19}],
                        "ht_m": 100_000, "vat_m": 19_000, "timbre_m": 1000, "ttc_m": 120_000,
                        "seller_token": seller, "buyer_token": "[CLIENT_2]", "seller_tax_id_token": "[MF_1]",
                        "seller_tax_id_present": True, "seller_tax_id_format_ok": True, "iban_token": "[IBAN_1]"}}


def install_llms(monkeypatch, *, classification, draft_body="Bonjour [CLIENT_2], nous avons bien reçu vos factures."):
    sent = []

    def local(system, user, schema, **kw):
        props = schema.get("properties", {})
        if "type" in props:
            return json.dumps(classification), {}
        if "lines" in props:
            return json.dumps({"lines": ["Résumé local"]}), {}
        return json.dumps({"subject": "Votre demande", "body": draft_body}), {}

    def cloud(system, user, schema, **kw):
        sent.append(user)
        return local(system, user, schema)

    monkeypatch.setattr(ollama_client, "chat", local)
    monkeypatch.setattr(cloud_client, "generate", cloud)
    return sent

"""Required-documents checklist (feature 5): what the request type needs vs. what arrived."""
from __future__ import annotations

from app import rules

TYPES = rules.load("request_types.json")


def required_for(request_type: str | None) -> list[str]:
    return TYPES["types"].get(request_type or "other", TYPES["types"]["other"])["required_docs"]


def label(doc_type: str) -> str:
    return TYPES["doc_labels_fr"].get(doc_type, doc_type)


def doc_type_for(kind: str, direction: str | None) -> str:
    """Checklist type of an extracted document."""
    if kind == "invoice":
        return {"sales": "sales_invoice", "purchase": "purchase_invoice"}.get(direction or "", "invoice")
    return kind


def _satisfies(required: str, doc_type: str) -> bool:
    return required == doc_type or (required == "invoice" and doc_type.endswith("invoice"))


def checklist(request_type: str | None, docs: list[dict]) -> list[dict]:
    """[{doc_type, label, status}] with status present | unreadable | invalid | missing."""
    out = []
    for req in required_for(request_type):
        matching = [d for d in docs if d.get("doc_type") and _satisfies(req, d["doc_type"])]
        statuses = {d["status"] for d in matching}
        status = next((s for s in ("present", "invalid", "unreadable") if s in statuses), "missing")
        # An unreadable document cannot be classified: it may be the missing one.
        if status == "missing" and any(d["status"] == "unreadable" for d in docs):
            status = "unreadable"
        out.append({"doc_type": req, "label": label(req), "status": status})
    return out


def complete(items: list[dict]) -> bool:
    return all(i["status"] == "present" for i in items)

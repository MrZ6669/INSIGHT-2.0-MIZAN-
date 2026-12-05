"""E-invoicing readiness radar (pain point 2). Dates, rules and amounts come from einvoice.json.

R4 (any null among the rule fields -> unsure) is checked first: a missing profile value is never guessed.
Fines are always "reported", and apply "from 1 Jan 2028 if the 2027 finance law is published as voted".
"""
from __future__ import annotations

from datetime import date

from app import rules

CFG = rules.load("einvoice.json")


def _match(cond: dict, profile: dict) -> bool:
    for field, expected in cond.items():
        value = profile.get(field)
        if isinstance(expected, list):
            if value not in expected:
                return False
        elif isinstance(expected, bool):
            if value is None or bool(value) != expected:
                return False
        elif value != expected:
            return False
    return True


def status(profile: dict) -> dict:
    """{'status': required|not_required|unsure, 'rule': id, 'note': ...}."""
    for rule in CFG["rules"]:
        if "if_any_null" in rule:
            nulls = [f for f in rule["if_any_null"] if profile.get(f) is None]
            if nulls:
                return {"status": rule["then"], "rule": rule["id"], "note": f"profil incomplet : {', '.join(nulls)}"}
        elif _match(rule["if"], profile):
            return {"status": rule["then"], "rule": rule["id"], "note": rule.get("note")}
    return {"status": CFG["default"]["then"], "rule": CFG["default"]["id"], "note": CFG["default"]["note"]}


def readiness(profile: dict, *, today: date | None = None, paper_sales_invoices: int = 0) -> dict:
    """Full card data for one client."""
    today = today or date.today()
    st = status(profile)
    items = [{"key": i["key"], "label": i["label_fr"],
              "state": {True: "ok", False: "missing", None: "unknown"}[_bool(profile.get(i["key"]))]}
             for i in CFG["readiness_items"]]
    ready = all(i["state"] == "ok" for i in items)
    sanctions = date.fromisoformat(CFG["sanctions_from"])
    low, high = CFG["reported_fine_per_invoice_tnd"]
    return {
        **st,
        "ready": ready,
        "items": items,
        "paper_sales_invoices": paper_sales_invoices,
        "days_until_sanctions": (sanctions - today).days,
        "sanctions_from": CFG["sanctions_from"],
        "sanctions_status": CFG["sanctions_status"],
        "obligation_text": CFG["obligation_text"],
        "legal_basis_keys": [CFG["obligation_legal_basis_key"], CFG["sanctions_legal_basis_key"]],
        "reported_fine_per_invoice_tnd": [low, high],
        "reported_annual_cap_tnd": CFG["reported_annual_cap_tnd"],
        "reported_exposure_tnd": [low * paper_sales_invoices, min(high * paper_sales_invoices,
                                                                 CFG["reported_annual_cap_tnd"])],
    }


def _bool(v):  # noqa: ANN001, ANN202
    return None if v is None else bool(v)

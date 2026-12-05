"""Tool allow-list for the planner. The model may only order these steps; safety steps are mandatory.

Whatever the model proposes, the validated plan always contains the mandatory steps in a safe order,
and never contains anything outside the list (no approve, no send: those belong to the accountant).
"""
from __future__ import annotations

TOOLS = ["check_documents", "extract_documents", "validate_invoices", "red_flags", "internal_note_if_needed",
         "draft_client_reply", "summarize_for_accountant", "propose_for_approval"]
MANDATORY = ["check_documents", "extract_documents", "validate_invoices", "red_flags", "internal_note_if_needed",
             "draft_client_reply", "propose_for_approval"]
OPTIONAL = [t for t in TOOLS if t not in MANDATORY]
DEFAULT_PLAN = TOOLS


def validate_plan(steps: list[str]) -> tuple[list[str], list[str], list[str]]:
    """Return (plan, dropped, added). Unknown steps are dropped, missing mandatory ones are added,
    and the result follows the canonical safe order."""
    dropped = [s for s in steps if s not in TOOLS]
    chosen = {s for s in steps if s in TOOLS}
    added = [s for s in MANDATORY if s not in chosen]
    chosen |= set(MANDATORY)
    return [t for t in TOOLS if t in chosen], dropped, added

"""Drafting (features 20-21): client reply and accountant summary, on MASKED context only.

The model sees tokens, never real names. The client draft is post-checked by the suspicion firewall
(section 9.5): a forbidden word blocks it, it is regenerated once, and a second failure -> NEEDS_HUMAN.
The draft is rehydrated (tokens -> real names) by the gateway only after the checks.
Internal alerts and notes are NEVER part of the drafting context.
"""
from __future__ import annotations

import re
from difflib import SequenceMatcher

from app import audit, gateway_client, rules
from app.agent.classify import ARABIC
from app.llm import router
from app.models import AccountantSummary, DraftReply  # noqa: F401 - re-exported for the orchestrator

SUSPICION_WORDS = [w.lower() for w in rules.load("suspicion_words.json")["words"]]
# Rules a client can act on (send a corrected document). Everything else stays internal.
CLIENT_FACING_RULES = {"TOTAL_MISMATCH": "le total TTC ne correspond pas au détail",
                       "TAX_ID_MISSING": "le matricule fiscal du fournisseur n'apparaît pas",
                       "FIELDS_PRESENT": "certaines informations sont illisibles",
                       "LOW_CONFIDENCE": "la photo est difficile à lire"}

AMOUNT_RULES = {"TOTAL_MISMATCH", "LINES_SUM", "VAT_SUM"}


class DraftBlocked(RuntimeError):
    """The draft failed the suspicion firewall twice."""


def suspicion_hits(text: str) -> list[str]:
    low = text.lower()
    return [w for w in SUSPICION_WORDS if re.search(rf"(?<!\w){re.escape(w)}(?!\w)", low)]


def client_context(*, client_token: str, language: str, script: str, type_label: str, request_masked: str,
                   docs_received: list[str], checklist: list[dict], corrections: list[str]) -> str:
    """Build the masked context for the client reply. Only client-safe facts go in."""
    missing = [f"- {c['label']} : {'illisible' if c['status'] == 'unreadable' else 'non reçu'}"
               for c in checklist if c["status"] != "present"]
    return "\n".join([
        "<context>",
        f"Client : {client_token}",
        f"Langue de réponse : {language}",
        f"Écriture : {script}",
        f"Type de demande : {type_label}",
        f"Documents reçus : {', '.join(docs_received) if docs_received else 'aucun'}",
        "Documents manquants ou illisibles :", *(missing or ["- aucun"]),
        "Pièces à faire corriger :", *([f"- {c}" for c in corrections] or ["- aucune"]),
        "</context>",
        f"<document>\n{request_masked[:3000]}\n</document>",
    ])


def script_of(text: str) -> str:
    return "arabic" if ARABIC.search(text or "") else "latin"


def template_reply(language: str, client_token: str, checklist: list[dict]) -> DraftReply:
    """Deterministic fallback when no model can draft. Says what is missing AND why (unreadable / not received)."""
    why = {"darija": ("mech wadh7a", "ma wselnech"), "ar": ("غير مقروءة", "لم تصلنا"),
           "fr": ("illisible", "non reçu")}[language if language in ("darija", "ar") else "fr"]
    missing = [f"{c['label']} ({why[0] if c['status'] in ('unreadable', 'invalid') else why[1]})"
               for c in checklist if c["status"] != "present"]
    if language == "darija":
        body = (f"3aslema {client_token},\nwselna talab mte3kom. "
                + (f"3aychin, ab3thoulna: {', '.join(missing)}." if missing else "9a3din nkhadmou 3al dossier.")
                + "\nYa3tikom sa7a,\nLe cabinet")
        return DraftReply(subject="Talab mte3kom", body=body)
    if language == "ar":
        body = (f"السلام عليكم {client_token}،\nتلقينا طلبكم. "
                + (f"نرجو إرسال الوثائق التالية: {', '.join(missing)}." if missing else "نحن بصدد إعداد الملف.")
                + "\nمع التحية، المكتب")
        return DraftReply(subject="طلبكم", body=body)
    body = (f"Bonjour {client_token},\nNous avons bien reçu votre demande. "
            + (f"Merci de nous envoyer : {', '.join(missing)}." if missing else "Nous préparons le dossier.")
            + "\nCordialement,\nLe cabinet")
    return DraftReply(subject="Votre demande", body=body)


def is_echo(draft: str, request: str) -> bool:
    """True when the 'reply' mostly repeats the client's own message (a weak-model failure)."""
    if not request.strip():
        return False
    return SequenceMatcher(None, draft.lower(), request.lower()).ratio() > 0.6


def _request_part(context: str) -> str:
    m = re.search(r"<document>\n(.*?)\n</document>", context, re.S)
    return m.group(1) if m else ""


def draft_client_reply(file_id: str, context: str, *, language: str, client_token: str,
                       checklist: list[dict]) -> tuple[DraftReply, str]:
    """Return (masked draft, source). Raises DraftBlocked if the firewall blocks it twice."""
    for attempt in (1, 2):
        try:
            draft = router.run("draft_client_reply", context, file_id=file_id)
            source = "model"
        except (router.InvalidOutput, router.LocalModelUnavailable):
            draft, source = template_reply(language, client_token, checklist), "template"
        if source == "model" and is_echo(draft.body, _request_part(context)):
            audit.write("draft.rejected", actor="agent", file_id=file_id, step="draft_client_reply", result="flagged",
                        reason="draft repeats the client's message; template used")
            draft, source = template_reply(language, client_token, checklist), "template"
        hits = suspicion_hits(draft.subject + "\n" + draft.body)
        if not hits:
            return draft, source
        audit.write("leak.blocked", actor="agent", file_id=file_id, step="draft_client_reply", result="blocked",
                    reason="suspicion firewall: forbidden word in client draft",
                    input_summary=f"attempt={attempt} words={len(hits)}")
        context += "\n\nThe previous draft was refused. Write it again with neutral wording only."
    raise DraftBlocked(file_id)


def summarize(file_id: str, context: str) -> AccountantSummary:
    """French summary for the accountant; deterministic fallback if no model answers."""
    try:
        return router.run("summarize_for_accountant", context, file_id=file_id)
    except (router.InvalidOutput, router.LocalModelUnavailable):
        return AccountantSummary(lines=["Résumé automatique indisponible : voir le détail du dossier."])


def rehydrate(file_id: str, draft: DraftReply) -> DraftReply:
    """Replace tokens by real names (gateway). Tokens stay if the gateway is down."""
    try:
        sep = "\n⁣\n"
        out = gateway_client.rehydrate([file_id, gateway_client.GLOBAL], draft.subject + sep + draft.body)
        subject, body = out.split(sep, 1)
        return DraftReply(subject=subject, body=body)
    except (gateway_client.GatewayUnavailable, ValueError):
        return draft

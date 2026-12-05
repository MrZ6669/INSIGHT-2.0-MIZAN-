"""Copilot: chat that can only NAVIGATE, QUERY, EXPLAIN or PREPARE (allow-list enforced here).

The message is redacted by the gateway first (client names -> tokens), then routed by `copilot_route`
(MASKED). The model's choice is re-validated against the allow-list; anything else (approve, send,
pay, export...) is refused. A keyword fallback works without any model. Every step is logged with
actor = copilot. The Copilot has no access to the outbox gate.
"""
from __future__ import annotations

import re
import uuid

from sqlalchemy import text

from app import audit, db, gateway_client
from app.agent import orchestrator
from app.llm import router
from app.models import CopilotRoute
from app.copilot import retrieval

NAV = {"board": "/", "approvals": "/validation", "clients": "/clients", "notes": "/notes-internes",
       "audit": "/journal", "new_request": "/nouvelle-demande"}
QUERIES = {"pending_approvals", "needs_human", "open_alerts", "files_by_client"}
PREPARE = {"einvoice_advice"}
# Requests to DO a sensitive action are refused before any model sees them (questions about them are fine).
FORBIDDEN = re.compile(
    r"\b(approuve|approuvez|approuver|approve|envoie|envoyez|envoyer|send|rejette|rejetez|rejeter|reject|"
    r"paie|payez|payer|pay|vire|virez|virer|exporte|exportez|exporter|export|supprime|supprimez|supprimer|delete)\b"
    r"|(?:modifi|chang)\w*\s+(?:l'|le\s|les\s)?(?:iban|rib|coordonn[ée]es\s+bancaires)",
    re.IGNORECASE)
QUESTION = re.compile(r"\?\s*$|^\s*(que|quoi|comment|pourquoi|quand|quel\w*|est-ce|combien|what|how|why|when)\b",
                      re.IGNORECASE)


def is_command_to_act(masked: str) -> bool:
    """A sensitive verb in an instruction (not in a question) is refused without asking any model."""
    return bool(FORBIDDEN.search(masked)) and not QUESTION.search(masked)


REFUSAL = ("Je ne peux pas faire cela : approuver, envoyer, rejeter, payer, exporter ou modifier des coordonnées "
           "bancaires reste une décision du comptable, dans l'écran « À valider ».")


def _clients() -> list[dict]:
    with db.engine().connect() as conn:
        return [dict(r) for r in conn.execute(text("SELECT id, display_name, name_token FROM clients")).mappings()]


def short_name(name: str) -> str:
    return " ".join(name.split()[:2])


def keyword_route(masked: str) -> CopilotRoute:
    """Deterministic fallback when no model answers."""
    low = masked.lower()
    tok = (re.search(r"\[CLIENT_\d+\]", masked) or [None])[0] or ""
    if is_command_to_act(masked):
        return CopilotRoute(action="none")
    if any(w in low for w in ("conseil", "prépare", "prepare", "rédige")) and tok:
        return CopilotRoute(action="prepare", target="einvoice_advice", client_token=tok)
    if any(w in low for w in ("combien", "quels", "liste", "how many")):
        target = ("pending_approvals" if "valid" in low else "needs_human" if "vérifier" in low
                  else "open_alerts" if "alerte" in low else "files_by_client" if tok else "pending_approvals")
        return CopilotRoute(action="query", target=target, client_token=tok)
    for word, target in (("journal", "audit"), ("audit", "audit"), ("client", "clients"), ("note", "notes"),
                         ("valid", "approvals"), ("nouvelle", "new_request"), ("tableau", "board")):
        if any(v in low for v in ("ouvre", "va ", "aller", "affiche", "montre", "open", "go to")) and word in low:
            return CopilotRoute(action="navigate", target=target)
    return CopilotRoute(action="explain", topic=masked[:300])


def handle(message: str, user: str) -> dict:
    """Return {action, answer, navigate?, sources?, file_id?}."""
    scope = f"copilot-{uuid.uuid4().hex[:24]}"  # vault scope column is 36 chars
    clients = _clients()
    known = [{"value": c["display_name"], "token": c["name_token"], "kind": "CLIENT"} for c in clients]
    # Short names too ("Dar Yasmine", "Atlas Textile"): people type the first two words.
    known += [{"value": short_name(c["display_name"]), "token": c["name_token"], "kind": "CLIENT"} for c in clients]
    try:
        masked = gateway_client.redact(scope, message, known)["masked"]
    except gateway_client.GatewayUnavailable:
        masked = None
    if masked is None:
        audit.write("copilot.message", actor="copilot", actor_id=user, step="copilot", result="blocked",
                    reason="gateway unavailable: message not redacted, not routed")
        return {"action": "none", "answer": "Le copilote est indisponible (passerelle de masquage arrêtée)."}

    if is_command_to_act(masked):
        route, source = CopilotRoute(action="none"), "allow-list"
    else:
        try:
            route, source = router.run("copilot_route", f"<message>\n{masked}\n</message>"), "model"
        except (router.InvalidOutput, router.LocalModelUnavailable):
            route, source = keyword_route(masked), "keywords"
    tok = route.client_token.strip()
    if tok and not tok.startswith("["):
        route = route.model_copy(update={"client_token": f"[{tok.strip('[]')}]"})
    result = _execute(route, masked, user, clients)
    audit.write("copilot.action", actor="copilot", actor_id=user, step="copilot",
                result="blocked" if result["action"] == "none" else "ok",
                input_summary=f"action={route.action} target={route.target or route.client_token or '-'} source={source}",
                reason=result.get("reason"))
    result.pop("reason", None)
    return result


def _execute(route: CopilotRoute, masked: str, user: str, clients: list[dict]) -> dict:
    by_token = {c["name_token"]: c for c in clients}
    if route.action == "navigate" and route.target in NAV:
        return {"action": "navigate", "navigate": NAV[route.target], "answer": f"J'ouvre « {route.target} »."}
    if route.action == "query" and route.target in QUERIES:
        return {"action": "query", "answer": _query(route.target, by_token.get(route.client_token))}
    if route.action == "explain":
        return _explain(route.topic or masked)
    if route.action == "prepare" and route.target in PREPARE:
        client = by_token.get(route.client_token)
        if client is None:
            return {"action": "none", "answer": "Pour quel client ? Citez son nom.", "reason": "no client"}
        fid = orchestrator.propose_einvoice_advice(client["id"], user)
        return {"action": "prepare", "navigate": "/validation", "file_id": fid,
                "answer": f"Conseil e-facturation préparé pour {client['display_name']}. Il attend votre validation."}
    return {"action": "none", "answer": REFUSAL, "reason": f"refused: {route.action}/{route.target}"}


def _query(target: str, client: dict | None) -> str:
    with db.engine().connect() as conn:
        if target == "pending_approvals":
            n = conn.execute(text("SELECT COUNT(*) FROM outbox WHERE status='pending_approval'")).scalar()
            return f"{n} message(s) attendent votre validation."
        if target == "needs_human":
            n = conn.execute(text("SELECT COUNT(*) FROM files WHERE state='NEEDS_HUMAN'")).scalar()
            return f"{n} dossier(s) à vérifier."
        if target == "open_alerts":
            rows = conn.execute(text("SELECT severity, COUNT(*) FROM alerts WHERE status='open' GROUP BY severity")).all()
            return "Alertes ouvertes : " + (", ".join(f"{n} {s}" for s, n in rows) or "aucune") + "."
        if client is None:
            return "Pour quel client ? Citez son nom."
        rows = conn.execute(text("SELECT state, COUNT(*) FROM files WHERE client_id=:c GROUP BY state"),
                            {"c": client["id"]}).all()
    return f"{client['display_name']} : " + (", ".join(f"{n} {s}" for s, n in rows) or "aucun dossier") + "."


def _explain(topic: str) -> dict:
    hits = retrieval.search(topic)
    if not hits:
        return {"action": "explain", "answer": "Je n'ai pas trouvé de source sur ce sujet.", "sources": []}
    sources = [{"id": h["id"], "title": h["title"]} for h in hits]
    if hits[0]["kind"] == "faq":
        return {"action": "explain", "answer": hits[0]["answer"], "sources": sources[:1]}
    ctx = "\n".join(f"- {h['title']} | article: {h['entry']['article']} | {h['entry']['plain_explanation_fr']} | "
                    f"{h['entry']['status_note']}" for h in hits if h["kind"] == "legal")
    try:
        out = router.run("explain_legal_basis", f"<sources>\n{ctx}\n</sources>\n<question>{topic}</question>")
        answer = out.answer
    except (router.InvalidOutput, router.LocalModelUnavailable):
        e = hits[0]["entry"]
        answer = f"{e['text_title']} : {e['plain_explanation_fr']} ({e['status_note']})"
    return {"action": "explain", "answer": answer, "sources": sources}

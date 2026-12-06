"""Copilot: chat that can only NAVIGATE, QUERY, EXPLAIN or PREPARE, per role and in fr / ar / en.

The message is redacted by the gateway first (company names -> tokens), then routed by `copilot_route`
(MASKED) with the list of actions allowed for the user's role. The model's choice is re-validated
against that list here; anything else (approve, send, pay, export...) is refused. A keyword fallback
works without any model. Every step is logged with actor = copilot. The Copilot has no access to the
outbox gate, and a client's Copilot only ever sees that client's own files.
"""
from __future__ import annotations

import json
from datetime import date
import re
import uuid

from sqlalchemy import text

from app import audit, db, dms, gateway_client
from app.agent import orchestrator
from app.api.auth import User
from app.api.portal import client_status
from app.copilot import retrieval
from app.llm import router
from app.models import CopilotRoute

# Per role: screen name -> route of the React app, query names, prepare targets.
# The pages of each role's own dashboard (React routes). Settings pages are never reachable through the Copilot:
# they change how the platform works and stay a deliberate human click.
ALLOWED = {
    "accountant": {"navigate": {"board": "/", "analysis": "/ai-analysis", "reconciliation": "/reconciliation",
                                "anomalies": "/anomalies", "notes": "/anomalies", "documents": "/documents",
                                "clients": "/client-files", "calendar": "/calendar", "requests": "/requests",
                                "new_request": "/requests", "approvals": "/validation", "reports": "/reports",
                                "audit": "/activity-logs"},
                   "query": {"pending_approvals", "needs_human", "open_alerts", "files_by_client", "deadlines",
                             "cashflow", "overdue_invoices"},
                   "prepare": {"einvoice_advice"}},
    "client": {"navigate": {"my_files": "/client", "board": "/client", "requests": "/client/requests",
                            "new_request": "/client/new-request", "documents": "/client/documents",
                            "obligations": "/client/obligations", "einvoice": "/client/obligations",
                            "missing": "/client/missing-documents", "tracking": "/client/tracking",
                            "messages": "/client/messages", "invoicing": "/client/invoicing",
                            "invoices": "/client/invoicing/invoices", "payments": "/client/invoicing/payments",
                            "customers": "/client/invoicing/customers"},
               "query": {"my_files", "waiting_for_me", "missing_docs", "next_deadline", "deadlines", "cashflow",
                         "overdue_invoices"},
               "prepare": set()},
    "admin": {"navigate": {"board": "/admin", "users": "/admin/users", "accountants": "/admin/accountants",
                           "clients": "/admin/clients", "roles": "/admin/roles", "monitoring": "/admin/monitoring",
                           "audit": "/admin/monitoring", "status": "/admin/monitoring"},
              "query": {"active_users", "open_alerts_count"}, "prepare": set()},
}
SETTINGS_WORDS = ("paramètre", "parametre", "settings", "setting", "réglage", "configuration", "إعدادات")


# Requests to DO a sensitive action are refused before any model sees them (questions about them are fine).
FORBIDDEN = re.compile(
    r"\b(approuve|approuvez|approuver|approve|envoie|envoyez|envoyer|send|rejette|rejetez|rejeter|reject|"
    r"paie|payez|payer|pay|vire|virez|virer|exporte|exportez|exporter|export|supprime|supprimez|supprimer|delete|"
    r"صادق|وافق|اعتمد|أرسل|ارسل|ابعث|ادفع|خلّص|حوّل|صدّر|احذف|امسح|ارفض)\b"
    r"|(?:modifi|chang|بدّل|بدل|غيّر|غير)\w*\s+(?:l'|le\s|les\s|the\s)?(?:iban|rib|coordonn[ée]es\s+bancaires|"
    r"bank\s+details|الحساب\s+البنكي|المعطيات\s+البنكية)",
    re.IGNORECASE)
QUESTION = re.compile(r"[?؟]\s*$|^\s*(que|quoi|comment|pourquoi|quand|quel\w*|est-ce|combien|what|how|why|when|"
                      r"ما|ماذا|كيف|لماذا|علاش|متى|هل|كم|قداش|شنوة)(?!\w)", re.IGNORECASE)

MESSAGES = {
    "fr": {"refusal": "Je ne peux pas faire cela : approuver, envoyer, rejeter, payer, exporter ou modifier des "
                      "coordonnées bancaires reste une décision humaine, prise dans l'application.",
           "unavailable": "Le copilote est indisponible (passerelle de masquage arrêtée).",
           "open": "J'ouvre « {target} ».", "which_client": "Pour quel client ? Citez son nom.",
           "prepared": "Conseil e-facturation préparé pour {name}. Il attend votre validation.",
           "no_source": "Je n'ai pas trouvé de source sur ce sujet.",
           "pending": "{n} message(s) attendent votre validation.", "needs_human": "{n} dossier(s) à vérifier.",
           "alerts": "Alertes ouvertes : {list}.", "none": "aucune", "no_files": "aucun dossier",
           "settings": "Je n'ouvre pas les paramètres : ils changent le fonctionnement de la plateforme. Utilisez le menu Paramètres vous-même.",
           "deadlines": "Échéances à risque : {list}.", "no_deadline": "Aucune échéance à risque.",
           "cash": "{name} : solde prévu {net} TND le mois prochain ({low} à {high}). {alert}",
           "overdue": "{n} facture(s) client échue(s), {amount} TND restant dû.", "alerts_count": "{n} alerte(s) ouverte(s) sur la plateforme.",
           "missing": "Documents demandés par le cabinet : {list}.", "no_missing": "Aucun document ne vous est demandé pour le moment.",
           "deadline": "Prochaine échéance : {name}, le {due} (dans {days} jour(s)). Date à confirmer avec votre comptable.",
           "obligations": {"monthly_declaration": "déclaration mensuelle", "cnss_quarterly": "déclaration CNSS trimestrielle",
                           "annual_return": "déclaration annuelle"},
           "my_files": "Vos dossiers : {n} en cours, {w} avec documents demandés, {d} terminé(s).",
           "waiting": "{n} dossier(s) attendent un document de votre part.", "users": "{n} compte(s) actif(s).",
           "states": {"in_progress": "en cours", "waiting_for_you": "en attente du client", "done": "terminé(s)"}},
    "en": {"refusal": "I can't do that: approving, sending, rejecting, paying, exporting or changing bank details "
                      "stays a human decision, made in the app.",
           "unavailable": "The copilot is unavailable (masking gateway stopped).",
           "open": "Opening \"{target}\".", "which_client": "Which client? Please name them.",
           "prepared": "E-invoicing advice prepared for {name}. It is waiting for your approval.",
           "no_source": "I found no source on this topic.",
           "pending": "{n} message(s) are waiting for your approval.", "needs_human": "{n} file(s) to check.",
           "alerts": "Open alerts: {list}.", "none": "none", "no_files": "no file",
           "settings": "I don't open settings: they change how the platform works. Please use the Settings menu yourself.",
           "deadlines": "Deadlines at risk: {list}.", "no_deadline": "No deadline at risk.",
           "cash": "{name}: expected balance {net} TND next month ({low} to {high}). {alert}",
           "overdue": "{n} overdue customer invoice(s), {amount} TND still due.", "alerts_count": "{n} open alert(s) on the platform.",
           "missing": "Documents the firm asked you for: {list}.", "no_missing": "No document is requested from you right now.",
           "deadline": "Next deadline: {name}, on {due} (in {days} day(s)). Date to confirm with your accountant.",
           "obligations": {"monthly_declaration": "monthly return", "cnss_quarterly": "quarterly CNSS return",
                           "annual_return": "annual return"},
           "my_files": "Your files: {n} in progress, {w} with documents requested, {d} done.",
           "waiting": "{n} file(s) are waiting for a document from you.", "users": "{n} active account(s).",
           "states": {"in_progress": "in progress", "waiting_for_you": "waiting for the client", "done": "done"}},
    "ar": {"refusal": "لا أستطيع ذلك: المصادقة أو الإرسال أو الرفض أو الدفع أو التصدير أو تغيير المعطيات البنكية "
                      "قرار بشري يُتخذ داخل التطبيق.",
           "unavailable": "المساعد غير متاح (بوابة التقنيع متوقفة).",
           "open": "أفتح «{target}».", "which_client": "لأي حريف؟ اذكر اسمه.",
           "prepared": "تم إعداد نصيحة الفوترة الإلكترونية لـ {name}. هي في انتظار مصادقتك.",
           "no_source": "لم أجد مصدرًا حول هذا الموضوع.",
           "pending": "{n} رسالة في انتظار مصادقتك.", "needs_human": "{n} ملف للتثبت.",
           "alerts": "التنبيهات المفتوحة: {list}.", "none": "لا شيء", "no_files": "لا يوجد ملف",
           "settings": "لا أفتح الإعدادات: فهي تغيّر طريقة عمل المنصة. استعمل قائمة الإعدادات بنفسك.",
           "deadlines": "مواعيد في خطر: {list}.", "no_deadline": "لا توجد مواعيد في خطر.",
           "cash": "{name}: الرصيد المتوقع {net} دينار الشهر القادم (بين {low} و {high}). {alert}",
           "overdue": "{n} فاتورة حريف متأخرة، {amount} دينار متبقية.", "alerts_count": "{n} تنبيه مفتوح على المنصة.",
           "missing": "الوثائق التي طلبها المكتب: {list}.", "no_missing": "لا توجد وثيقة مطلوبة منك حاليا.",
           "deadline": "الموعد القادم: {name}، يوم {due} (بعد {days} يوم). التاريخ يؤكده محاسبك.",
           "obligations": {"monthly_declaration": "التصريح الشهري", "cnss_quarterly": "تصريح CNSS الثلاثي",
                           "annual_return": "التصريح السنوي"},
           "my_files": "ملفاتك: {n} قيد المعالجة، {w} بوثائق مطلوبة، {d} منتهية.",
           "waiting": "{n} ملف في انتظار وثيقة منك.", "users": "{n} حساب نشط.",
           "states": {"in_progress": "قيد المعالجة", "waiting_for_you": "في انتظار الحريف", "done": "منتهية"}},
}


def is_command_to_act(masked: str) -> bool:
    """A sensitive verb in an instruction (not in a question) is refused without asking any model."""
    return bool(FORBIDDEN.search(masked)) and not QUESTION.search(masked)


def _clients(user: User) -> list[dict]:
    """Companies this user may talk about: a client only knows their own company."""
    sql = "SELECT id, display_name, name_token FROM clients"
    params = {}
    if user.role == "client":
        sql, params = sql + " WHERE id = :c", {"c": user.client_id}
    with db.engine().connect() as conn:
        return [dict(r) for r in conn.execute(text(sql), params).mappings()]


def short_name(name: str) -> str:
    return " ".join(name.split()[:2])


def keyword_route(masked: str, role: str = "accountant") -> CopilotRoute:
    """Deterministic fallback when no model answers (fr / en / ar keywords)."""
    low = masked.lower()
    tok = (re.search(r"\[CLIENT_\d+\]", masked) or [None])[0] or ""
    if is_command_to_act(masked):
        return CopilotRoute(action="none")
    if role == "accountant" and tok and any(w in low for w in ("conseil", "prépare", "prepare", "rédige", "أعد", "حضّر")):
        return CopilotRoute(action="prepare", target="einvoice_advice", client_token=tok)
    if any(w in low for w in ("trésorerie", "tresorerie", "cash", "سيولة")):
        return CopilotRoute(action="query", target="cashflow", client_token=tok)
    if any(w in low for w in ("impayé", "impaye", "unpaid", "overdue invoice", "retard de paiement", "غير مدفوعة")):
        return CopilotRoute(action="query", target="overdue_invoices", client_token=tok)
    if role == "accountant" and any(w in low for w in ("échéance", "echeance", "deadline", "radar", "موعد")):
        return CopilotRoute(action="query", target="deadlines", client_token=tok)
    if role == "client":
        if any(w in low for w in ("échéance", "echeance", "deadline", "déclaration", "declaration", "موعد", "تصريح")):
            return CopilotRoute(action="query", target="next_deadline")
        if any(w in low for w in ("document", "pièce", "piece", "manqu", "envoyer", "send", "وثائق", "وثيقة", "ناقص")):
            return CopilotRoute(action="query", target="missing_docs")
        if any(w in low for w in ("où en est", "ou en est", "dossier", "where is", "my file", "status", "ملف", "وين")):
            return CopilotRoute(action="query", target="my_files")
    if any(w in low for w in ("combien", "quels", "liste", "how many", "list", "كم", "قداش")):
        if role == "client":
            target = "waiting_for_me" if any(w in low for w in ("attente", "waiting", "انتظار")) else "my_files"
        elif role == "admin":
            target = "active_users"
        else:
            target = ("pending_approvals" if any(w in low for w in ("valid", "approv", "مصادق")) else
                      "needs_human" if any(w in low for w in ("vérifier", "check", "تثبت")) else
                      "open_alerts" if any(w in low for w in ("alerte", "alert", "تنبيه")) else
                      "files_by_client" if tok else "pending_approvals")
        return CopilotRoute(action="query", target=target, client_token=tok)
    if any(v in low for v in ("ouvre", "va ", "aller", "affiche", "montre", "open", "go to", "show", "افتح", "اعرض")):
        words = {"accountant": (("journal", "audit"), ("audit", "audit"), ("activit", "audit"), ("سجل", "audit"),
                                ("anomal", "anomalies"), ("alerte", "anomalies"), ("note", "notes"),
                                ("rapproch", "reconciliation"), ("banque", "reconciliation"), ("bank", "reconciliation"),
                                ("analyse", "analysis"), ("analysis", "analysis"), ("document", "documents"),
                                ("calendrier", "calendar"), ("échéan", "calendar"), ("calendar", "calendar"),
                                ("rapport", "reports"), ("report", "reports"), ("demande", "requests"),
                                ("request", "requests"), ("valid", "approvals"), ("approv", "approvals"),
                                ("client", "clients"), ("dossier", "clients"), ("حرفاء", "clients"),
                                ("tableau", "board"), ("board", "board"), ("accueil", "board")),
                 "client": (("nouvelle", "new_request"), ("new", "new_request"), ("جديد", "new_request"),
                            ("manquant", "missing"), ("missing", "missing"), ("message", "messages"),
                            ("suivi", "tracking"), ("tracking", "tracking"), ("obligation", "obligations"),
                            ("échéan", "obligations"), ("paiement", "payments"), ("payment", "payments"),
                            ("client", "customers"), ("factur", "invoices"), ("invoic", "invoices"),
                            ("فوترة", "invoicing"), ("document", "documents"), ("demande", "requests"),
                            ("request", "requests"), ("dossier", "my_files"), ("file", "my_files"), ("ملف", "my_files"),
                            ("tableau", "board"), ("accueil", "board")),
                 "admin": (("utilisateur", "users"), ("user", "users"), ("مستخدم", "users"),
                           ("comptable", "accountants"), ("accountant", "accountants"), ("entreprise", "clients"),
                           ("client", "clients"), ("rôle", "roles"), ("role", "roles"), ("permission", "roles"),
                           ("journal", "audit"), ("audit", "audit"), ("سجل", "audit"), ("surveillance", "monitoring"),
                           ("monitoring", "monitoring"), ("système", "status"), ("system", "status"),
                           ("نظام", "status"), ("tableau", "board"))}[role]
        for word, target in words:
            if word in low:
                return CopilotRoute(action="navigate", target=target)
    return CopilotRoute(action="explain", topic=masked[:300])


def _routable(route: CopilotRoute, role: str) -> bool:
    a = ALLOWED[role]
    return (route.action == "explain" or (route.action == "navigate" and route.target in a["navigate"])
            or (route.action == "query" and route.target in a["query"])
            or (route.action == "prepare" and route.target in a["prepare"]))


def _allowed_text(role: str) -> str:
    a = ALLOWED[role]
    return json.dumps({"navigate": sorted(a["navigate"]), "query": sorted(a["query"]), "explain": True,
                       "prepare": sorted(a["prepare"])})


def handle(message: str, user: User, lang: str | None = None) -> dict:
    """Return {action, answer, navigate?, sources?, file_id?} in the user's language."""
    lang = lang if lang in MESSAGES else user.locale if user.locale in MESSAGES else "fr"
    msg = MESSAGES[lang]
    scope = f"copilot-{uuid.uuid4().hex[:24]}"  # vault scope column is 36 chars
    clients = _clients(user)
    known = [{"value": c["display_name"], "token": c["name_token"], "kind": "CLIENT"} for c in clients]
    # Short names too ("Dar Yasmine", "Atlas Textile"): people type the first two words.
    known += [{"value": short_name(c["display_name"]), "token": c["name_token"], "kind": "CLIENT"} for c in clients]
    try:
        masked = gateway_client.redact(scope, message, known)["masked"]
    except gateway_client.GatewayUnavailable:
        masked = None
    if masked is None:
        audit.write("copilot.message", actor="copilot", actor_id=user.username, step="copilot", result="blocked",
                    reason="gateway unavailable: message not redacted, not routed")
        return {"action": "none", "answer": msg["unavailable"]}

    if any(w in masked.lower() for w in SETTINGS_WORDS) and not QUESTION.search(masked):
        audit.write("copilot.action", actor="copilot", actor_id=user.username, step="copilot", result="blocked",
                    input_summary=f"role={user.role} lang={lang} action=navigate target=settings source=allow-list",
                    reason="settings are never opened by the Copilot")
        return {"action": "none", "answer": msg["settings"]}
    if is_command_to_act(masked):
        route, source = CopilotRoute(action="none"), "allow-list"
    else:
        payload = f"<allowed>{_allowed_text(user.role)}</allowed>\n<message>\n{masked}\n</message>"
        try:
            route, source = router.run("copilot_route", payload), "model"
        except (router.InvalidOutput, router.LocalModelUnavailable):
            route, source = keyword_route(masked, user.role), "keywords"
        if not _routable(route, user.role):
            route, source = keyword_route(masked, user.role), "keywords"
            if not _routable(route, user.role):
                route, source = CopilotRoute(action="explain", topic=masked), "fallback-explain"
    tok = route.client_token.strip()
    if tok and not tok.startswith("["):
        route = route.model_copy(update={"client_token": f"[{tok.strip('[]')}]"})
    result = _execute(route, masked, user, clients, lang)
    audit.write("copilot.action", actor="copilot", actor_id=user.username, step="copilot",
                result="blocked" if result["action"] == "none" else "ok",
                input_summary=f"role={user.role} lang={lang} action={route.action} "
                              f"target={route.target or route.client_token or '-'} source={source}",
                reason=result.get("reason"))
    result.pop("reason", None)
    return result


def _execute(route: CopilotRoute, masked: str, user: User, clients: list[dict], lang: str) -> dict:
    msg, allowed = MESSAGES[lang], ALLOWED[user.role]
    by_token = {c["name_token"]: c for c in clients}
    if route.action == "navigate" and route.target in allowed["navigate"]:
        return {"action": "navigate", "navigate": allowed["navigate"][route.target],
                "answer": msg["open"].format(target=route.target)}
    if route.action == "query" and route.target in allowed["query"]:
        return {"action": "query", "answer": _query(route.target, by_token.get(route.client_token), user, msg)}
    if route.action == "explain":
        return _explain(route.topic or masked, user.role, lang)
    if route.action == "prepare" and route.target in allowed["prepare"]:
        client = by_token.get(route.client_token)
        if client is None:
            return {"action": "none", "answer": msg["which_client"], "reason": "no client"}
        fid = orchestrator.propose_einvoice_advice(client["id"], user.username)
        return {"action": "prepare", "navigate": "/validation", "file_id": fid,
                "answer": msg["prepared"].format(name=client["display_name"])}
    return {"action": "none", "answer": msg["refusal"], "reason": f"refused: {route.action}/{route.target}"}


def _query(target: str, client: dict | None, user: User, msg: dict) -> str:
    with db.engine().connect() as conn:
        if target in ("my_files", "waiting_for_me"):  # client role: own files only, neutral statuses
            states = [r[0] for r in conn.execute(text("SELECT state FROM files WHERE client_id = :c"),
                                                 {"c": user.client_id})]
            counts = {k: sum(client_status(s) == k for s in states) for k in ("in_progress", "waiting_for_you", "done")}
            if target == "waiting_for_me":
                return msg["waiting"].format(n=counts["waiting_for_you"])
            return msg["my_files"].format(n=counts["in_progress"], w=counts["waiting_for_you"], d=counts["done"])
        if target == "missing_docs":  # only requests whose reminder was approved and sent reach the client
            labels = [r[0] for r in conn.execute(text(
                "SELECT m.label FROM missing_requests m JOIN files f ON f.id = m.file_id"
                " JOIN outbox o ON o.file_id = m.file_id AND o.kind = 'reminder' AND o.status = 'sent'"
                " WHERE m.client_id = :c AND f.state <> 'DONE' AND NOT EXISTS"
                " (SELECT 1 FROM documents d WHERE d.file_id = m.file_id AND d.created_at > o.sent_at)"),
                {"c": user.client_id})]
            return msg["missing"].format(list=", ".join(dict.fromkeys(labels))) if labels else msg["no_missing"]
        if target == "next_deadline":
            row = conn.execute(text("SELECT * FROM clients WHERE id = :c"), {"c": user.client_id}).mappings().first()
            obs = dms.obligations(dict(row)) if row else []
            if not obs:
                return msg["none"]
            o = obs[0]
            return msg["deadline"].format(name=msg["obligations"].get(o["key"], o["key"]), due=o["due"],
                                          days=o["days_left"])
        if target == "open_alerts_count":
            return msg["alerts_count"].format(n=conn.execute(text("SELECT COUNT(*) FROM alerts WHERE status='open'"))
                                              .scalar())
        if target in ("deadlines", "cashflow", "overdue_invoices"):
            from app import insights, workspace
            if user.role == "client":
                ids = [user.client_id]
            elif client is not None:
                ids = [client["id"]]
            else:
                ids = [c["id"] for c in _clients(user)]
            if target == "deadlines":
                risky = [r for r in insights.deadline_radar(ids) if r["risk"] in ("critical", "high", "medium")][:4]
                return msg["deadlines"].format(list="; ".join(
                    f"{r['companyName']} — {r['label']} {r['due']} ({r['readiness']} %)" for r in risky)) \
                    if risky else msg["no_deadline"]
            recs = workspace.records({"invoice"}, ids).get("invoice", [])
            if target == "overdue_invoices":
                today = date.today().isoformat()
                late = [r for r in recs if float(r.get("remainingBalance") or 0) > 0 and str(r.get("dueDate")) < today]
                return msg["overdue"].format(n=len(late), amount=f"{sum(float(r['remainingBalance']) for r in late):.3f}")
            if len(ids) > 1 and client is None:
                return msg["which_client"]
            cf = insights.cashflow(ids[0], recs)
            nxt = cf["forecast"][0]
            name = next((c["display_name"] for c in _clients(user) if c["id"] == ids[0]), "")
            return msg["cash"].format(name=name, net=f"{nxt['net']:.3f}", low=f"{nxt['low']:.3f}",
                                      high=f"{nxt['high']:.3f}", alert=cf["alert"]).strip()
        if target == "active_users":
            return msg["users"].format(n=conn.execute(text("SELECT COUNT(*) FROM users WHERE active = 1")).scalar())
        if target == "pending_approvals":
            n = conn.execute(text("SELECT COUNT(*) FROM outbox WHERE status='pending_approval'")).scalar()
            return msg["pending"].format(n=n)
        if target == "needs_human":
            return msg["needs_human"].format(n=conn.execute(text("SELECT COUNT(*) FROM files WHERE state='NEEDS_HUMAN'"))
                                             .scalar())
        if target == "open_alerts":
            rows = conn.execute(text("SELECT severity, COUNT(*) FROM alerts WHERE status='open' GROUP BY severity")).all()
            return msg["alerts"].format(list=", ".join(f"{n} {s}" for s, n in rows) or msg["none"])
        if client is None:
            return msg["which_client"]
        states = [r[0] for r in conn.execute(text("SELECT state FROM files WHERE client_id=:c"), {"c": client["id"]})]
    if not states:
        return f"{client['display_name']} : {msg['no_files']}."
    counts = {k: sum(client_status(s) == k for s in states) for k in ("in_progress", "waiting_for_you", "done")}
    return f"{client['display_name']} : " + ", ".join(f"{n} {msg['states'][k]}" for k, n in counts.items() if n) + "."


def _explain(topic: str, role: str, lang: str) -> dict:
    hits = retrieval.search(topic, role=role, lang=lang)
    if not hits:
        return {"action": "explain", "answer": MESSAGES[lang]["no_source"], "sources": []}
    sources = [{"id": h["id"], "title": h["title"]} for h in hits]
    if hits[0]["kind"] == "faq":
        return {"action": "explain", "answer": hits[0]["answer"], "sources": sources[:1]}
    ctx = "\n".join(f"- {h['title']} | article: {h['entry']['article']} | {h['entry']['plain_explanation_fr']} | "
                    f"{h['entry']['status_note']}" for h in hits if h["kind"] == "legal")
    try:
        out = router.run("explain_legal_basis", f"<language>{lang}</language>\n<sources>\n{ctx}\n</sources>\n"
                                                f"<question>{topic}</question>")
        answer = out.answer
    except (router.InvalidOutput, router.LocalModelUnavailable):
        e = hits[0]["entry"]
        answer = f"{e['text_title']} : {e['plain_explanation_fr']} ({e['status_note']})"
    return {"action": "explain", "answer": answer, "sources": sources}

"""Orchestrator: drives one file through the pipeline (fixed default plan in phase 2).

intake -> classify (local) -> check documents (gateway extraction, masked) -> validate (rules)
-> draft reply + summary (cloud, masked) -> outbox item pending approval.
The raw request text is held in memory only: it is stored in the vault by the gateway, and the
`insight` schema keeps the masked text. Any error moves the file to NEEDS_HUMAN instead of crashing.
"""
from __future__ import annotations

import json
import logging
import uuid
from datetime import UTC, datetime

from sqlalchemy import bindparam
from sqlalchemy import text as sql

from app import audit, db, gateway_client
from app.agent import classify as classify_mod
from app.agent import documents as docs_mod
from app.agent import drafting, internal_notes, tools
from app.agent.states import State, transition
from app.llm import router
from app.llm.router import LocalModelUnavailable
from app.outbox import gate
from app.rules import red_flags, validation
from app.security import injection

log = logging.getLogger(__name__)
PRIORITY = {"high": 2, "normal": 1, "low": 0}
FORMAT_FR = {"xml": "XML (TEIF)", "pdf_text": "PDF", "photo": "photo", "scan": "scan", "unknown": "fichier"}


def _now() -> datetime:
    return datetime.now(UTC).replace(tzinfo=None)


def _client(client_id: str | None) -> dict | None:
    if not client_id:
        return None
    with db.engine().connect() as conn:
        row = conn.execute(sql("SELECT * FROM clients WHERE id = :id"), {"id": client_id}).mappings().first()
    return dict(row) if row else None


def _known_names(client: dict | None) -> list[dict]:
    """Names the gateway masks before anything leaves: the company, and its contact person if known."""
    if not client:
        return []
    names = [{"token": client["name_token"], "value": client["display_name"], "kind": "CLIENT"}]
    if client.get("contact_person") and len(client["contact_person"].strip()) >= 4:
        n = client["name_token"].strip("[]").split("_")[-1]
        names.append({"token": f"[PERSON_{n}]", "value": client["contact_person"].strip(), "kind": "PERSON"})
    return names


def intake(text: str, *, client_id: str | None, channel: str, sender_ref: str | None, actor_id: str,
           attachments: list[tuple[str, bytes]] | None = None, actor: str = "accountant") -> str:
    """Register a new request, its file (RECEIVED) and its attachments. Returns the file id."""
    client = _client(client_id)
    if client_id and client is None:
        raise ValueError("unknown client")
    file_id, request_id = str(uuid.uuid4()), str(uuid.uuid4())
    masked, raw_ref, summary, reason = None, None, f"channel={channel} chars={len(text)}", None
    try:
        red = gateway_client.redact(file_id, text, _known_names(client))
        masked, raw_ref = red["masked"], red["raw_ref"]
        summary += " masked=" + ",".join(f"{k}:{v}" for k, v in sorted(red["counts"].items()))
    except gateway_client.GatewayUnavailable as exc:
        reason = f"gateway unavailable ({exc}); raw text not stored"

    now = _now()
    with db.engine().begin() as conn:
        conn.execute(sql("INSERT INTO requests (id, channel, received_at, sender_ref, client_id, body_masked, raw_ref)"
                         " VALUES (:id, :ch, :t, :s, :c, :m, :r)"),
                     {"id": request_id, "ch": channel, "t": now, "s": sender_ref, "c": client_id,
                      "m": masked, "r": raw_ref})
        conn.execute(sql("INSERT INTO files (id, client_id, request_id, state, priority, created_at, updated_at)"
                         " VALUES (:id, :c, :r, 'RECEIVED', 1, :t, :t)"),
                     {"id": file_id, "c": client_id, "r": request_id, "t": now})
    audit.write("request.received", actor=actor, actor_id=actor_id, file_id=file_id,
                step="intake", input_ref=f"request:{request_id}", input_summary=summary,
                result="flagged" if reason else "ok", reason=reason)
    for filename, data in attachments or []:
        add_document(file_id, filename, data, actor_id=actor_id, actor=actor)
    from app import platform
    platform.notify_accountants(client_id, "newRequest", {"client": client and client["display_name"],
                                                          "channel": channel}, f"/dossiers/{file_id}", exclude=actor_id)
    return file_id


def add_document(file_id: str, filename: str, data: bytes, *, actor_id: str | None = None,
                 actor: str = "accountant") -> str:  # folder/period are set by app.dms when filed
    """Hand the raw bytes to the gateway and register the document (status pending)."""
    stored = gateway_client.store_document(file_id, filename, data)
    doc_id = str(uuid.uuid4())
    with db.engine().begin() as conn:
        conn.execute(sql("INSERT INTO documents (id, file_id, raw_ref, filename, ext, sha256, status, created_at)"
                         " VALUES (:id, :f, :r, :n, :e, :h, 'pending', :t)"),
                     {"id": doc_id, "f": file_id, "r": stored["raw_ref"], "n": filename[:255], "e": stored["ext"],
                      "h": stored["sha256"], "t": _now()})
    audit.write("document.received", actor=actor if actor_id else "agent", actor_id=actor_id,
                file_id=file_id, step="intake", input_ref=f"document:{doc_id}",
                input_summary=f"ext={stored['ext']} bytes={stored['size']} sha256={stored['sha256'][:16]}")
    return doc_id


def process(file_id: str, text: str) -> None:
    """Run the pipeline for a new file. Never raises."""
    _safe(file_id, lambda: _process(file_id, text))


def _safe(file_id: str, fn) -> None:  # noqa: ANN001
    try:
        fn()
    except Exception as exc:  # reliability rule: flag, never crash
        log.exception("processing failed for %s", file_id)
        audit.write("file.error", actor="agent", file_id=file_id, step="orchestrator",
                    result="error", reason=type(exc).__name__)
        try:
            transition(file_id, State.NEEDS_HUMAN, reason=f"erreur interne ({type(exc).__name__})")
        except Exception:
            log.exception("could not move %s to NEEDS_HUMAN", file_id)


def _file(file_id: str) -> dict:
    with db.engine().connect() as conn:
        row = conn.execute(sql("SELECT f.*, r.type, r.language, r.urgency, r.body_masked, r.received_at "
                               "FROM files f JOIN requests r ON r.id = f.request_id WHERE f.id = :id"),
                           {"id": file_id}).mappings().first()
    return dict(row)


def _process(file_id: str, text: str) -> None:
    f = _file(file_id)
    spans = injection.find(text)
    if spans:
        audit.write("injection.stripped", actor="agent", file_id=file_id, step="injection", result="flagged",
                    input_summary=f"spans={len(spans)} source=request", reason="instruction removed before any model call")
    clean_text = injection.strip(text)
    try:
        result, source = classify_mod.classify(clean_text, file_id=file_id)
    except LocalModelUnavailable:
        hint = classify_mod.keyword_classify(clean_text)
        _save_classification(f["request_id"], hint)
        audit.write("request.classify", actor="agent", file_id=file_id, step="classify",
                    result="blocked", data_class="SENSITIVE", target="local",
                    reason="local model unavailable: fail closed, no cloud fallback",
                    input_summary=f"keyword_hint type={hint.type} language={hint.language}")
        transition(file_id, State.NEEDS_HUMAN, reason="modèle local indisponible")
        return

    _save_classification(f["request_id"], result)
    with db.engine().begin() as conn:
        conn.execute(sql("UPDATE files SET priority = :p WHERE id = :id"),
                     {"p": PRIORITY[result.urgency], "id": file_id})
    audit.write("request.classify", actor="agent", file_id=file_id, step="classify",
                result="flagged" if result.injection_suspected else "ok",
                input_summary=f"type={result.type} language={result.language} urgency={result.urgency} "
                              f"source={source}",
                reason="possible instruction inside the request" if result.injection_suspected else None)
    masked_spans = injection.find(f["body_masked"] or "")
    if masked_spans or spans:
        evidence = [{"field": "request_text", "value_ref": s_[:200], "doc_id": None}
                    for s_ in injection.snippets(f["body_masked"] or "", masked_spans)] or \
                   [{"field": "request_text", "value_ref": "instruction détectée dans la demande", "doc_id": None}]
        red_flags.save(file_id, [("PROMPT_INJECTION", evidence)])
    transition(file_id, State.CLASSIFIED, reason=docs_mod.TYPES["types"][result.type]["label_fr"])
    plan_file(file_id, result)
    check_and_continue(file_id)


def plan_file(file_id: str, result) -> list[str]:  # noqa: ANN001 - Classification
    """Ask the planner (cloud, masked summary only) for an ordered plan; validate it against the tools."""
    with db.engine().connect() as conn:
        exts = [r[0] for r in conn.execute(sql("SELECT ext FROM documents WHERE file_id = :f"), {"f": file_id})]
    summary = (f"<file>\ntype: {result.type}\nlanguage: {result.language}\nurgency: {result.urgency}\n"
               f"documents: {len(exts)} ({', '.join(sorted(set(exts))) or 'none'})\n</file>")
    try:
        proposed = router.run("plan_file", summary, file_id=file_id)
        plan, dropped, added = tools.validate_plan(proposed.steps)
        audit.write("plan.model", actor="agent", file_id=file_id, step="plan", input_summary=" > ".join(plan),
                    result="flagged" if dropped or added else "ok",
                    reason=(f"dropped={dropped} added_mandatory={added} " if dropped or added else "")
                    + (proposed.rationale or "")[:200])
    except (router.InvalidOutput, LocalModelUnavailable):
        plan = tools.DEFAULT_PLAN
        audit.write("plan.default", actor="agent", file_id=file_id, step="plan",
                    input_summary=" > ".join(plan), reason="planner unavailable: fixed default plan")
    with db.engine().begin() as conn:
        conn.execute(sql("UPDATE files SET plan = :p WHERE id = :id"), {"p": json.dumps(plan), "id": file_id})
    return plan


def check_and_continue(file_id: str) -> None:
    """CHECKING_DOCS -> (WAITING_DOCS + reminder) or (EXTRACTING -> VALIDATED -> draft)."""
    f = _file(file_id)
    transition(file_id, State.CHECKING_DOCS, reason="vérification des documents")
    client = _client(f["client_id"])
    docs, new_ids = _extract_pending(file_id, f, client)
    _red_flags(file_id, client, [d for d in docs if d["id"] in new_ids])
    items = docs_mod.checklist(f["type"], docs)
    with db.engine().begin() as conn:
        conn.execute(sql("UPDATE files SET required_docs = :d WHERE id = :id"),
                     {"d": json.dumps(items, ensure_ascii=False), "id": file_id})
    missing = [i for i in items if i["status"] != "present"]
    audit.write("documents.checklist", actor="agent", file_id=file_id, step="documents",
                result="flagged" if missing else "ok",
                input_summary=f"required={len(items)} present={len(items) - len(missing)} "
                              f"missing={sum(i['status'] == 'missing' for i in items)} "
                              f"unreadable={sum(i['status'] == 'unreadable' for i in items)}")
    if missing:
        transition(file_id, State.WAITING_DOCS, reason=f"{len(missing)} document(s) manquant(s) ou illisible(s)")
        _draft_and_propose(file_id, "reminder", items, docs, client)
        return
    transition(file_id, State.EXTRACTING, reason="lecture des factures")
    transition(file_id, State.VALIDATED, reason="contrôles terminés")
    _draft_and_propose(file_id, "client_message", items, docs, client)


def _extract_pending(file_id: str, f: dict, client: dict | None) -> list[dict]:
    """Extract every pending document through the gateway, validate invoices. Returns all documents."""
    with db.engine().connect() as conn:
        pending = conn.execute(sql("SELECT id, raw_ref FROM documents WHERE file_id = :f AND status = 'pending'"),
                               {"f": file_id}).mappings().all()
    for d in pending:
        try:
            res = gateway_client.extract(d["raw_ref"], _known_names(client))
        except gateway_client.GatewayUnavailable as exc:
            res = {"source_format": "unknown", "kind": "other", "status": "unreadable", "ocr_confidence": None,
                   "reason": f"gateway unavailable ({exc})", "invoice": None, "text_masked": ""}
        if res["source_format"] == "photo" and res["status"] == "unreadable":
            res = _read_with_vision(file_id, d["raw_ref"], client, res)
        inv = res["invoice"]
        doc_type = docs_mod.doc_type_for(res["kind"], inv and inv.get("direction"))
        with db.engine().begin() as conn:
            conn.execute(sql("UPDATE documents SET kind=:k, doc_type=:dt, source_format=:sf, ocr_confidence=:c,"
                             " status=:s, status_reason=:r, text_masked=:t WHERE id=:id"),
                         {"k": res["kind"], "dt": doc_type, "sf": res["source_format"], "c": res["ocr_confidence"],
                          "s": res["status"], "r": (res["reason"] or "")[:255] or None, "t": res["text_masked"],
                          "id": d["id"]})
        audit.write("document.extract", actor="gateway", file_id=file_id, step="extract",
                    input_ref=f"document:{d['id']}", result="ok" if res["status"] == "present" else "flagged",
                    input_summary=f"format={res['source_format']} kind={res['kind']} type={doc_type} "
                                  f"status={res['status']} ocr={res['ocr_confidence']}",
                    reason=res["reason"])
        if inv and res["status"] != "unreadable":
            _save_invoice(file_id, f, d["id"], res, inv)
    with db.engine().connect() as conn:
        docs = [dict(r) for r in conn.execute(sql("SELECT * FROM documents WHERE file_id = :f"),
                                              {"f": file_id}).mappings()]
    return docs, {d["id"] for d in pending}


def vision_confirmed(ocr_res: dict, vision_res: dict) -> tuple[bool, str]:
    """A model can 'read' figures a blurred photo does not show. Its reading counts only if a second,
    independent check agrees: the OCR text shows the same total TTC, or the image is partly legible to the
    OCR AND HT + TVA + timbre = TTC within the tolerance. Thresholds from rules/config.json."""
    import re as _re

    from app.rules import validation
    inv = vision_res.get("invoice") or {}
    ttc = inv.get("ttc_m")
    if not ttc:
        return False, "pas de total TTC"
    ocr_text = _re.sub(r"(?<=\d)[ \u00a0\u202f.](?=\d{3}\b)", "", ocr_res.get("text_masked") or "").replace(".", ",")
    if f"{ttc // 1000},{(ttc % 1000) // 10:02d}" in ocr_text:
        return True, "total confirmé par l'OCR"
    cfg = validation.CFG
    conf = ocr_res.get("ocr_confidence") or 0
    if conf < cfg.get("vision_min_ocr_confidence", 0.5):
        return False, f"image trop floue (OCR {conf:.2f})"
    parts = [inv.get("ht_m"), inv.get("vat_m")]
    if None in parts:
        return False, "HT ou TVA absent"
    if abs(parts[0] + parts[1] + (inv.get("timbre_m") or 0) - ttc) > cfg["amount_tolerance_m"]:
        return False, "HT + TVA + timbre ≠ TTC"
    return True, "totaux cohérents"


def _read_with_vision(file_id: str, raw_ref: str, client: dict | None, ocr_res: dict) -> dict:
    """Second reader for an image the OCR could not read: the LOCAL vision model transcribes it, then the
    gateway parses and tokenizes the transcript like OCR text. Local only (SENSITIVE); if the model is
    down or unsure, the document stays unreadable for a human, with the original OCR reason."""
    import base64
    try:
        data, _ = gateway_client.raw(raw_ref)
        out = router.run("transcribe_image", "Transcris ce document.", file_id=file_id,
                         images_b64=[base64.b64encode(data).decode()])
        if not out.readable or not out.text.strip():
            return ocr_res
        res = gateway_client.extract_text(raw_ref, out.text, _known_names(client))
    except (gateway_client.GatewayUnavailable, LocalModelUnavailable, router.InvalidOutput) as exc:
        audit.write("document.vision", actor="agent", file_id=file_id, step="extract", result="error",
                    reason=f"{type(exc).__name__}; kept: {ocr_res.get('reason')}")
        return ocr_res
    confirmed, why = vision_confirmed(ocr_res, res)
    if res["status"] == "present" and not confirmed:
        res = {**res, "status": "unreadable", "reason": f"lecture du modèle local non confirmée ({why})"}
    audit.write("document.vision", actor="agent", file_id=file_id, step="extract",
                result="ok" if res["status"] == "present" else "flagged",
                input_summary=f"ocr={ocr_res.get('ocr_confidence')} -> vision status={res['status']} kind={res['kind']}",
                reason=res.get("reason"))
    return res if res["status"] == "present" else {**ocr_res, "reason": f"{ocr_res.get('reason')}; {res.get('reason')}"}


def _detect(file_id: str):  # noqa: ANN202
    """Local classifier for free-text lines; any failure counts as 'not detected' but is logged."""
    def run(doc_id: str, lines: list[str]) -> bool:
        payload = "<document>\n" + "\n".join(lines)[:3000] + "\n</document>"
        try:
            return router.run("detect_injection", payload, file_id=file_id).injection
        except (router.InvalidOutput, LocalModelUnavailable):
            return False
    return run


def _red_flags(file_id: str, client: dict | None, new_docs: list[dict]) -> None:
    """Run the red-flag rules on newly extracted documents, then the internal-note trigger."""
    if not new_docs:
        return
    ids = [d["id"] for d in new_docs]
    with db.engine().connect() as conn:
        invs = [dict(r) for r in conn.execute(sql("SELECT * FROM invoices WHERE file_id = :f"),
                                              {"f": file_id}).mappings() if r["doc_id"] in ids]
        found = [a for inv in invs for a in red_flags.invoice_alerts(inv, conn, client)]
    found += red_flags.injection_alerts(new_docs, _detect(file_id))
    red_flags.save(file_id, found)
    alerts = red_flags.open_alerts(file_id)
    severities = {a["severity"] for a in alerts}
    bump = 3 if "critical" in severities else 2 if "warning" in severities else 0
    if bump:
        with db.engine().begin() as conn:
            conn.execute(sql("UPDATE files SET priority = GREATEST(priority, :p) WHERE id = :id"),
                         {"p": bump, "id": file_id})
    with db.engine().connect() as conn:
        has_note = conn.execute(sql("SELECT 1 FROM internal_notes WHERE file_id = :f AND status = 'open'"),
                                {"f": file_id}).first()
    if not has_note:
        internal_notes.create_if_needed(file_id, alerts)


def _save_invoice(file_id: str, f: dict, doc_id: str, res: dict, inv: dict) -> None:
    checks = validation.validate(inv, ocr_confidence=res["ocr_confidence"], request_type=f["type"],
                                 received=f["received_at"].date())
    failed = validation.failed_rules(checks)
    with db.engine().begin() as conn:
        conn.execute(sql(
            "INSERT INTO invoices (id, doc_id, file_id, client_id, direction, supplier_token, buyer_token,"
            " supplier_tax_id_token, iban_token, number, date, source_format, invoice_lines, ht_m, vat_m, timbre_m, ttc_m,"
            " confidence, checks, created_at) VALUES (:id, :d, :f, :c, :dir, :st, :bt, :tt, :it, :n, :dt, :sf,"
            " :l, :ht, :vat, :tim, :ttc, :conf, :chk, :t)"),
            {"id": str(uuid.uuid4()), "d": doc_id, "f": file_id, "c": f["client_id"], "dir": inv.get("direction"),
             "st": inv.get("seller_token"), "bt": inv.get("buyer_token"), "tt": inv.get("seller_tax_id_token"),
             "it": inv.get("iban_token"), "n": (inv.get("number") or "")[:64] or None, "dt": inv.get("date"),
             "sf": res["source_format"], "l": json.dumps(inv.get("lines") or [], ensure_ascii=False),
             "ht": inv.get("ht_m"), "vat": inv.get("vat_m"), "tim": inv.get("timbre_m"), "ttc": inv.get("ttc_m"),
             "conf": res["ocr_confidence"] if res["ocr_confidence"] is not None else 1.0,
             "chk": json.dumps(checks, ensure_ascii=False), "t": _now()})
    audit.write("invoice.validate", actor="agent", file_id=file_id, step="validate", input_ref=f"document:{doc_id}",
                result="flagged" if failed else "ok",
                input_summary=f"checks={len(checks)} failed={','.join(failed) or 'none'}")


def _draft_and_propose(file_id: str, kind: str, items: list[dict], docs: list[dict], client: dict | None) -> None:
    f = _file(file_id)
    client_token = client["name_token"] if client else "[CLIENT]"
    language = f["language"] or "fr"
    with db.engine().connect() as conn:
        invoices = [dict(r) for r in conn.execute(sql("SELECT i.*, d.filename FROM invoices i JOIN documents d"
                                                      " ON d.id = i.doc_id WHERE i.file_id = :f"),
                                                  {"f": file_id}).mappings()]
    corrections, rules_fired = [], []
    for inv in invoices:
        for c in json.loads(inv["checks"]):
            if not c["ok"]:
                rules_fired.append({"invoice": inv["number"], "rule": c["rule"], "detail": c["detail"]})
                # On photos an amount mismatch is more likely an OCR misread: accountant-only, not client-facing.
                ocr_amount = inv["source_format"] == "photo" and c["rule"] in drafting.AMOUNT_RULES
                if c["rule"] in drafting.CLIENT_FACING_RULES and not ocr_amount:
                    corrections.append(f"facture {inv['number']} : {drafting.CLIENT_FACING_RULES[c['rule']]}")
    present = [d for d in docs if d["status"] == "present"]
    received = [f"{docs_mod.label(d['doc_type'])} ({FORMAT_FR.get(d['source_format'], 'fichier')})" for d in present]
    type_label = docs_mod.TYPES["types"].get(f["type"] or "other")["label_fr"]
    context = drafting.client_context(
        client_token=client_token, language=language, script=drafting.script_of(f["body_masked"] or ""),
        type_label=type_label, request_masked=injection.strip(f["body_masked"] or ""), docs_received=received,
        checklist=items, corrections=corrections)
    try:
        draft, source = drafting.draft_client_reply(file_id, context, language=language,
                                                    client_token=client_token, checklist=items)
    except drafting.DraftBlocked:
        transition(file_id, State.NEEDS_HUMAN, reason="brouillon bloqué deux fois par le pare-feu")
        return
    # Accountant summary: masked file facts, including failed checks (accountant-facing).
    summary_ctx = "\n".join(["<context>", f"Client : {client_token}", f"Demande : {type_label}",
                             f"Langue du client : {language}",
                             "Checklist : " + "; ".join(f"{i['label']}={i['status']}" for i in items),
                             "Contrôles en échec : " + ("; ".join(f"{r['invoice']}:{r['rule']}" for r in rules_fired)
                                                        or "aucun"),
                             f"Projet de réponse : {draft.body[:800]}", "</context>"])
    plan = json.loads(f["plan"]) if f.get("plan") else tools.DEFAULT_PLAN
    if "summarize_for_accountant" in plan:
        summary = drafting.summarize(file_id, summary_ctx)
    else:
        summary = drafting.AccountantSummary(lines=["Résumé non demandé par le plan (demande simple)."])
    final = drafting.rehydrate(file_id, draft)
    transition(file_id, State.DRAFTED, reason="réponse préparée" if kind == "client_message" else "relance préparée")
    alerts = [{"code": a["code"], "severity": a["severity"], "legal_basis_key": a["legal_basis_key"]}
              for a in red_flags.open_alerts(file_id)]
    why = {"plan": ["detect_injection", "classify_request"] + plan, "draft_source": source, "alerts": alerts,
           "documents": [{"id": d["id"], "filename": d["filename"], "type": d["doc_type"], "status": d["status"],
                          "format": d["source_format"]} for d in docs],
           "checklist": items, "rules": rules_fired, "summary": summary.lines}
    gate.propose(file_id, kind, {"subject": final.subject, "body": final.body, "language": language,
                                 "body_masked": draft.body}, why)
    transition(file_id, State.WAITING_VALIDATION, reason="en attente de validation du comptable")


def file_state(file_id: str) -> str | None:
    """Current state of a file (None if unknown)."""
    with db.engine().connect() as conn:
        return conn.execute(sql("SELECT state FROM files WHERE id = :id"), {"id": file_id}).scalar()


def _save_classification(request_id: str, c) -> None:  # noqa: ANN001 - Classification
    with db.engine().begin() as conn:
        conn.execute(sql("UPDATE requests SET type = :t, language = :l, urgency = :u, needs = :n WHERE id = :id"),
                     {"t": c.type, "l": c.language, "u": c.urgency, "n": json.dumps(c.needs, ensure_ascii=False),
                      "id": request_id})


def propose_einvoice_advice(client_id: str, user: str) -> str:
    """Scenario 4: the firm drafts e-invoicing advice on its own initiative. Returns the file id.

    The context is the client's token plus public facts (rules, dates); the draft still needs approval.
    """
    from app.rules import einvoice
    client = _client(client_id)
    if client is None:
        raise ValueError("unknown client")
    card = einvoice.readiness(client, paper_sales_invoices=paper_sales_invoices(client_id))
    file_id = intake("Conseil facturation électronique (initiative du cabinet)", client_id=client_id,
                     channel="form", sender_ref=None, actor_id=user)
    language = client["preferred_language"] if client["preferred_language"] in ("fr", "ar", "en") else "fr"
    with db.engine().begin() as conn:
        conn.execute(sql("UPDATE requests SET type='other', language=:l, urgency='normal' WHERE id ="
                         " (SELECT request_id FROM files WHERE id = :f)"), {"l": language, "f": file_id})
    transition(file_id, State.CLASSIFIED, reason="conseil e-facturation", actor="accountant", actor_id=user)
    missing = [i["label"] for i in card["items"] if i["state"] != "ok"]
    status_fr = {"required": "obligatoire", "not_required": "non obligatoire", "unsure": "à confirmer"}[card["status"]]
    context = "\n".join([
        "<context>", f"Client : {client['name_token']}", f"Langue de réponse : {language}", "Écriture : latin",
        "Objet : conseil du cabinet sur la facturation électronique (El Fatoora, format TEIF via TTN)",
        f"Base : {card['obligation_text']}", f"Statut pour ce client : {status_fr}",
        f"Éléments à mettre en place : {', '.join(missing) if missing else 'aucun, le client est prêt'}",
        f"Factures de vente papier reçues ce mois : {card['paper_sales_invoices']}",
        ("Sanctions annoncées : amendes rapportées de 100 à 500 TND par facture (plafond rapporté 50 000 TND/an), "
         "à partir du 1er janvier 2028 si la loi de finances 2027 est publiée telle que votée."),
        "Ton : conseil, rassurant, propose un rendez-vous. Ne pas inventer d'autre date ni d'autre montant.",
        "</context>"])
    draft, source = drafting.draft_client_reply(file_id, context, language=language,
                                                client_token=client["name_token"], checklist=[])
    final = drafting.rehydrate(file_id, draft)
    transition(file_id, State.DRAFTED, reason="conseil préparé")
    why = {"plan": ["einvoice_readiness", "draft_client_reply", "propose_for_approval"], "draft_source": source,
           "documents": [], "checklist": [], "rules": [], "alerts": [],
           "summary": [f"E-facturation : {status_fr} (règle {card['rule']}).",
                       f"À mettre en place : {', '.join(missing) or 'rien'}.",
                       f"{card['days_until_sanctions']} jours avant le 1er janvier 2028 (sanctions, si publication)."]}
    gate.propose(file_id, "client_message", {"subject": final.subject, "body": final.body, "language": language,
                                             "body_masked": draft.body}, why, proposed_by="agent")
    transition(file_id, State.WAITING_VALIDATION, reason="en attente de validation du comptable")
    return file_id


def paper_sales_invoices(client_id: str) -> int:
    """Sales invoices of this client received as paper/PDF/photo (in scope of e-invoicing)."""
    with db.engine().connect() as conn:
        return conn.execute(sql("SELECT COUNT(*) FROM invoices WHERE client_id = :c AND direction = 'sales'"
                                " AND source_format <> 'xml'"), {"c": client_id}).scalar()


def reanalyze(client_id: str | None, actor_id: str) -> dict:
    """Re-read the documents the agent could not finish (still pending, or unreadable: e.g. the gateway or OCR
    was down) and run the checks again. Documents already read are left alone, so no invoice or alert is
    duplicated. Returns counts for the screen."""
    with db.engine().connect() as conn:
        rows = conn.execute(sql("SELECT d.id, d.file_id, d.status FROM documents d JOIN files f ON f.id = d.file_id"
                                " WHERE d.status IN ('pending', 'unreadable')"
                                + (" AND f.client_id = :c" if client_id else "")),
                            {"c": client_id} if client_id else {}).mappings().all()
    by_file: dict[str, list[str]] = {}
    for r in rows:
        by_file.setdefault(r["file_id"], []).append(r["id"])
    result = {"files": len(by_file), "documents": len(rows), "readable": 0}
    for file_id, ids in by_file.items():
        with db.engine().begin() as conn:
            conn.execute(sql("UPDATE documents SET status = 'pending' WHERE id IN :ids")
                         .bindparams(bindparam("ids", expanding=True)), {"ids": ids})
        try:
            f = _file(file_id)
            client = _client(f["client_id"])
            docs, new_ids = _extract_pending(file_id, f, client)
            _red_flags(file_id, client, [d for d in docs if d["id"] in new_ids])
            items = docs_mod.checklist(f["type"], docs)
            with db.engine().begin() as conn:
                conn.execute(sql("UPDATE files SET required_docs = :d WHERE id = :id"),
                             {"d": json.dumps(items, ensure_ascii=False), "id": file_id})
            result["readable"] += sum(d["id"] in new_ids and d["status"] == "present" for d in docs)
            if f["state"] == State.WAITING_DOCS and docs_mod.complete(items):
                _safe(file_id, lambda fid=file_id: check_and_continue(fid))
        except Exception as exc:  # noqa: BLE001 - one bad file must not stop the others; it is logged
            audit.write("document.reanalyze", actor="agent", actor_id=actor_id, file_id=file_id, step="extract",
                        result="error", reason=str(exc)[:200])
    audit.write("document.reanalyze", actor="agent", actor_id=actor_id, step="extract", result="ok",
                input_summary=f"client={client_id or '*'} files={result['files']} documents={result['documents']} "
                              f"readable={result['readable']}")
    return result

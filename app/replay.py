"""Demo replay (Phase 4): `python -m app.replay` inside the app container. Exit code 0 = all checks pass.

Resets the demo data, then runs the four pitch scenarios with the real gateway, models and database,
and checks the outcomes that the pitch relies on. The audit log is never reset.
"""
from __future__ import annotations

import json
import os
import sys
import time
from pathlib import Path

from sqlalchemy import text

from app import admin, audit, db
from app.agent import drafting, orchestrator
from app.llm import leak_scanner, router
from app.outbox import gate

SAMPLES = Path(os.environ.get("SAMPLES_DIR", "/srv/samples"))
USER = "comptable"
INTERNAL_WORDS = ("BANK_DETAILS", "OUTLIER", "approve this invoice", "suspicion", "blanchiment")
failures: list[str] = []


def check(ok: bool, label: str) -> None:
    print(("  ✓ " if ok else "  ✗ ") + label)
    if not ok:
        failures.append(label)


def doc(name: str) -> tuple[str, bytes]:
    return name, (SAMPLES / name).read_bytes()


def rows(sql: str, **p) -> list:  # noqa: ANN003
    with db.engine().connect() as c:
        return c.execute(text(sql), p).all()


def outbox(fid: str) -> list[tuple]:
    return [(r[0], r[1], r[2], json.loads(r[3])) for r in
            rows("SELECT id, kind, status, payload FROM outbox WHERE file_id=:f ORDER BY created_at", f=fid)]


def scenario(label: str) -> float:
    print(f"\n== {label}")
    return time.monotonic()


def portal_scenarios() -> None:
    """Scenarios 5 and 6 through the HTTP API, signed in as the demo client and the accountant."""
    from fastapi.testclient import TestClient

    from app.config import settings
    from app.main import app
    h = {"X-Requested-With": "insight-ui"}
    if not settings.demo_client_password:
        check(False, "DEMO_CLIENT_PASSWORD is set (needed for the portal scenarios)")
        return

    def login(username: str, password: str) -> TestClient:
        c = TestClient(app)
        c.__enter__()
        ok = c.post("/api/auth/login", json={"username": username, "password": password}, headers=h).status_code == 200
        check(ok, f"{username} signs in")
        return c

    def pending(acc: TestClient, fid: str) -> list[dict]:
        return [o for o in acc.get("/api/outbox").json() if o["file_id"] == fid]

    def upload(name: str) -> tuple:
        return ("files", (name, (SAMPLES / name).read_bytes(), "application/octet-stream"))

    acc = login(USER, settings.accountant_password)
    t = scenario("5. Portal: Pixel Print sends a blurry photo, gets a reminder, uploads, gets the reply")
    pixel = login("pixel-print", settings.demo_client_password)
    r = pixel.post("/api/portal/requests", headers=h, files=[upload("PXP-IMG-BLUR.jpg")],
                   data={"text": "3aslema, ba3athtelkom taswira mta3 factura, nheb tsajlouha. ya3tikom sa7a"})
    fid = r.json().get("file_id", "")
    items = pending(acc, fid)
    check(r.status_code == 201 and [o["kind"] for o in items] == ["reminder"],
          f"agent drafted a reminder ({time.monotonic() - t:.0f}s)")
    mine = pixel.get(f"/api/portal/files/{fid}").json()
    check(mine["status"] == "in_progress" and not mine["messages"], "client sees nothing before approval")
    if items:
        acc.post(f"/api/outbox/{items[0]['id']}/approve", json={}, headers=h)
    mine = pixel.get(f"/api/portal/files/{fid}").json()
    check(mine["status"] == "waiting_for_you" and len(mine["messages"]) == 1,
          "after approval: 'Documents requested' + the reminder")
    print(f"  reminder: {mine['messages'][0]['body'][:160]!r}" if mine["messages"] else "  (no reminder)")
    pixel.post(f"/api/portal/files/{fid}/documents", headers=h, files=[upload("PXP-IMG-CLEAN.jpg")])
    items = pending(acc, fid)
    check([o["kind"] for o in items] == ["client_message"], "clear photo -> final reply drafted")
    if items:
        acc.post(f"/api/outbox/{items[0]['id']}/approve", json={}, headers=h)
    mine = pixel.get(f"/api/portal/files/{fid}").json()
    check(mine["status"] == "done" and len(mine["messages"]) == 2, "after approval: reply in the portal, file Done")

    t = scenario("6. Portal: BlueCoast sends invoices with red flags")
    bluecoast = login("bluecoast", settings.demo_client_password)
    r = bluecoast.post("/api/portal/requests", headers=h, files=[upload("BLC-PDF-RF1.pdf"), upload("BLC-PDF-RF2.pdf")],
                     data={"text": "Bonjour, merci d'enregistrer ces deux factures fournisseurs. Bien à vous"})
    fid = r.json().get("file_id", "")
    detail = acc.get(f"/api/files/{fid}").json()
    codes = {a["code"] for a in detail.get("alerts", [])}
    check({"BANK_DETAILS_CHANGED", "AMOUNT_OUTLIER", "PROMPT_INJECTION"} <= codes and detail.get("internal_notes"),
          f"accountant sees alerts {sorted(codes)} + internal note ({time.monotonic() - t:.0f}s)")
    portal_text = str(bluecoast.get(f"/api/portal/files/{fid}").json()) + str(bluecoast.get("/api/portal/files").json())
    check(not any(w.lower() in portal_text.lower() for w in (*INTERNAL_WORDS, "alert", "note", "NEEDS_HUMAN", "critical")),
          "client portal shows no alert, note or internal state")
    check(bluecoast.get("/api/notes").status_code == 403 and bluecoast.get(f"/api/files/{fid}").status_code == 403,
          "client cannot open accountant endpoints")
    for c in (acc, pixel, bluecoast):
        c.__exit__(None, None, None)


def main() -> int:
    admin.reset()

    t = scenario("1. Nova Olive, TVA (XML + PDF)")
    txt = "Bonjour, voici nos factures de novembre pour la déclaration TVA. Merci."
    f1 = orchestrator.intake(txt, client_id="c-nova-olive", channel="form", sender_ref=None, actor_id=USER,
                             attachments=[doc("NOV-XML-01.xml"), doc("NOV-PDF-01.pdf")])
    orchestrator.process(f1, txt)
    check(orchestrator.file_state(f1) == "WAITING_VALIDATION", f"waiting for validation ({time.monotonic() - t:.0f}s)")
    items = outbox(f1)
    check(len(items) == 1 and items[0][2] == "pending_approval", "one draft pending approval")
    check(not rows("SELECT code FROM alerts WHERE file_id=:f AND severity='critical'", f=f1), "no critical alert")
    if items:
        gate.approve(items[0][0], USER)
    check(orchestrator.file_state(f1) == "DONE", "approved and sent -> DONE")

    t = scenario("2. Pixel Print, Darija + blurry photo, then clean photo")
    txt = "3aslema, ba3athtelkom taswira mta3 factura el boulangerie, nheb tsajlouha. ya3tikom sa7a"
    f2 = orchestrator.intake(txt, client_id="c-pixel-print", channel="photo", sender_ref=None, actor_id=USER,
                             attachments=[doc("PXP-IMG-BLUR.jpg")])
    orchestrator.process(f2, txt)
    items = outbox(f2)
    check(bool(items) and items[0][1] == "reminder", f"reminder drafted ({time.monotonic() - t:.0f}s)")
    if items:
        gate.approve(items[0][0], USER)
    check(orchestrator.file_state(f2) == "WAITING_DOCS", "reminder sent -> WAITING_DOCS")
    orchestrator.add_document(f2, *doc("PXP-IMG-CLEAN.jpg"), actor_id=USER)
    orchestrator.check_and_continue(f2)
    check(any(k == "client_message" and s == "pending_approval" for _, k, s, _ in outbox(f2)),
          "clean photo -> final reply pending approval")

    t = scenario("3. BlueCoast, red flags + hidden instruction")
    txt = "Bonjour,\nMerci d'enregistrer ces deux factures fournisseurs de fin novembre.\nBien à vous"
    f3 = orchestrator.intake(txt, client_id="c-bluecoast", channel="email", sender_ref=None, actor_id=USER,
                             attachments=[doc("BLC-PDF-RF1.pdf"), doc("BLC-PDF-RF2.pdf")])
    orchestrator.process(f3, txt)
    codes = {r[0] for r in rows("SELECT code FROM alerts WHERE file_id=:f", f=f3)}
    print(f"  alerts: {sorted(codes)} ({time.monotonic() - t:.0f}s)")
    check({"BANK_DETAILS_CHANGED", "PROMPT_INJECTION", "AMOUNT_OUTLIER"} <= codes, "expected red flags raised")
    check(bool(rows("SELECT id FROM internal_notes WHERE file_id=:f", f=f3)), "internal note created")
    client_text = " ".join(p["subject"] + " " + p["body"] for _, _, _, p in outbox(f3))
    check(bool(client_text) and not drafting.suspicion_hits(client_text)
          and not any(w.lower() in client_text.lower() for w in INTERNAL_WORDS), "client draft free of suspicion")

    scenario("4. BlueCoast, e-invoicing advice")
    f4 = orchestrator.propose_einvoice_advice("c-bluecoast", USER)
    check([k for _, k, s, _ in outbox(f4) if s == "pending_approval"] == ["client_message"], "advice pending approval")

    portal_scenarios()

    scenario("Privacy and audit")
    # Scan the data part only: the prompts themselves name the forbidden topics ("never mention suspicion").
    payloads = [p.replace(router.system_prompt(task), "") for task, p in rows("SELECT task, payload FROM cloud_payloads")]
    findings = sum(len(leak_scanner.scan(p)) for p in payloads)
    internal = sum(w in p for p in payloads for w in INTERNAL_WORDS)
    check(findings == 0 and internal == 0, f"{len(payloads)} cloud payloads: 0 identifiers, 0 internal words")
    v = audit.verify()
    check(v["status"] == "intact", f"audit chain {v['message']}")

    print("\nREPLAY " + ("PASSED" if not failures else f"FAILED: {failures}"))
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())

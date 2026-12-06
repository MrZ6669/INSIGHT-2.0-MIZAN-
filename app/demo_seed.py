"""Demo data, written into MySQL through the app's own functions: `python -m app.demo_seed`.

Everything here is FICTITIOUS. Three client companies:
  * Nova Olive Demo SA      -> the "perfect" file: complete legal dossier, every month filed, declared and paid,
                                  e-invoices (TEIF XML), invoices paid, bank lines reconciled.
  * BlueCoast Logistics SARL  -> problems: changed bank details, duplicate invoice, hidden instruction in a PDF,
                                  missing legal documents, overdue customer invoices, late declaration.
  * Pixel Print Demo            -> problems: blurred photos, missing monthly documents, overdue obligations.

Step 1 runs the three demo scenarios through the real agent (OCR, extraction, red flags, drafts, approvals).
Step 2 adds the rest of a firm's life: filed documents per folder and month, monthly workflow, invoicing,
payments, bank lines, accountant tasks, onboarding checklist, reminders and messages, all via the same functions
the API uses. Amounts are integer millimes; VAT rates come from rules/config.json.
"""
from __future__ import annotations

import json
import random
import uuid
from datetime import date, timedelta
from pathlib import Path

from sqlalchemy import text

from app import db, dms, platform, workspace
from app.agent import orchestrator
from app.agent.states import State
from app.outbox import gate

ACC = "comptable"
TODAY = date.today()
_RULES = json.loads((Path(__file__).parent / "rules" / "config.json").read_text())
VAT_PCT = _RULES["vat_rates_percent"][0]
TIMBRE_M = _RULES["timbre_fiscal_m"]  # TODO(confirm) in rules/config.json
# Fictitious counterparties written on the seeded invoices.
SUPPLIERS = ["Fournisseur Emballages Demo (fictitious)", "Imprimerie Centrale Demo (fictitious)",
             "Transport Rapide Demo (fictitious)"]
CUSTOMERS = ["Client Grossiste Demo (fictitious)", "Société Distribution Demo (fictitious)",
             "Hôtel Méditerranée Demo (fictitious)"]


def _month(delta: int) -> tuple[int, int]:
    """(year, month) `delta` months before the current month."""
    y, m = TODAY.year, TODAY.month - delta
    while m <= 0:
        y, m = y - 1, m + 12
    return y, m


def _period(delta: int) -> str:
    y, m = _month(delta)
    return f"{y}-{m:02d}"


def _pdf(lines: list[str]) -> bytes:
    """A minimal one-page text PDF (no dependency), readable by pdfplumber."""
    esc = [ln.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)") for ln in lines]
    body = "BT /F1 11 Tf 50 790 Td 15 TL " + " ".join(f"({ln}) '" for ln in esc) + " ET"
    stream = body.encode("latin-1", "replace")
    objs = [b"<< /Type /Catalog /Pages 2 0 R >>", b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
            b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R "
            b"/Resources << /Font << /F1 5 0 R >> >> >>",
            b"<< /Length %d >>\nstream\n" % len(stream) + stream + b"\nendstream",
            b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"]
    out, offsets = b"%PDF-1.4\n", []
    for i, o in enumerate(objs, 1):
        offsets.append(len(out))
        out += b"%d 0 obj\n" % i + o + b"\nendobj\n"
    xref = len(out)
    out += b"xref\n0 %d\n0000000000 65535 f \n" % (len(objs) + 1)
    out += b"".join(b"%010d 00000 n \n" % o for o in offsets)
    out += b"trailer\n<< /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n" % (len(objs) + 1, xref)
    return out


def _archive_file(client_id: str) -> str:
    """One closed 'archive' file per client that holds the documents filed by the firm."""
    fid = orchestrator.intake("Archive du dossier (reprise de l'existant)", client_id=client_id, channel="folder",
                              sender_ref=f"accountant:{ACC}", actor_id=ACC, actor="accountant")
    with db.engine().begin() as conn:  # seed data: an archive, not a request to process
        conn.execute(text("UPDATE files SET state=:s WHERE id=:f"), {"s": State.DONE.value, "f": fid})
    return fid


def _money(m: int) -> str:
    """Millimes -> '1 234,567' (same layout as data/generator)."""
    d, r = divmod(m, 1000)
    return f"{d:,}".replace(",", " ") + f",{r:03d}"


def _mf(seed: str) -> str:
    """A fictitious tax id in the generator's layout, stable per party (never a real one)."""
    rnd = random.Random(seed)
    return f"{rnd.randint(1000000, 9999999)}/{rnd.choice('ABCDEFGHJKLMNPQRSTUVWXYZ')}/A/M/000"


def _invoice_lines(inv: dict, me: str) -> list[str]:
    """The whole invoice written in the PDF: the extractor reads every field from here, nothing is injected."""
    other = inv["counterparty"]
    seller, buyer = (me, other) if inv["direction"] == "sales" else (other, me)
    ht, vat, timbre = inv["ht"], inv["ht"] * VAT_PCT // 100, TIMBRE_M
    return ["FACTURE", f"Fournisseur : {seller}", f"MF fournisseur : {_mf(seller)}", f"Client : {buyer}",
            f"MF client : {_mf(buyer)}", f"Facture N° : {inv['number']}", f"Date : {inv['date']:%d/%m/%Y}",
            "Désignation | Qté | PU HT | TVA", f"{inv['label']} | 1 | {_money(ht)} | {VAT_PCT}%",
            f"Total HT : {_money(ht)}", f"TVA : {_money(vat)}", f"Timbre fiscal : {_money(timbre)}",
            f"Total TTC : {_money(ht + vat + timbre)}"]


SEEDED: dict[str, list[tuple[str, str]]] = {}  # archive file -> [(doc_id, intended doc_type)]


def _file(fid: str, client_id: str, name: str, lines: list[str], folder: str, period: str | None,
          *, doc_type: str, by: str = "accountant") -> str:
    """Store the PDF and file it; extraction runs later, through the gateway, like any upload (_extract)."""
    doc_id = orchestrator.add_document(fid, name, _pdf(lines), actor_id=ACC, actor="accountant")
    dms.file_document(doc_id, folder, period, uploaded_by=by)
    SEEDED.setdefault(fid, []).append((doc_id, doc_type))
    return doc_id


def _extract(fid: str, client_id: str) -> None:
    """Run the real extraction (local gateway: PDF text, parse, mask, validation rules) on the filed documents.
    The figures shown in "Analyse IA" are what was read from each PDF; a field missing from the PDF stays empty."""
    orchestrator._extract_pending(fid, orchestrator._file(fid), orchestrator._client(client_id))
    with db.engine().begin() as conn:  # keep the folder's document type for non-invoice papers (patente, bilan...)
        for doc_id, doc_type in SEEDED.pop(fid, []):
            conn.execute(text("UPDATE documents SET doc_type=:t WHERE id=:id AND kind <> 'invoice'"),
                         {"t": doc_type, "id": doc_id})


LEGAL = [("patente", "Patente", "patente"), ("statuts", "Statuts", "statuts"),
         ("cin_dirigeant", "CIN du dirigeant", "cin_dirigeant"),
         ("contrat_location", "Contrat de location", "contrat_location"), ("rne", "Extrait RNE", "extrait_rne"),
         ("affiliation_cnss", "Attestation d'affiliation CNSS", "attestation_cnss")]


def _company_docs(client_id: str, name: str, *, legal: int, months: dict[int, list[str]], suppliers: list[str],
                  sales_m: int, purchase_m: int, extra: bool) -> None:
    """legal: how many legal documents exist; months: {months_ago: [sub-folders present]}."""
    fid = _archive_file(client_id)
    for slug, label, _ in LEGAL[:legal]:
        _file(fid, client_id, f"{label}.pdf", [name, label, "Document fictif de démonstration"],
              f"01_juridique/{slug}", None, doc_type="contract")
    for ago, subs in months.items():
        y, m = _month(ago)
        per = f"{y}-{m:02d}"
        day = date(y, m, 12)
        for i, sub in enumerate(subs):
            if sub == "factures_vente":
                ht = sales_m + 37_000 * ago
                inv = {"direction": "sales", "number": f"FV-{per}-{i + 1:02d}", "date": day, "ht": ht,
                       "counterparty": CUSTOMERS[(ago + i) % len(CUSTOMERS)], "label": "Vente de marchandises"}
                _file(fid, client_id, f"FV-{per}-{i + 1:02d}.pdf", _invoice_lines(inv, name),
                      f"02_comptabilite_mensuelle/{sub}", per, doc_type="sales_invoice")
            elif sub == "factures_achat":
                ht = purchase_m + 21_000 * ago
                inv = {"direction": "purchase", "number": f"FA-{per}-{i + 1:02d}", "date": day, "ht": ht,
                       "counterparty": SUPPLIERS[(ago + i) % len(SUPPLIERS)], "label": "Achat de fournitures"}
                _file(fid, client_id, f"FA-{per}-{i + 1:02d}.pdf", _invoice_lines(inv, name),
                      f"02_comptabilite_mensuelle/{sub}", per, doc_type="purchase_invoice")
            elif sub == "releves_bancaires":
                _file(fid, client_id, f"Releve-{per}.pdf", [name, f"Relevé de compte {per}", "Banque (fictive)"],
                      f"02_comptabilite_mensuelle/{sub}", per, doc_type="bank_statement")
            elif sub == "retenues":
                _file(fid, client_id, f"RS-{per}.pdf", [name, f"Retenues à la source {per}"],
                      "03_retenues_source/retenues_achats", per, doc_type="other")
            elif sub == "declaration":
                _file(fid, client_id, f"Declaration-mensuelle-{per}.pdf", [name, f"Déclaration mensuelle {per}"],
                      "04_declarations_fiscales/declarations_mensuelles", None, doc_type="other")
    if extra:
        _file(fid, client_id, f"Bilan-{TODAY.year - 1}.pdf", [name, f"Bilan {TODAY.year - 1}"],
              "05_etats_financiers/bilan", None, doc_type="other")
        _file(fid, client_id, f"Etat-de-resultat-{TODAY.year - 1}.pdf", [name, "État de résultat"],
              "05_etats_financiers/etat_resultat", None, doc_type="other")
        _file(fid, client_id, "Declaration-CNSS-T3.pdf", [name, "Déclaration CNSS trimestre 3"],
              "06_dossier_social/declarations_cnss", None, doc_type="other")
        _file(fid, client_id, "Accuse-reception-El-Fatoora.pdf", [name, "Adhésion El Fatoora (fictif)"],
              "07_correspondances/complementaires", None, doc_type="other")
    _extract(fid, client_id)


def _record(kind: str, data: dict) -> dict:
    return workspace.save_record(kind, data, role="accountant" if kind in ("task", "onboarding_doc", "bank_tx")
                                 else "client", username=ACC if kind in ("task", "onboarding_doc", "bank_tx")
                                 else "seed", client_id=data["clientId"])


def _invoicing(cid: str, company: str, customers: list[tuple[str, str]], products: list[tuple[str, int]],
               invoices: list[dict]) -> None:
    """invoices: {n, cust, lines:[(product, qty)], ago_days, due_days, paid: 'full'|'part'|None}."""
    now = TODAY.isoformat()
    cfg = json.loads((Path(__file__).resolve().parent / "rules" / "config.json").read_text())
    _record("invoicing_settings", {"id": f"set-{cid}", "clientId": cid, "companyName": company,
                                   "logoText": company[:2].upper(), "headerSubtitle": company,
                                   "invoicePrefix": "FV", "quotePrefix": "DV", "deliveryPrefix": "BL",
                                   "creditPrefix": "AV", "nextInvoiceSeq": len(invoices) + 1, "nextQuoteSeq": 1,
                                   "nextDeliverySeq": 1, "nextCreditSeq": 1,
                                   "defaultTimbreFiscal": cfg["timbre_fiscal_m"] / 1000,
                                   "availableVatRates": cfg["vat_rates_percent"], "defaultVatRate": 19,
                                   "defaultPaymentTerms": "30 jours", "ribBankInfo": "Banque (fictive)",
                                   "footerNote": "Document de démonstration fictif.", "createdAt": now})
    cust = {}
    for i, (name, city) in enumerate(customers):
        cust[name] = _record("customer", {"id": f"cus-{cid}-{i}", "clientId": cid, "name": name,
                                          "matriculeFiscal": f"{1500000 + i * 7919}/A/M/000", "address": "Rue fictive",
                                          "city": city, "phone": "", "email": "", "contactName": "",
                                          "createdAt": now})
    prod = {}
    for i, (name, price_m) in enumerate(products):
        prod[name] = _record("product", {"id": f"prd-{cid}-{i}", "clientId": cid, "name": name, "description": "",
                                         "unitPriceHt": price_m / 1000, "tvaRate": 19, "unit": "u",
                                         "createdAt": now})
    made: list[dict] = []
    for inv in invoices:
        issue = TODAY - timedelta(days=inv["ago_days"])
        due = issue + timedelta(days=inv["due_days"])
        c = cust[inv["cust"]]
        items = [{"id": f"l{j}", "productId": prod[p]["id"], "name": p, "description": "", "qty": q,
                  "unitPriceHt": prod[p]["unitPriceHt"], "discountPct": 0, "tvaRate": 19}
                 for j, (p, q) in enumerate(inv["lines"])]
        saved = _record("invoice", {"id": f"inv-{cid}-{inv['n']}", "clientId": cid, "companyName": company,
                                    "number": f"FV-{issue:%Y}-{inv['n']:03d}", "status": "sent",
                                    "issueDate": issue.isoformat(), "dueDate": due.isoformat(),
                                    "paymentTerms": f"{inv['due_days']} jours", "customerId": c["id"],
                                    "customerName": c["name"], "customerAddress": c["address"],
                                    "customerMatriculeFiscal": c["matriculeFiscal"], "items": items,
                                    "createdAt": issue.isoformat()})
        if inv.get("paid"):
            amount = saved["totalTtc"] if inv["paid"] == "full" else round(saved["totalTtc"] / 2, 3)
            _record("payment", {"id": f"pay-{cid}-{inv['n']}", "clientId": cid, "invoiceId": saved["id"],
                                "invoiceNumber": saved["number"], "customerName": c["name"],
                                "date": (issue + timedelta(days=min(inv["due_days"], 20))).isoformat(),
                                "amountTnd": amount, "method": "virement", "reference": f"VIR-{inv['n']}",
                                "createdAt": now})
        made.append(saved)
    _commercial_docs(cid, company, list(cust.values()), list(prod.values()), made[0])


def _commercial_docs(cid: str, company: str, customers: list[dict], products: list[dict], inv: dict) -> None:
    """Suppliers, quotes, a delivery note and a credit note, so every invoicing page has real rows."""
    now = TODAY.isoformat()
    for i, (name, cat) in enumerate([("Fournisseur Emballages Demo", "Emballages"),
                                     ("Transport Sahel Demo", "Logistique")]):
        _record("supplier", {"id": f"sup-{cid}-{i}", "clientId": cid, "name": name,
                             "matriculeFiscal": f"{1700000 + i * 6007}/B/M/000", "address": "Zone industrielle (fictive)",
                             "city": "Tunis", "phone": "", "email": "", "category": cat, "createdAt": now})

    def lines(q: int) -> list[dict]:
        p = products[0]
        return [{"id": "l0", "productId": p["id"], "name": p["name"], "description": "", "qty": q,
                 "unitPriceHt": p["unitPriceHt"], "discountPct": 0, "tvaRate": 19}]
    c0, c1 = customers[0], customers[-1]
    for i, (c, status, ago, q) in enumerate([(c0, "accepted", 30, 3), (c1, "sent", 5, 2)], 1):
        issue = TODAY - timedelta(days=ago)
        _record("quote", {"id": f"quo-{cid}-{i}", "clientId": cid, "number": f"DV-{issue:%Y}-{i:03d}", "status": status,
                          "issueDate": issue.isoformat(), "validUntil": (issue + timedelta(days=30)).isoformat(),
                          "customerId": c["id"], "customerName": c["name"], "customerAddress": c["address"],
                          "customerMatriculeFiscal": c["matriculeFiscal"], "items": lines(q), "timbreFiscal": 1,
                          "createdAt": issue.isoformat()})
    _record("delivery_note", {"id": f"bl-{cid}-1", "clientId": cid, "number": f"BL-{TODAY:%Y}-001", "status": "delivered",
                              "issueDate": (TODAY - timedelta(days=25)).isoformat(), "deliveryAddress": c0["address"],
                              "customerId": c0["id"], "customerName": c0["name"],
                              "customerMatriculeFiscal": c0["matriculeFiscal"], "items": lines(3),
                              "linkedQuoteId": f"quo-{cid}-1", "createdAt": now})
    _record("credit_note", {"id": f"av-{cid}-1", "clientId": cid, "number": f"AV-{TODAY:%Y}-001", "status": "issued",
                            "issueDate": (TODAY - timedelta(days=10)).isoformat(), "linkedInvoiceId": inv["id"],
                            "linkedInvoiceNumber": inv["number"], "customerId": inv["customerId"],
                            "customerName": inv["customerName"],
                            "customerMatriculeFiscal": inv["customerMatriculeFiscal"],
                            "reason": "Remise commerciale accordée après livraison", "items": lines(1),
                            "timbreFiscal": 0, "createdAt": now})


def _bank(cid: str, rows: list[tuple[int, str, float]]) -> None:
    for i, (ago, label, amount) in enumerate(rows):
        _record("bank_tx", {"id": f"tx-seed-{cid}-{i}", "clientId": cid,
                            "date": (TODAY - timedelta(days=ago)).isoformat(), "bankReference": f"REF{i:05d}",
                            "bankName": "Banque (fictive)", "description": label, "amount": amount,
                            "type": "credit" if amount > 0 else "debit", "matchingConfidence": 0,
                            "status": "unmatched"})


def _tasks(cid: str, company: str, specs: list[tuple[str, str, int, str, str]]) -> None:
    """specs: (type, label, due_in_days, status, priority)."""
    for i, (typ, label, due, status, prio) in enumerate(specs):
        d = TODAY + timedelta(days=due)
        _record("task", {"id": f"task-{cid}-{i}", "clientId": cid, "companyName": company, "obligationType": typ,
                         "obligationLabel": label, "frequency": "mensuelle", "periodLabel": _period(1),
                         "month": _month(1)[1], "year": _month(1)[0], "dueDate": d.isoformat(),
                         "assignedAccountantId": ACC, "status": status, "priority": prio,
                         "relatedDocumentIds": [], "relatedDocumentNames": [], "notes": "",
                         "createdAt": TODAY.isoformat()})


def _onboarding(cid: str, statuses: list[str]) -> None:
    for (slug, label, typ), st in zip(LEGAL, statuses):
        _record("onboarding_doc", {"id": f"onb-{cid}-{slug}", "clientId": cid, "docType": typ, "label": label,
                                   "status": st, "fileName": f"{label}.pdf" if st != "a_fournir" else None,
                                   "uploadedAt": TODAY.isoformat() if st != "a_fournir" else None,
                                   "verifiedBy": ACC if st == "valide" else None})


def _profiles() -> None:
    p = {"c-nova-olive": {"sector": "Agroalimentaire", "regime": "reel", "city": "Sfax",
                             "contact_person": "Direction financière (fictive)", "vat_registered": 1,
                             "rne_number": "B0000001DEMO"},
         "c-bluecoast": {"sector": "Logistique", "regime": "reel", "city": "Tunis",
                           "contact_person": "Gérance (fictive)", "vat_registered": 1, "rne_number": "B0000002DEMO"},
         "c-pixel-print": {"sector": "Imprimerie", "regime": "forfaitaire", "city": "Sousse",
                          "contact_person": "Gérant (fictif)", "vat_registered": 0, "rne_number": "A0000003DEMO"}}
    for cid, fields in p.items():
        try:
            platform.update_company(cid, fields, "admin", "seed")
        except Exception as exc:  # noqa: BLE001 - a profile field the schema lacks must not stop the seed
            print(f"profile {cid}: {exc}")
    with db.engine().begin() as conn:  # e-invoicing readiness: Nova is on El Fatoora, the others are not
        conn.execute(text("UPDATE clients SET el_fatoora_subscribed=1, certificate_ok=1, teif_software=1"
                          " WHERE id='c-nova-olive'"))
        conn.execute(text("UPDATE clients SET el_fatoora_subscribed=0, certificate_ok=0 WHERE id<>'c-nova-olive'"))


def _reminders() -> None:
    """Missing documents asked by the accountant: approved (sent) for Pixel, one still pending for BlueCoast."""
    asks = [("c-pixel-print", "Relevé bancaire", "Nécessaire pour le rapprochement du mois", 1, True),
            ("c-pixel-print", "Factures d'achat", "Aucune facture d'achat reçue pour le mois", 1, True),
            ("c-bluecoast", "Statuts", "Dossier juridique incomplet", None, False)]
    for cid, label, reason, ago, approve in asks:
        folder = "02_comptabilite_mensuelle/releves_bancaires" if label == "Relevé bancaire" else \
            "02_comptabilite_mensuelle/factures_achat" if ago else "01_juridique/statuts"
        out = dms.request_missing(cid, label=label, reason=reason, deadline=TODAY + timedelta(days=5),
                                  folder=folder, period=_period(ago) if ago else None, actor_id=ACC)
        item = out.get("outbox_id") or out.get("item_id") if isinstance(out, dict) else None
        if approve and item:
            gate.approve(item, ACC)


def main() -> int:
    from app import replay
    if replay.main() != 0:  # reset + the three scenarios through the real agent
        print("replay failed: demo seed not applied")
        return 1
    _profiles()
    with db.engine().connect() as conn:
        sup = [r[0] for r in conn.execute(text("SELECT name_token FROM suppliers ORDER BY name_token"))]

    # Nova: everything there, 4 months back.
    _company_docs("c-nova-olive", "Nova Olive Demo SA (fictitious)", legal=6,
                  months={a: ["factures_vente", "factures_vente", "factures_achat", "releves_bancaires", "retenues",
                              "declaration"] for a in (1, 2, 3, 4)}, suppliers=sup, sales_m=18_400_000,
                  purchase_m=7_900_000, extra=True)
    # BlueCoast: legal 4/6, last month without bank statement.
    _company_docs("c-bluecoast", "BlueCoast Logistics SARL (fictitious)", legal=4,
                  months={1: ["factures_vente", "factures_achat"], 2: ["factures_vente", "factures_achat",
                                                                     "releves_bancaires"],
                          3: ["factures_vente", "factures_achat", "releves_bancaires", "declaration"]},
                  suppliers=sup, sales_m=6_200_000, purchase_m=4_100_000, extra=False)
    # Pixel Print: legal 2/6, only partial months.
    _company_docs("c-pixel-print", "Pixel Print Demo (fictitious)", legal=2,
                  months={2: ["factures_achat"], 3: ["factures_achat", "releves_bancaires"]},
                  suppliers=sup, sales_m=2_100_000, purchase_m=1_300_000, extra=False)

    # Monthly workflow (1 pieces awaited ... 7 paid).
    for cid, stages in {"c-nova-olive": {4: 7, 3: 7, 2: 7, 1: 5, 0: 2},
                        "c-bluecoast": {3: 7, 2: 4, 1: 3, 0: 1},
                        "c-pixel-print": {3: 4, 2: 2, 1: 1, 0: 1}}.items():
        for ago, stage in stages.items():
            dms.set_workflow(cid, _period(ago), stage, ACC)

    _invoicing("c-nova-olive", "Nova Olive Demo SA (fictitious)",
               [("Boutique Medina Demo", "Tunis"), ("Export Méditerranée Demo", "Sfax"), ("Hôtel Corniche Demo", "Sousse")],
               [("Huile d'olive extra vierge (bidon 5 L)", 420_000), ("Huile d'olive bio (caisse 12 x 1 L)", 1_150_000), ("Mise en bouteille à façon", 85_000)],
               [{"n": i, "cust": c, "lines": l, "ago_days": a, "due_days": 30, "paid": p} for i, (c, l, a, p) in
                enumerate([("Boutique Medina Demo", [("Huile d'olive extra vierge (bidon 5 L)", 6)], 95, "full"),
                           ("Export Méditerranée Demo", [("Huile d'olive bio (caisse 12 x 1 L)", 4)], 80, "full"),
                           ("Hôtel Corniche Demo", [("Huile d'olive bio (caisse 12 x 1 L)", 2), ("Mise en bouteille à façon", 10)], 62, "full"),
                           ("Boutique Medina Demo", [("Huile d'olive extra vierge (bidon 5 L)", 8)], 45, "full"),
                           ("Export Méditerranée Demo", [("Huile d'olive bio (caisse 12 x 1 L)", 5)], 28, "full"),
                           ("Hôtel Corniche Demo", [("Mise en bouteille à façon", 24)], 12, None),
                           ("Boutique Medina Demo", [("Huile d'olive extra vierge (bidon 5 L)", 5)], 4, None)], 1)])
    _invoicing("c-bluecoast", "BlueCoast Logistics SARL (fictitious)",
               [("Agence Lumière Demo", "Tunis"), ("Clinique Les Pins Demo", "Ariana")],
               [("Transport conteneur", 950_000), ("Stockage entrepôt (palette)", 260_000)],
               [{"n": i, "cust": c, "lines": l, "ago_days": a, "due_days": 30, "paid": p} for i, (c, l, a, p) in
                enumerate([("Agence Lumière Demo", [("Transport conteneur", 1)], 110, "full"),
                           ("Clinique Les Pins Demo", [("Transport conteneur", 2)], 85, "part"),
                           ("Agence Lumière Demo", [("Stockage entrepôt (palette)", 6)], 70, None),
                           ("Clinique Les Pins Demo", [("Transport conteneur", 2)], 52, None),
                           ("Agence Lumière Demo", [("Transport conteneur", 1)], 20, None)], 1)])
    _invoicing("c-pixel-print", "Pixel Print Demo (fictitious)", [("Agence Événements Demo", "Sousse")],
               [("Impression flyers (lot de 500)", 45_000)],
               [{"n": 1, "cust": "Agence Événements Demo", "lines": [("Impression flyers (lot de 500)", 30)], "ago_days": 40,
                 "due_days": 15, "paid": None}])

    # Bank lines: Nova reconciles, the others leave lines unexplained.
    _bank("c-nova-olive", [(20, "VIR RECU EXPORT MEDITERRANEE", 6990.0), (30, "VIR FOURNISSEUR", -9401.0),
                              (2, "FRAIS TENUE DE COMPTE", -15.0)])
    _bank("c-bluecoast", [(9, "VIR VERS NOUVEAU RIB IMPRIMERIE", -9997.0), (15, "RETRAIT ESPECES", -2500.0),
                            (40, "VIR RECU CLINIQUE", 1131.0)])
    _bank("c-pixel-print", [(12, "PAIEMENT TPE", 1240.5), (18, "ACHAT SUPERETTE", -386.2)])

    _tasks("c-nova-olive", "Nova Olive Demo SA (fictitious)",
           [("declaration_mensuelle", "Déclaration mensuelle TVA", 12, "pret_a_valider", "normal"),
            ("declaration_cnss", "Déclaration CNSS trimestrielle", 25, "en_cours", "normal")])
    _tasks("c-bluecoast", "BlueCoast Logistics SARL (fictitious)",
           [("declaration_mensuelle", "Déclaration mensuelle TVA", -3, "en_retard", "urgent"),
            ("rs_achats", "Retenues à la source sur achats", 6, "en_attente_documents", "high")])
    _tasks("c-pixel-print", "Pixel Print Demo (fictitious)",
           [("acompte_provisionnel", "Acompte provisionnel", 4, "en_attente_documents", "high"),
            ("declaration_mensuelle", "Déclaration mensuelle", -8, "en_retard", "urgent")])

    _onboarding("c-nova-olive", ["valide"] * 6)
    _onboarding("c-bluecoast", ["valide", "a_fournir", "valide", "a_verifier", "a_fournir", "valide"])
    _onboarding("c-pixel-print", ["valide", "recu", "a_fournir", "a_fournir", "a_fournir", "a_fournir"])

    try:
        _reminders()
    except Exception as exc:  # noqa: BLE001
        print(f"reminders: {exc}")
    try:
        from app.messages import send_firm_message
        send_firm_message("c-nova-olive", "Clôture du mois", "Bonjour, votre déclaration du mois est prête. "
                          "Elle sera déposée à l'échéance. Cordialement, le cabinet.", "fr", ACC)
        send_firm_message("c-bluecoast", "Factures clients en retard", "Bonjour, trois factures clients sont "
                          "échues. Souhaitez-vous que nous préparions des relances ? Cordialement, le cabinet.", "fr", ACC)
    except Exception as exc:  # noqa: BLE001
        print(f"messages: {exc}")
    with db.engine().connect() as conn:
        counts = {t: conn.execute(text(f"SELECT COUNT(*) FROM {t}")).scalar()
                  for t in ("files", "documents", "invoices", "alerts", "outbox", "workspace_records")}
    print("demo seed done:", json.dumps(counts))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

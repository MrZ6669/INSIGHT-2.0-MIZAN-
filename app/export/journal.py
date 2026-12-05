"""Journal export (F11): accounting entries for a file's invoices, as CSV or XLSX.

Exporting is a sensitive action: the export is an outbox item that needs approval; the file can be
downloaded only after approval. Account numbers come from rules/config.json (TODO(confirm)).
Amounts stay integer millimes internally and are formatted with 3 decimals only at the end.
"""
from __future__ import annotations

import csv
import io

from sqlalchemy import text

from app import db, gateway_client, rules

ACC = rules.load("config.json")["journal_accounts"]
HEADER = ["date", "piece", "compte", "libelle", "debit_tnd", "credit_tnd"]


def _tnd(m: int) -> str:
    return f"{m // 1000}.{m % 1000:03d}"


def entries(file_id: str) -> list[dict]:
    """Balanced lines (debit = credit per invoice), labels with real names for the accountant."""
    with db.engine().connect() as conn:
        invs = [dict(r) for r in conn.execute(text("SELECT * FROM invoices WHERE file_id = :f ORDER BY date"),
                                              {"f": file_id}).mappings()]
    try:
        names = gateway_client.resolve_tokens([file_id, gateway_client.GLOBAL],
                                              {i["supplier_token"] for i in invs} | {i["buyer_token"] for i in invs})
    except gateway_client.GatewayUnavailable:
        names = {}
    lines = []
    for i in invs:
        if None in (i["ht_m"], i["vat_m"], i["ttc_m"]):
            continue  # unreadable amounts are never exported
        stamp = i["timbre_m"] or 0
        d, n = str(i["date"]), i["number"]
        if i["direction"] == "sales":
            who = names.get(i["buyer_token"], i["buyer_token"])
            lines += [(d, n, ACC["customer"], f"Facture {n} {who}", i["ttc_m"], 0),
                      (d, n, ACC["sales_revenue"], f"Vente {n}", 0, i["ht_m"]),
                      (d, n, ACC["vat_collected"], f"TVA collectée {n}", 0, i["vat_m"])]
            if stamp:
                lines.append((d, n, ACC["stamp_collected"], f"Timbre {n}", 0, stamp))
        else:
            who = names.get(i["supplier_token"], i["supplier_token"])
            lines += [(d, n, ACC["purchase_expense"], f"Achat {n} {who}", i["ht_m"], 0),
                      (d, n, ACC["vat_deductible"], f"TVA déductible {n}", i["vat_m"], 0)]
            if stamp:
                lines.append((d, n, ACC["stamp_expense"], f"Timbre {n}", stamp, 0))
            lines.append((d, n, ACC["supplier"], f"Facture {n} {who}", 0, i["ttc_m"]))
    return [dict(zip(HEADER, (d, n, a, lab, deb, cre))) for d, n, a, lab, deb, cre in lines]


def to_csv(rows: list[dict]) -> bytes:
    buf = io.StringIO()
    w = csv.writer(buf, delimiter=";")
    w.writerow(HEADER)
    for r in rows:
        w.writerow([r["date"], r["piece"], r["compte"], r["libelle"], _tnd(r["debit_tnd"]), _tnd(r["credit_tnd"])])
    return buf.getvalue().encode("utf-8-sig")


def to_xlsx(rows: list[dict]) -> bytes:
    from openpyxl import Workbook
    wb = Workbook()
    ws = wb.active
    ws.title = "Journal"
    ws.append(HEADER)
    for r in rows:
        ws.append([r["date"], r["piece"], r["compte"], r["libelle"], r["debit_tnd"] / 1000, r["credit_tnd"] / 1000])
    for col in ("E", "F"):
        for cell in ws[col][1:]:
            cell.number_format = "#,##0.000"
    out = io.BytesIO()
    wb.save(out)
    return out.getvalue()

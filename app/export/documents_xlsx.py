"""Document register as an Excel file (.xlsx), for the accountant or the client.

Role-scoped exactly like the workspace snapshot:
  * accountant -> every client's documents (or one client), with what the extractor READ in each document:
    supplier, numbers, dates and amounts. A field the extractor did not find stays empty, never a default.
  * client     -> only its own documents the firm made visible, neutral status; no amounts, tax ids or internal
    notes (same rule as the client portal).
Amounts are integer millimes in the database and become TND numbers (3 decimals) only in the sheet.
"""
from __future__ import annotations

import io
from datetime import date, datetime

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

from app import dms, workspace

HEAD_FILL = PatternFill("solid", fgColor="172554")
HEAD_FONT = Font(bold=True, color="FFFFFF")
STATUS_FR = {"analyzed": "Analysé", "processing": "En cours", "pending": "En attente", "needs_review": "À vérifier",
             "error": "Illisible"}
TYPE_FR = {"sales_invoice": "Facture de vente", "purchase_invoice": "Facture d'achat", "invoice": "Facture",
           "bank_statement": "Relevé bancaire", "contract": "Contrat / juridique", "payslip": "Bulletin de paie",
           "receipt": "Reçu", "other": "Autre"}

ACCOUNTANT_COLS = ["Client", "Fichier", "Dossier", "Période", "Type", "Statut", "Déposé par", "Date d'import",
                   "Fournisseur / tiers", "Matricule fiscal", "N° facture", "Date facture", "HT (TND)", "TVA (TND)",
                   "Timbre (TND)", "TTC (TND)", "Remarque de l'analyse"]
CLIENT_COLS = ["Fichier", "Dossier", "Période", "Type", "Statut", "Déposé par", "Date d'import"]


def _money(m: int | None) -> float | None:
    return None if m is None else round(m / 1000, 3)


def _day(v) -> date | None:  # noqa: ANN001
    if isinstance(v, datetime):
        return v.date()
    return v if isinstance(v, date) else None


def _common(d: dict, client_view: bool) -> list:
    s = dms._shape(d)
    root, _, _ = s["folder"].partition("/")
    status = (workspace.CLIENT_DOC_STATUS if client_view else workspace.DOC_STATUS).get(d["status"], "processing")
    who = "Client" if (d.get("uploaded_by") or "client") == "client" else "Cabinet"
    return [d["filename"] or "", dms.sub_label(s["folder"]) or root, s["period"] or "",
            TYPE_FR.get(d.get("doc_type") or "", d.get("doc_type") or ""), STATUS_FR.get(status, status), who,
            _day(d["created_at"])]


def rows(role: str, client_id: str | None) -> tuple[list[str], list[list]]:
    if role == "client":
        docs = workspace.current_documents(workspace._documents([client_id], True))
        return CLIENT_COLS, [_common(d, True) for d in docs]
    docs = workspace.current_documents(workspace._documents([client_id] if client_id else None, False))
    names = workspace._names(list({d["file_id"] for d in docs}),
                             [d.get("supplier_token") or "" for d in docs]
                             + [d.get("buyer_token") or "" for d in docs]
                             + [d.get("supplier_tax_id_token") or "" for d in docs])
    out = []
    for d in docs:
        party = d.get("buyer_token") if d.get("direction") == "sales" else d.get("supplier_token")
        out.append([d["client_name"] or ""] + _common(d, False) + [
            workspace._sub(party, names) or "", workspace._sub(d.get("supplier_tax_id_token"), names) or "",
            d.get("number") or "", _day(d.get("inv_date")), _money(d.get("ht_m")), _money(d.get("vat_m")),
            _money(d.get("timbre_m")), _money(d.get("ttc_m")),
            workspace._reason_fr(d.get("status_reason") or "")])
    return ACCOUNTANT_COLS, out


def build(role: str, client_id: str | None) -> bytes:
    cols, data = rows(role, client_id)
    wb = Workbook()
    ws = wb.active
    ws.title = "Documents"
    ws.append(cols)
    for c in ws[1]:
        c.fill, c.font, c.alignment = HEAD_FILL, HEAD_FONT, Alignment(vertical="center")
    for r in data:
        ws.append(r)
    for i, name in enumerate(cols, 1):
        letter = get_column_letter(i)
        if name.endswith("(TND)"):
            for c in ws[letter][1:]:
                c.number_format = "#,##0.000"
        elif name.startswith("Date"):
            for c in ws[letter][1:]:
                c.number_format = "DD/MM/YYYY"
        width = max([len(name)] + [len(str(r[i - 1])) for r in data if r[i - 1] is not None])
        ws.column_dimensions[letter].width = min(max(width + 2, 10), 48)
    ws.freeze_panes = "A2"
    ws.auto_filter.ref = ws.dimensions
    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()

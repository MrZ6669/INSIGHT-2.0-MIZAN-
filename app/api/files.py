"""Files for the status board and the file page. Tokens are resolved to real names for the accountant."""
from __future__ import annotations

import json

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from sqlalchemy import text

from app import db, gateway_client
from app.api.auth import current_user

router = APIRouter(prefix="/api", tags=["files"])

_SELECT = """
SELECT f.id, f.state, f.priority, f.state_reason, f.required_docs, f.created_at, f.updated_at,
       f.client_id, c.display_name AS client_name, r.channel, r.type, r.language, r.urgency,
       r.needs, r.body_masked, r.received_at
FROM files f JOIN requests r ON r.id = f.request_id LEFT JOIN clients c ON c.id = f.client_id
"""


def _iso(v):  # noqa: ANN001
    return v.isoformat() + "Z" if hasattr(v, "hour") else (v.isoformat() if v else None)


def _row(r) -> dict:  # noqa: ANN001 - RowMapping
    d = dict(r)
    for key in ("required_docs", "needs"):
        d[key] = json.loads(d[key]) if d[key] else []
    for key in ("created_at", "updated_at", "received_at"):
        d[key] = _iso(d[key])
    return d


@router.get("/files")
def list_files(_: str = Depends(current_user)) -> list[dict]:
    with db.engine().connect() as conn:
        rows = conn.execute(text(_SELECT + " ORDER BY f.priority DESC, f.updated_at DESC LIMIT 200")).mappings()
        return [_row(r) for r in rows]


@router.get("/files/{file_id}")
def get_file(file_id: str, _: str = Depends(current_user)) -> dict:
    with db.engine().connect() as conn:
        r = conn.execute(text(_SELECT + " WHERE f.id = :id"), {"id": file_id}).mappings().first()
        if r is None:
            raise HTTPException(404, "file not found")
        out = _row(r)
        docs = [dict(d) for d in conn.execute(text(
            "SELECT id, filename, ext, kind, doc_type, source_format, ocr_confidence, status, status_reason,"
            " created_at FROM documents WHERE file_id = :f ORDER BY created_at"), {"f": file_id}).mappings()]
        invoices = [dict(i) for i in conn.execute(text("SELECT * FROM invoices WHERE file_id = :f"),
                                                  {"f": file_id}).mappings()]
        outbox = [dict(o) for o in conn.execute(text(
            "SELECT id, kind, status, payload, approved_by, approved_at, rejected_reason, sent_at, created_at"
            " FROM outbox WHERE file_id = :f ORDER BY created_at DESC"), {"f": file_id}).mappings()]
    tokens = {i[k] for i in invoices for k in ("supplier_token", "buyer_token", "supplier_tax_id_token", "iban_token")}
    try:
        names = gateway_client.resolve_tokens([file_id, gateway_client.GLOBAL], tokens)
        out["body"] = gateway_client.rehydrate([file_id], out["body_masked"]) if out["body_masked"] else None
    except gateway_client.GatewayUnavailable:
        names, out["body"] = {}, out["body_masked"]
    for d in docs:
        d["created_at"] = _iso(d["created_at"])
    for i in invoices:
        i["lines"] = json.loads(i.pop("invoice_lines") or "[]")
        i["checks"] = json.loads(i["checks"]) if i["checks"] else []
        for k in ("supplier", "buyer", "supplier_tax_id", "iban"):
            tok = i.get(f"{k}_token")
            i[f"{k}_display"] = names.get(tok, tok)
        i["date"] = _iso(i["date"])
        i["created_at"] = _iso(i["created_at"])
    for o in outbox:
        o["payload"] = json.loads(o["payload"])
        for k in ("approved_at", "sent_at", "created_at"):
            o[k] = _iso(o[k])
    from app.api.alerts import file_alerts_and_notes
    out["alerts"], out["internal_notes"] = file_alerts_and_notes(file_id)
    out.update(documents=docs, invoices=invoices, outbox=outbox)
    return out


@router.get("/documents/{doc_id}/preview")
def preview(doc_id: str, _: str = Depends(current_user)) -> Response:
    """Stream the original document from the gateway for side-by-side display."""
    with db.engine().connect() as conn:
        ref = conn.execute(text("SELECT raw_ref FROM documents WHERE id = :id"), {"id": doc_id}).scalar()
    if not ref:
        raise HTTPException(404, "document not found")
    try:
        data, ctype = gateway_client.raw(ref)
    except gateway_client.GatewayUnavailable as exc:
        raise HTTPException(503, "passerelle indisponible") from exc
    return Response(data, media_type=ctype, headers={"Content-Disposition": "inline",
                                                     "X-Content-Type-Options": "nosniff",
                                                     "Content-Security-Policy": "sandbox"})

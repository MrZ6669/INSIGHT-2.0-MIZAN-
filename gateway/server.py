"""Gateway service (internal network only): document storage, extraction, redaction and the vault.

It owns the vault and the raw files. The app receives tokens and masked text, never raw identifiers,
except through /rehydrate (display to the accountant, final client message).
"""
from __future__ import annotations

import hashlib
import os
import uuid
from datetime import UTC, datetime
from pathlib import Path

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field
from sqlalchemy import text

from gateway import extract as extract_mod
from gateway import redact as redact_mod
from gateway.db import engine, vault

app = FastAPI(title="INSIGHT gateway", docs_url=None, redoc_url=None)
RAW_DIR = Path(os.environ.get("RAW_DIR", "/srv/raw"))
MAX_BYTES = 10 * 1024 * 1024
ALLOWED_EXT = {".pdf", ".xml", ".jpg", ".jpeg", ".png"}
MEDIA = {".pdf": "application/pdf", ".xml": "text/plain; charset=utf-8", ".jpg": "image/jpeg",
         ".jpeg": "image/jpeg", ".png": "image/png"}


class KnownName(BaseModel):
    value: str = Field(min_length=2, max_length=255)
    token: str | None = Field(default=None, max_length=32)
    kind: str = Field(default="CLIENT", pattern="^(CLIENT|SUPPLIER|PERSON)$")


class RedactIn(BaseModel):
    scope: str = Field(max_length=36)
    text: str = Field(max_length=200_000)
    known_names: list[KnownName] = []


class ExtractIn(BaseModel):
    known_names: list[KnownName] = []


class ScopesText(BaseModel):
    scopes: list[str] = Field(max_length=5)
    text: str = Field(max_length=200_000)


@app.get("/health")
def health() -> dict:
    return {"ok": True}


@app.post("/redact")
def redact(body: RedactIn) -> dict:
    return redact_mod.redact(body.scope, body.text, [n.model_dump() for n in body.known_names])


@app.post("/documents")
async def store_document(scope: str = Form(max_length=36), file: UploadFile = File(...)) -> dict:
    ext = Path(file.filename or "").suffix.lower()
    if ext not in ALLOWED_EXT:
        raise HTTPException(415, "unsupported file type")
    data = await file.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise HTTPException(413, "file too large")
    ref = str(uuid.uuid4())
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    path = RAW_DIR / f"{ref}{ext}"
    path.write_bytes(data)
    with engine().begin() as conn:
        conn.execute(text(f"INSERT INTO {vault()}.raw_documents (ref, scope, path, created_at) VALUES (:r,:s,:p,:c)"),
                     {"r": ref, "s": scope, "p": str(path), "c": datetime.now(UTC).replace(tzinfo=None)})
    return {"raw_ref": ref, "sha256": hashlib.sha256(data).hexdigest(), "size": len(data), "ext": ext}


def _path(ref: str) -> Path:
    with engine().connect() as conn:
        p = conn.execute(text(f"SELECT path FROM {vault()}.raw_documents WHERE ref = :r"), {"r": ref}).scalar()
    if not p:
        raise HTTPException(404, "unknown document")
    return Path(p)


@app.get("/documents/{ref}/raw")
def raw_document(ref: str) -> FileResponse:
    p = _path(ref)
    return FileResponse(p, media_type=MEDIA.get(p.suffix, "application/octet-stream"))


@app.post("/documents/{ref}/extract")
def extract_document(ref: str, body: ExtractIn) -> dict:
    """Extract, then tokenize. Returns only masked data plus the masked full text."""
    p = _path(ref)
    res = extract_mod.extract(p.read_bytes(), p.name)
    names = [n.model_dump() for n in body.known_names]
    masked_text = redact_mod.redact(redact_mod.GLOBAL, res["text"], names)["masked"] if res["text"] else ""
    invoice = redact_mod.mask_invoice(res["fields"], names) if res["fields"] else None
    return {"source_format": res["source_format"], "kind": res["kind"], "status": res["status"],
            "ocr_confidence": res["ocr_confidence"], "reason": res["reason"], "invoice": invoice,
            "text_masked": masked_text[:20_000]}


class TranscriptIn(ExtractIn):
    text: str = Field(default="", max_length=20_000)


@app.post("/documents/{ref}/extract_text")
def extract_transcript(ref: str, body: TranscriptIn) -> dict:
    """Same output as /extract, from a local-model transcript of the stored image. Tokenized here."""
    _path(ref)  # the document must exist
    res = extract_mod.from_transcript(body.text)
    names = [n.model_dump() for n in body.known_names]
    masked_text = redact_mod.redact(redact_mod.GLOBAL, res["text"], names)["masked"] if res["text"] else ""
    invoice = redact_mod.mask_invoice(res["fields"], names) if res["fields"] else None
    return {"source_format": res["source_format"], "kind": res["kind"], "status": res["status"],
            "ocr_confidence": res["ocr_confidence"], "reason": res["reason"], "invoice": invoice,
            "text_masked": masked_text[:20_000]}


@app.post("/rehydrate")
def rehydrate(body: ScopesText) -> dict:
    return {"text": redact_mod.rehydrate(body.scopes, body.text)}


@app.post("/scan")
def scan(body: ScopesText) -> dict:
    return {"counts": redact_mod.scan_known(body.scopes, body.text)}


class PurgeIn(BaseModel):
    scopes: list[str] = Field(default=[], max_length=5000)   # file ids: their tokens and texts
    refs: list[str] = Field(default=[], max_length=20000)    # raw_ref of documents and request texts


@app.post("/purge")
def purge(body: PurgeIn) -> dict:
    """Erase a deleted client's raw files, raw texts and token values. Global tokens are never touched."""
    scopes = [s for s in body.scopes if s and s != redact_mod.GLOBAL]
    refs = [r for r in body.refs if r]
    out = {"files": 0, "raw_documents": 0, "raw_texts": 0, "tokens": 0}
    if not scopes and not refs:
        return out
    from sqlalchemy import bindparam
    with engine().begin() as conn:
        paths = []
        for col, vals in (("ref", refs), ("scope", scopes)):
            if vals:
                q = text(f"SELECT path FROM {vault()}.raw_documents WHERE {col} IN :v").bindparams(
                    bindparam("v", expanding=True))
                paths += [r[0] for r in conn.execute(q, {"v": vals})]
                for table, key in (("raw_documents", "raw_documents"), ("raw_texts", "raw_texts")):
                    q = text(f"DELETE FROM {vault()}.{table} WHERE {col} IN :v").bindparams(
                        bindparam("v", expanding=True))
                    out[key] += conn.execute(q, {"v": vals}).rowcount
        if scopes:
            q = text(f"DELETE FROM {vault()}.token_map WHERE scope IN :v").bindparams(bindparam("v", expanding=True))
            out["tokens"] = conn.execute(q, {"v": scopes}).rowcount
    for path in set(paths):
        f = Path(path)
        if f.is_file() and RAW_DIR in f.resolve().parents:  # only files the gateway stored itself
            f.unlink()
            out["files"] += 1
    return out


@app.post("/seed/suppliers")
def seed_suppliers() -> dict:
    """Tokenize the fictitious supplier master data (data/samples/generated/suppliers.json).

    Raw names, tax ids and IBANs stay in the gateway; the app receives tokens and amount ranges only.
    """
    import json
    import re

    path = Path(os.environ.get("SAMPLES_DIR", "/srv/data/samples")) / "generated" / "suppliers.json"
    if not path.exists():
        raise HTTPException(404, "suppliers.json not generated")
    out = []
    with engine().begin() as conn:
        for s in json.loads(path.read_text(encoding="utf-8")):
            out.append({
                "name_token": redact_mod._token_for(conn, redact_mod.GLOBAL, "SUPPLIER", s["name"].strip()),
                "tax_id_token": redact_mod._token_for(conn, redact_mod.GLOBAL, "MF", s["tax_id"].strip()),
                "known_iban_token": redact_mod._token_for(conn, redact_mod.GLOBAL, "IBAN",
                                                          re.sub(r"\s", "", s["known_iban"])),
                "usual_amount_range_m": s["usual_amount_range_m"], "first_seen": s["first_seen"]})
    return {"suppliers": out}

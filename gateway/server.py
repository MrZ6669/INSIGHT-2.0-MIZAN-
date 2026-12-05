"""Gateway service (internal network only): redaction, vault, and later extraction/OCR (phase 2).

It owns the vault. The app never reads raw values directly; it asks the gateway.
Gateway events are returned to the app, which is the single writer of the audit log.
"""
from __future__ import annotations

from fastapi import FastAPI
from pydantic import BaseModel, Field

from gateway import redact as redact_mod

app = FastAPI(title="INSIGHT gateway", docs_url=None, redoc_url=None)


class KnownName(BaseModel):
    value: str = Field(min_length=2, max_length=255)
    token: str | None = Field(default=None, max_length=32)
    kind: str = Field(default="CLIENT", pattern="^(CLIENT|SUPPLIER)$")


class RedactIn(BaseModel):
    scope: str = Field(max_length=36)
    text: str = Field(max_length=200_000)
    known_names: list[KnownName] = []


@app.get("/health")
def health() -> dict:
    return {"ok": True}


@app.post("/redact")
def redact(body: RedactIn) -> dict:
    return redact_mod.redact(body.scope, body.text, [n.model_dump() for n in body.known_names])

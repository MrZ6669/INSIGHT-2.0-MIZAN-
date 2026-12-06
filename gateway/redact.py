"""Redaction: replace identifiers and known names with stable per-file tokens ([IBAN_1], [CLIENT_1]...).

The token <-> value map is stored in the vault schema, which only gateway_user can read.
"""
from __future__ import annotations

import hashlib
import re
import uuid
from datetime import UTC, datetime

from sqlalchemy import bindparam, text

from gateway.db import engine, vault
from shared.patterns import find_identifiers


def _now() -> datetime:
    return datetime.now(UTC).replace(tzinfo=None)


def _token_for(conn, scope: str, kind: str, value: str, fixed_token: str | None = None) -> str:  # noqa: ANN001
    """Return the existing token for this value in this scope, or create the next one."""
    digest = hashlib.sha256(value.encode("utf-8")).hexdigest()
    existing = conn.execute(text(f"SELECT token FROM {vault()}.token_map WHERE scope=:s AND value_sha256=:h"),
                            {"s": scope, "h": digest}).scalar()
    if existing:
        return existing
    if fixed_token:
        token = fixed_token
        # Several spellings of one client (full / short name) share the same fixed token.
        if conn.execute(text(f"SELECT 1 FROM {vault()}.token_map WHERE scope=:s AND token=:t"),
                        {"s": scope, "t": token}).first():
            return token
    else:
        n = conn.execute(text(f"SELECT COUNT(*) FROM {vault()}.token_map WHERE scope=:s AND kind=:k"),
                         {"s": scope, "k": kind}).scalar()
        token = f"[{kind}_{n + 1}]"
    conn.execute(text(f"INSERT INTO {vault()}.token_map (scope, token, kind, value, value_sha256, created_at)"
                      " VALUES (:s, :t, :k, :v, :h, :c)"),
                 {"s": scope, "t": token, "k": kind, "v": value, "h": digest, "c": _now()})
    return token


def redact(scope: str, raw: str, known_names: list[dict]) -> dict:
    """Store the raw text in the vault and return the masked text plus counts (no values)."""
    counts: dict[str, int] = {}
    raw_ref = str(uuid.uuid4())
    with engine().begin() as conn:
        conn.execute(text(f"INSERT INTO {vault()}.raw_texts (ref, scope, body, created_at) VALUES (:r,:s,:b,:c)"),
                     {"r": raw_ref, "s": scope, "b": raw, "c": _now()})
        masked = raw
        # 1) known names (client/supplier dictionary), longest first, case-insensitive.
        for name in sorted(known_names, key=lambda n: -len(n["value"])):
            rx = re.compile(re.escape(name["value"]), re.IGNORECASE)
            if rx.search(masked):
                tok = _token_for(conn, scope, name.get("kind", "CLIENT"), name["value"], name.get("token"))
                masked, n = rx.subn(tok, masked)
                counts[name.get("kind", "CLIENT")] = counts.get(name.get("kind", "CLIENT"), 0) + n
        # 2) identifier patterns, replaced from the end so offsets stay valid.
        for kind, start, end in reversed(find_identifiers(masked)):
            tok = _token_for(conn, scope, kind, masked[start:end])
            masked = masked[:start] + tok + masked[end:]
            counts[kind] = counts.get(kind, 0) + 1
    return {"raw_ref": raw_ref, "masked": masked, "counts": counts}


GLOBAL = "global"  # document entities (suppliers, tax ids, IBANs) keep one token across files


def _same_name(a: str | None, b: str | None) -> bool:
    """Exact or fuzzy (rapidfuzz >= 90) name match, tolerant to OCR noise."""
    if not a or not b:
        return False
    from rapidfuzz import fuzz
    return fuzz.ratio(a.lower().strip(), b.lower().strip()) >= 90


def mask_invoice(fields: dict, client_names: list[dict]) -> dict:
    """Replace names, tax ids and the IBAN of an extracted invoice by global tokens.

    Returns the masked invoice plus `direction` (sales if the seller is the firm's client).
    Pattern checks on the tax id are done here, on the raw value, before it is tokenized.
    """
    from shared.patterns import PATTERNS
    mf_rx = dict(PATTERNS)["MF"]
    client = client_names[0] if client_names else None
    out = {k: fields.get(k) for k in ("number", "date", "lines", "ht_m", "vat_m", "timbre_m", "ttc_m",
                                       "schema_ok", "schema_errors")}
    with engine().begin() as conn:
        def tok(kind: str, value: str | None, fixed: str | None = None) -> str | None:
            return _token_for(conn, GLOBAL, kind, value.strip(), fixed) if value else None

        seller_is_client = client is not None and _same_name(fields.get("seller_name"), client["value"])
        buyer_is_client = client is not None and _same_name(fields.get("buyer_name"), client["value"])
        out["direction"] = "sales" if seller_is_client else "purchase" if buyer_is_client else "unknown"
        seller_kind = "CLIENT" if seller_is_client else "SUPPLIER"
        buyer_kind = "CLIENT" if buyer_is_client else "SUPPLIER"
        # A fuzzy match on the client stores the client's official name, never the OCR spelling
        # (otherwise "CafX Ribat" would come back in every letter to the client).
        out["seller_token"] = tok(seller_kind, client["value"] if seller_is_client else fields.get("seller_name"),
                                  client.get("token") if seller_is_client else None)
        out["buyer_token"] = tok(buyer_kind, client["value"] if buyer_is_client else fields.get("buyer_name"),
                                 client.get("token") if buyer_is_client else None)
        out["seller_tax_id_token"] = tok("MF", fields.get("seller_tax_id"))
        out["seller_tax_id_present"] = bool(fields.get("seller_tax_id"))
        out["seller_tax_id_format_ok"] = bool(fields.get("seller_tax_id")
                                              and mf_rx.fullmatch(fields["seller_tax_id"].strip()))
        out["iban_token"] = tok("IBAN", re.sub(r"\s", "", fields["iban"]) if fields.get("iban") else None)
    return out


def rehydrate(scopes: list[str], text_in: str) -> str:
    """Replace tokens by their real values (for display to the accountant / the final client message)."""
    tokens = set(re.findall(r"\[[A-Z]+_\d+\]", text_in))
    if not tokens:
        return text_in
    with engine().connect() as conn:
        rows = conn.execute(text(f"SELECT scope, token, value FROM {vault()}.token_map "
                                 "WHERE token IN :t AND scope IN :s").bindparams(
            bindparam("t", expanding=True), bindparam("s", expanding=True)),
            {"t": list(tokens), "s": scopes}).all()
    order = {s: i for i, s in enumerate(scopes)}  # first scope wins (file scope before global)
    best: dict[str, tuple[int, str]] = {}
    for scope, token, value in rows:
        if token not in best or order[scope] < best[token][0]:
            best[token] = (order[scope], value)
    for token, (_, value) in best.items():
        text_in = text_in.replace(token, value)
    return text_in


def scan_known(scopes: list[str], text_in: str) -> dict:
    """Count vault values (for these scopes) that appear in `text_in`. Returns counts per kind, no values."""
    low = text_in.lower()
    counts: dict[str, int] = {}
    with engine().connect() as conn:
        rows = conn.execute(text(f"SELECT kind, value FROM {vault()}.token_map WHERE scope IN :s").bindparams(
            bindparam("s", expanding=True)), {"s": scopes}).all()
    for kind, value in rows:
        v = value.lower().strip()
        # Names are also caught by their first two words ("Dar Yasmine" for the full company name).
        short = " ".join(v.split()[:2]) if kind in ("CLIENT", "SUPPLIER") else ""
        if (len(v) >= 3 and (v in low or (kind == "IBAN" and v in re.sub(r"\s", "", low)))) or \
                (len(short) >= 8 and re.search(rf"(?<!\w){re.escape(short)}(?!\w)", low)):
            counts[kind] = counts.get(kind, 0) + 1
    return counts

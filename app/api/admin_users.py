"""Admin: user accounts and system status. The admin cannot approve, send or read client files."""
from __future__ import annotations

from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import text

from app import audit, config, db, gateway_client
from app.api.auth import User, admin_user, create_user, hash_password
from app.llm import cloud_client, ollama_client

router = APIRouter(prefix="/api/admin", tags=["admin"])


class NewUser(BaseModel):
    username: str = Field(min_length=3, max_length=64, pattern=r"^[a-z0-9._-]+$")
    password: str = Field(min_length=10, max_length=256)
    role: Literal["client", "accountant", "admin"]
    client_id: str | None = Field(default=None, max_length=36)
    locale: Literal["fr", "ar", "en"] = "fr"
    full_name: str | None = Field(default=None, max_length=150)
    email: str | None = Field(default=None, max_length=180, pattern=r"^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$")
    phone: str | None = Field(default=None, max_length=40)


class ProfileIn(BaseModel):
    full_name: str | None = Field(default=None, max_length=150)
    email: str | None = Field(default=None, max_length=180, pattern=r"^([^@\s]+@[^@\s]+\.[A-Za-z]{2,})?$")
    phone: str | None = Field(default=None, max_length=40)
    locale: Literal["fr", "ar", "en"] | None = None


class ActiveIn(BaseModel):
    active: bool


class PasswordIn(BaseModel):
    password: str = Field(min_length=10, max_length=256)


@router.get("/users")
def list_users(_: User = Depends(admin_user)) -> list[dict]:
    with db.engine().connect() as conn:
        rows = conn.execute(text("SELECT u.username, u.role, u.client_id, c.display_name AS client_name, u.locale,"
                                 " u.active, u.created_at, u.full_name, u.email, u.phone, u.last_login_at FROM users u LEFT JOIN clients c ON c.id = u.client_id"
                                 " ORDER BY FIELD(u.role, 'admin', 'accountant', 'client'), u.username")).mappings()
        return [{**dict(r), "active": bool(r["active"]), "created_at": r["created_at"].isoformat() + "Z",
                 "last_login_at": r["last_login_at"] and r["last_login_at"].isoformat() + "Z"} for r in rows]


@router.get("/clients")
def list_clients(_: User = Depends(admin_user)) -> list[dict]:
    """Client companies to link a client account to (names only)."""
    with db.engine().connect() as conn:
        return [dict(r) for r in conn.execute(text("SELECT id, display_name FROM clients ORDER BY display_name"))
                .mappings()]


@router.post("/users", status_code=201)
def add_user(body: NewUser, admin: User = Depends(admin_user)) -> dict:
    try:
        create_user(body.username, body.password, body.role, body.client_id or None, body.locale)
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    with db.engine().begin() as conn:
        conn.execute(text("UPDATE users SET full_name=:n, email=:e, phone=:p WHERE username=:u"),
                     {"n": body.full_name, "e": body.email, "p": body.phone, "u": body.username})
    audit.write("user.created", actor="admin", actor_id=admin.username, step="admin",
                input_summary=f"user={body.username} role={body.role}")
    return {"username": body.username}


def _update(username: str, sql: str, params: dict, action: str, admin: User, summary: str) -> dict:
    with db.engine().begin() as conn:
        n = conn.execute(text(sql), {**params, "u": username}).rowcount
    if not n:
        raise HTTPException(404, "user not found")
    audit.write(action, actor="admin", actor_id=admin.username, step="admin", input_summary=f"user={username} {summary}")
    return {"username": username}


@router.post("/users/{username}/active")
def set_active(username: str, body: ActiveIn, admin: User = Depends(admin_user)) -> dict:
    if username == admin.username and not body.active:
        raise HTTPException(409, "you cannot deactivate your own account")
    return _update(username, "UPDATE users SET active = :a WHERE username = :u", {"a": int(body.active)},
                   "user.activated" if body.active else "user.deactivated", admin, f"active={body.active}")


@router.post("/users/{username}/password")
def set_password(username: str, body: PasswordIn, admin: User = Depends(admin_user)) -> dict:
    return _update(username, "UPDATE users SET password_hash = :h WHERE username = :u",
                   {"h": hash_password(body.password)}, "user.password_reset", admin, "")


@router.get("/status")
def status(_: User = Depends(admin_user)) -> dict:
    try:
        with db.engine().connect() as conn:
            conn.execute(text("SELECT 1"))
        db_ok = True
    except Exception:
        db_ok = False
    s = config.settings
    return {"db": db_ok, "gateway": gateway_client.health(), "local_model": ollama_client.is_up(),
            "local_model_name": s.ollama_model, "llm_mode": s.llm_mode,
            "cloud_model": s.gemini_model or None, "cloud_configured": bool(s.gemini_api_key and s.gemini_model),
            "cloud_pause_s": cloud_client.pause_remaining()}


@router.put("/users/{username}")
def edit_profile(username: str, body: ProfileIn, admin: User = Depends(admin_user)) -> dict:
    fields = body.model_dump(exclude_none=True)
    if not fields:
        raise HTTPException(422, "nothing to change")
    sets = ", ".join(f"{k} = :{k}" for k in fields)
    return _update(username, f"UPDATE users SET {sets} WHERE username = :u", fields, "user.updated", admin,
                   "keys=" + ",".join(sorted(fields)))

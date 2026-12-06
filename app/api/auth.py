"""Login and roles: client (own portal), accountant (files, approvals), admin (users, audit, system).

Session = signed, HttpOnly, SameSite=Strict cookie holding the username only; the role, client link and
"active" flag are read from the database on every request, so a change by the admin applies at once.
State-changing requests also need the header `X-Requested-With: insight-ui` (CSRF middleware in main.py).

Dependencies: `current_user` = accountant (all file, approval and alert endpoints);
`staff_user` = accountant or admin (audit, trust view); `admin_user`; `client_user` (portal).
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Literal

from argon2 import PasswordHasher
from argon2.exceptions import VerificationError
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from itsdangerous import BadSignature, URLSafeTimedSerializer
from pydantic import BaseModel, Field
from sqlalchemy import text

from app import audit, config, db
from app.models import LoginIn

router = APIRouter(prefix="/api/auth", tags=["auth"])
COOKIE = "insight_session"
MAX_AGE = 12 * 3600
ROLES = ("client", "accountant", "admin")
LOCALES = ("fr", "ar", "en")
_hasher = PasswordHasher()


@dataclass(frozen=True)
class User:
    username: str
    role: str
    client_id: str | None
    locale: str


def _serializer() -> URLSafeTimedSerializer:
    if not config.settings.app_secret_key:
        raise RuntimeError("APP_SECRET_KEY is not set")
    return URLSafeTimedSerializer(config.settings.app_secret_key, salt="insight-session")


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def create_user(username: str, password: str, role: str, client_id: str | None = None, locale: str = "fr") -> None:
    """Insert one user (argon2 hash, never the password). Raises ValueError on bad input or duplicates."""
    if role not in ROLES or locale not in LOCALES:
        raise ValueError("bad role or locale")
    if (role == "client") != bool(client_id):
        raise ValueError("a client user needs a client_id, staff users must not have one")
    with db.engine().begin() as conn:
        if conn.execute(text("SELECT 1 FROM users WHERE username = :u"), {"u": username}).first():
            raise ValueError("username already exists")
        if client_id and not conn.execute(text("SELECT 1 FROM clients WHERE id = :c"), {"c": client_id}).first():
            raise ValueError("unknown client")
        conn.execute(text("INSERT INTO users (username, password_hash, role, client_id, locale, active, created_at)"
                          " VALUES (:u, :h, :r, :c, :l, 1, :t)"),
                     {"u": username, "h": hash_password(password), "r": role, "c": client_id, "l": locale,
                      "t": datetime.now(UTC).replace(tzinfo=None)})


def _ensure(username: str, password: str, role: str, client_id: str | None = None) -> None:
    if not password:
        return
    with db.engine().connect() as conn:
        if conn.execute(text("SELECT 1 FROM users WHERE username = :u"), {"u": username}).first():
            return
    create_user(username, password, role, client_id)
    audit.write("user.created", actor="system", actor_id=username, step="auth", input_summary=f"role={role}")


def ensure_users() -> None:
    """Demo accounts from .env, created on first start only: comptable, admin, and one login per client
    (username = client id without "c-", e.g. "bluecoast"). A missing password = no account."""
    s = config.settings
    _ensure("comptable", s.accountant_password, "accountant")
    _ensure("admin", s.admin_password, "admin")
    with db.engine().connect() as conn:
        clients = [r[0] for r in conn.execute(text("SELECT id FROM clients ORDER BY id"))]
    for cid in clients:
        _ensure(cid.removeprefix("c-"), s.demo_client_password, "client", cid)


ensure_accountant = ensure_users  # older name, kept for callers


def session_user(request: Request) -> User:
    """FastAPI dependency: the logged-in, active user of any role, or 401."""
    token = request.cookies.get(COOKIE)
    if not token:
        raise HTTPException(401, "not authenticated")
    try:
        username = _serializer().loads(token, max_age=MAX_AGE)["u"]
    except (BadSignature, KeyError, TypeError) as exc:
        raise HTTPException(401, "not authenticated") from exc
    with db.engine().connect() as conn:
        r = conn.execute(text("SELECT username, role, client_id, locale FROM users WHERE username = :u AND active = 1"),
                         {"u": username}).first()
    if r is None:
        raise HTTPException(401, "not authenticated")
    return User(*r)


def _role(*allowed: str):  # noqa: ANN202
    def dep(user: User = Depends(session_user)) -> User:
        if user.role not in allowed:
            raise HTTPException(403, "forbidden for this role")
        return user
    return dep


def current_user(user: User = Depends(_role("accountant"))) -> str:
    """Accountant only (files, approvals, alerts, notes, exports). Returns the username."""
    return user.username


def staff_user(user: User = Depends(_role("accountant", "admin"))) -> User:
    return user


def admin_user(user: User = Depends(_role("admin"))) -> User:
    return user


def client_user(user: User = Depends(_role("client"))) -> User:
    return user


def _profile(username: str) -> dict:
    with db.engine().connect() as conn:
        r = conn.execute(text("SELECT u.username, u.role, u.client_id, u.locale, c.display_name, u.full_name, u.email"
                              " FROM users u"
                              " LEFT JOIN clients c ON c.id = u.client_id WHERE u.username = :u"),
                         {"u": username}).mappings().first()
    return {"username": r["username"], "role": r["role"], "client_id": r["client_id"], "locale": r["locale"],
            "client_name": r["display_name"], "full_name": r["full_name"], "email": r["email"]}


@router.post("/login")
def login(body: LoginIn, response: Response) -> dict:
    with db.engine().connect() as conn:
        row = conn.execute(text("SELECT password_hash, role FROM users WHERE username = :u AND active = 1"),
                           {"u": body.username}).first()
    try:
        ok = row is not None and _hasher.verify(row[0], body.password)
    except VerificationError:
        ok = False
    actor = row[1] if ok and row[1] in ("client", "admin") else "accountant"
    audit.write("auth.login", actor=actor, actor_id=body.username[:64], step="auth",
                result="ok" if ok else "blocked", reason=None if ok else "bad credentials")
    if not ok:
        raise HTTPException(401, "Identifiant ou mot de passe incorrect")
    with db.engine().begin() as conn:
        conn.execute(text("UPDATE users SET last_login_at = UTC_TIMESTAMP(6) WHERE username = :u"), {"u": body.username})
    response.set_cookie(COOKIE, _serializer().dumps({"u": body.username}), max_age=MAX_AGE,
                        httponly=True, samesite="strict", secure=False, path="/")
    return _profile(body.username)


@router.post("/logout")
def logout(response: Response, user: User = Depends(session_user)) -> dict:
    response.delete_cookie(COOKIE, path="/")
    audit.write("auth.logout", actor=user.role, actor_id=user.username, step="auth")
    return {"ok": True}


@router.get("/me")
def me(user: User = Depends(session_user)) -> dict:
    return _profile(user.username)


class PasswordIn(BaseModel):
    current: str = Field(min_length=1, max_length=200)
    new: str = Field(min_length=10, max_length=200)


@router.post("/me/password")
def change_password(body: PasswordIn, user: User = Depends(session_user)) -> dict:
    """The user changes their own password: the current one is checked; only the argon2 hash is stored."""
    with db.engine().connect() as conn:
        row = conn.execute(text("SELECT password_hash FROM users WHERE username = :u AND active = 1"),
                           {"u": user.username}).first()
    try:
        ok = row is not None and _hasher.verify(row[0], body.current)
    except VerificationError:
        ok = False
    audit.write("auth.password_changed", actor=user.role, actor_id=user.username, step="auth",
                result="ok" if ok else "blocked", reason=None if ok else "wrong current password")
    if not ok:
        raise HTTPException(403, "Mot de passe actuel incorrect")
    with db.engine().begin() as conn:
        conn.execute(text("UPDATE users SET password_hash = :h WHERE username = :u"),
                     {"h": hash_password(body.new), "u": user.username})
    return {"ok": True}


class LocaleIn(BaseModel):
    locale: Literal["fr", "ar", "en"]


@router.post("/me/locale")
def set_locale(body: LocaleIn, user: User = Depends(session_user)) -> dict:
    with db.engine().begin() as conn:
        conn.execute(text("UPDATE users SET locale = :l WHERE username = :u"), {"l": body.locale, "u": user.username})
    return _profile(user.username)

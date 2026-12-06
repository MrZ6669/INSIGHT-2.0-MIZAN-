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
from app.security import ratelimit
from app.security.inputs import CompanyName, Email, Password, PersonName, Phone, Username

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


def _ip(request: Request) -> str:
    return request.client.host if request.client else "unknown"


@router.post("/login")
def login(body: LoginIn, request: Request, response: Response) -> dict:
    key = f"{_ip(request)}|{body.username[:64].lower()}"
    wait = ratelimit.blocked("login_failed", key)
    if wait:  # password guessing: too many failures for this account from this address
        audit.write("auth.login", actor="accountant", actor_id=body.username[:64], step="auth", result="blocked",
                    reason="too many failed attempts")
        raise HTTPException(429, f"Trop de tentatives. Réessayez dans {wait // 60 + 1} min.",
                            headers={"Retry-After": str(wait)})
    with db.engine().connect() as conn:
        row = conn.execute(text("SELECT password_hash, role, active, pending_approval FROM users WHERE username = :u"),
                           {"u": body.username}).first()
    try:
        ok = row is not None and _hasher.verify(row[0], body.password)
    except VerificationError:
        ok = False
    pending = ok and not row[2] and bool(row[3])
    ok = ok and bool(row[2])
    actor = row[1] if row is not None and row[1] in ("client", "admin") else "accountant"
    audit.write("auth.login", actor=actor, actor_id=body.username[:64], step="auth",
                result="ok" if ok else "blocked",
                reason=None if ok else "account pending approval" if pending else "bad credentials")
    if pending:  # right password, not approved yet: say so (the password proves it is the owner asking)
        raise HTTPException(403, "Compte en attente de validation par l'administrateur")
    if not ok:
        ratelimit.hit("login_failed", key)
        raise HTTPException(401, "Identifiant ou mot de passe incorrect")
    ratelimit.clear("login_failed", key)
    with db.engine().begin() as conn:
        conn.execute(text("UPDATE users SET last_login_at = UTC_TIMESTAMP(6) WHERE username = :u"), {"u": body.username})
    response.set_cookie(COOKIE, _serializer().dumps({"u": body.username}), max_age=MAX_AGE,
                        httponly=True, samesite="strict", secure=False, path="/")
    return _profile(body.username)


class SignupIn(BaseModel):
    """A new client company registers. Every field is checked on the server (app/security/inputs.py)."""
    full_name: PersonName
    email: Email
    phone: Phone
    company_name: CompanyName
    city: str | None = Field(default=None, max_length=120, pattern=r"^[^\x00-\x1f<>]*$")
    username: Username
    password: Password
    locale: Literal["fr", "ar", "en"] = "fr"


@router.post("/signup", status_code=201)
def signup(body: SignupIn, request: Request) -> dict:
    """Self sign-up for a client company. The account is created INACTIVE (pending_approval) with its company
    in 'onboarding'; an admin approves it in "Utilisateurs". No session is opened here."""
    ip = _ip(request)
    wait = ratelimit.blocked("signup", ip)
    if wait:
        audit.write("auth.signup", actor="client", actor_id=body.username, step="auth", result="blocked",
                    reason="too many sign-ups from this address")
        raise HTTPException(429, f"Trop d'inscriptions. Réessayez dans {wait // 60 + 1} min.",
                            headers={"Retry-After": str(wait)})
    if body.password.lower() == body.username or body.username in body.password.lower():
        raise HTTPException(422, "Le mot de passe ne doit pas contenir l'identifiant")
    from app import platform  # local import: platform imports this module
    with db.engine().connect() as conn:
        if conn.execute(text("SELECT 1 FROM users WHERE username = :u"), {"u": body.username}).first():
            raise HTTPException(409, "Cet identifiant est déjà utilisé")
        if conn.execute(text("SELECT 1 FROM users WHERE email = :e"), {"e": body.email}).first():
            raise HTTPException(409, "Un compte existe déjà avec cet e-mail")
    ratelimit.hit("signup", ip)
    try:
        company = platform.create_company({"display_name": body.company_name, "city": body.city or None,
                                           "contact_person": body.full_name, "contact_email": body.email,
                                           "contact_phone": body.phone, "status": "onboarding",
                                           "preferred_language": body.locale}, f"signup:{body.username}")
    except platform.SettingsError as exc:
        raise HTTPException(409, "Cette entreprise est déjà enregistrée : contactez le cabinet") from exc
    create_user(body.username, body.password, "client", company["id"], body.locale)
    with db.engine().begin() as conn:
        conn.execute(text("UPDATE users SET active = 0, pending_approval = 1, full_name = :n, email = :e,"
                          " phone = :p WHERE username = :u"),
                     {"n": body.full_name, "e": body.email, "p": body.phone, "u": body.username})
    audit.write("auth.signup", actor="client", actor_id=body.username, step="auth",
                input_summary=f"client={company['id']} pending approval")
    platform.notify_role("admin", "signupPending", {"user": body.username, "company": body.company_name},
                         "/admin/users")
    return {"status": "pending", "username": body.username}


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
    new: Password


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

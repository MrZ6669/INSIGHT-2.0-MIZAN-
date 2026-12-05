"""Login for the single demo accountant ("comptable").

Session = signed, HttpOnly, SameSite=Strict cookie. State-changing requests also need the header
`X-Requested-With: insight-ui` (checked by the CSRF middleware in main.py).
"""
from __future__ import annotations

from datetime import UTC, datetime

from argon2 import PasswordHasher
from argon2.exceptions import VerificationError
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from itsdangerous import BadSignature, URLSafeTimedSerializer
from sqlalchemy import text

from app import audit, config, db
from app.models import LoginIn

router = APIRouter(prefix="/api/auth", tags=["auth"])
COOKIE = "insight_session"
MAX_AGE = 12 * 3600
_hasher = PasswordHasher()


def _serializer() -> URLSafeTimedSerializer:
    if not config.settings.app_secret_key:
        raise RuntimeError("APP_SECRET_KEY is not set")
    return URLSafeTimedSerializer(config.settings.app_secret_key, salt="insight-session")


def ensure_accountant() -> None:
    """Create user 'comptable' from ACCOUNTANT_PASSWORD on first start (argon2 hash, never the password)."""
    if not config.settings.accountant_password:
        return
    with db.engine().begin() as conn:
        exists = conn.execute(text("SELECT 1 FROM users WHERE username = 'comptable'")).scalar()
        if exists:
            return
        conn.execute(text("INSERT INTO users VALUES ('comptable', :h, 'accountant', :t)"),
                     {"h": _hasher.hash(config.settings.accountant_password),
                      "t": datetime.now(UTC).replace(tzinfo=None)})
    audit.write("user.created", actor="system", actor_id="comptable", step="auth")


def current_user(request: Request) -> str:
    """FastAPI dependency: the logged-in username, or 401."""
    token = request.cookies.get(COOKIE)
    if not token:
        raise HTTPException(401, "not authenticated")
    try:
        return _serializer().loads(token, max_age=MAX_AGE)["u"]
    except (BadSignature, KeyError, TypeError) as exc:
        raise HTTPException(401, "not authenticated") from exc


@router.post("/login")
def login(body: LoginIn, response: Response) -> dict:
    with db.engine().connect() as conn:
        h = conn.execute(text("SELECT password_hash FROM users WHERE username = :u"),
                         {"u": body.username}).scalar()
    try:
        ok = h is not None and _hasher.verify(h, body.password)
    except VerificationError:
        ok = False
    audit.write("auth.login", actor="accountant", actor_id=body.username[:64], step="auth",
                result="ok" if ok else "blocked", reason=None if ok else "bad credentials")
    if not ok:
        raise HTTPException(401, "Identifiant ou mot de passe incorrect")
    response.set_cookie(COOKIE, _serializer().dumps({"u": body.username}), max_age=MAX_AGE,
                        httponly=True, samesite="strict", secure=False, path="/")
    return {"username": body.username}


@router.post("/logout")
def logout(response: Response, user: str = Depends(current_user)) -> dict:
    response.delete_cookie(COOKIE, path="/")
    audit.write("auth.logout", actor="accountant", actor_id=user, step="auth")
    return {"ok": True}


@router.get("/me")
def me(user: str = Depends(current_user)) -> dict:
    return {"username": user}

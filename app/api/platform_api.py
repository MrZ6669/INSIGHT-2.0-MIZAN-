"""Endpoints adapted from the team's ComptaFlow backend: notifications (every role, own only), client
companies, accountants and assignment, platform settings and the permission matrix (admin), and the
client's own company profile. The server checks the role on every route."""
from __future__ import annotations

from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app import platform
from app.api.auth import User, admin_user, client_user, session_user

router = APIRouter(prefix="/api", tags=["platform"])
EMAIL = r"^([^@\s]+@[^@\s]+\.[A-Za-z]{2,})?$"


def _422(fn, *a, **kw):  # noqa: ANN001, ANN002, ANN003, ANN202
    try:
        return fn(*a, **kw)
    except platform.SettingsError as exc:
        raise HTTPException(422, str(exc)) from exc
    except KeyError as exc:
        raise HTTPException(404, "not found") from exc


# ---- notifications: every role, only one's own
@router.get("/notifications")
def my_notifications(user: User = Depends(session_user)) -> dict:
    return platform.notifications(user.username)


class ReadIn(BaseModel):
    ids: list[str] | None = Field(default=None, max_length=200)


@router.post("/notifications/read")
def read(body: ReadIn, user: User = Depends(session_user)) -> dict:
    platform.mark_read(user.username, body.ids)
    return platform.notifications(user.username)


@router.get("/platform")
def public_settings(_: User = Depends(session_user)) -> dict:
    s = platform.settings()
    return {"platform_name": s["platform_name"], "support_email": s["support_email"],
            "allow_client_self_upload": s["allow_client_self_upload"]}


# ---- admin: companies, accountants, settings, permissions
class CompanyIn(BaseModel):
    display_name: str | None = Field(default=None, min_length=2, max_length=255)
    tax_id: str | None = Field(default=None, max_length=40)
    rne_number: str | None = Field(default=None, max_length=40)
    sector: Literal["services", "goods", "mixed"] | None = None
    regime: Literal["reel", "forfait"] | None = None
    city: str | None = Field(default=None, max_length=120)
    contact_person: str | None = Field(default=None, max_length=150)
    contact_email: str | None = Field(default=None, max_length=180, pattern=EMAIL)
    contact_phone: str | None = Field(default=None, max_length=40)
    status: Literal["active", "onboarding", "suspended"] | None = None
    preferred_language: Literal["fr", "ar", "en", "darija"] | None = None
    vat_registered: bool | None = None


@router.get("/admin/companies")
def companies(_: User = Depends(admin_user)) -> list[dict]:
    return platform.companies()


@router.post("/admin/companies", status_code=201)
def create_company(body: CompanyIn, admin: User = Depends(admin_user)) -> dict:
    if not body.display_name:
        raise HTTPException(422, "display_name required")
    return _422(platform.create_company, body.model_dump(), admin.username)


@router.put("/admin/companies/{client_id}")
def update_company(client_id: str, body: CompanyIn, admin: User = Depends(admin_user)) -> dict:
    return _422(platform.update_company, client_id, body.model_dump(exclude_none=True), "admin", admin.username)


@router.get("/admin/accountants")
def accountants(_: User = Depends(admin_user)) -> list[dict]:
    return platform.accountants()


class AssignIn(BaseModel):
    client_ids: list[str] = Field(max_length=500)


@router.put("/admin/accountants/{username}/clients")
def assign(username: str, body: AssignIn, admin: User = Depends(admin_user)) -> dict:
    return {"clients": _422(platform.assign, username, body.client_ids, admin.username)}


@router.get("/admin/settings")
def get_settings(_: User = Depends(admin_user)) -> dict:
    return platform.settings()


@router.put("/admin/settings")
def put_settings(body: dict, admin: User = Depends(admin_user)) -> dict:
    return _422(platform.update_settings, body, admin.username)


@router.get("/admin/permissions")
def permissions(_: User = Depends(admin_user)) -> dict:
    return platform.PERMISSIONS


# ---- client: own company profile, contact editable
class ContactIn(BaseModel):
    contact_person: str | None = Field(default=None, max_length=150)
    contact_email: str | None = Field(default=None, max_length=180, pattern=EMAIL)
    contact_phone: str | None = Field(default=None, max_length=40)


@router.get("/portal/profile")
def my_company(user: User = Depends(client_user)) -> dict:
    c = platform.company_by_id(user.client_id)
    c.pop("tax_id_format_ok", None)
    return c


@router.patch("/portal/profile")
def my_contact(body: ContactIn, user: User = Depends(client_user)) -> dict:
    c = _422(platform.update_company, user.client_id, body.model_dump(exclude_none=True), "client", user.username,
             allowed=platform.CONTACT)
    c.pop("tax_id_format_ok", None)
    return c

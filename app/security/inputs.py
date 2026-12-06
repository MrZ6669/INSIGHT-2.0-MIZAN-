"""Input rules shared by every form that writes people or company data (sign-up, admin, profiles).

The server is the only judge: the React app repeats these rules only to show errors early.
Each type is a Pydantic Annotated type: a bad value is a 422 with a clear message, never stored.
SQL injection is handled elsewhere by design (every query uses bound parameters); these rules add
a second layer: no control characters, bounded lengths, strict formats.
"""
from __future__ import annotations

import re
from typing import Annotated

from pydantic import AfterValidator, BeforeValidator

CONTROL = re.compile(r"[\x00-\x1f\x7f]")
PHONE_DIGITS = re.compile(r"^\+216(\d{8})$")
EMAIL_RX = re.compile(r"^[A-Za-z0-9._%+\-]+@[A-Za-z0-9\-]+(\.[A-Za-z0-9\-]+)*\.[A-Za-z]{2,}$")
USERNAME_RX = re.compile(r"^[a-z0-9][a-z0-9._\-]{2,63}$")
NAME_EXTRA = set(" .'-’")
COMPANY_EXTRA = set(" .'-’&,()/+")


def _blank_to_none(v: object) -> object:
    """'' (and a bare '+216' prefix left in a phone field) mean "not given"."""
    return None if isinstance(v, str) and re.sub(r"[\s.\-]", "", v) in ("", "+216") else v


def _clean(v: str) -> str:
    if CONTROL.search(v):
        raise ValueError("caractères de contrôle interdits")
    return v.strip()


def phone(v: str) -> str:
    """'+216' followed by exactly 8 digits (spaces, dots and dashes ignored). Stored as '+216 XX XXX XXX'."""
    compact = re.sub(r"[\s.\-]", "", _clean(v))
    m = PHONE_DIGITS.fullmatch(compact)
    if not m:
        raise ValueError("téléphone : +216 suivi de exactement 8 chiffres")
    d = m.group(1)
    return f"+216 {d[:2]} {d[2:5]} {d[5:]}"


def email(v: str) -> str:
    v = _clean(v).lower()
    if len(v) > 180 or not EMAIL_RX.fullmatch(v) or ".." in v:
        raise ValueError("adresse e-mail invalide")
    return v


def person_name(v: str) -> str:
    """Letters of any alphabet (Latin, accents, Arabic), spaces, . ' - ; at least 2 letters."""
    v = re.sub(r"\s+", " ", _clean(v))
    if not 2 <= len(v) <= 150 or sum(c.isalpha() for c in v) < 2 or any(
            not (c.isalpha() or c in NAME_EXTRA) for c in v):
        raise ValueError("nom : lettres, espaces, apostrophe ou tiret uniquement (2 à 150)")
    return v


def company_name(v: str) -> str:
    v = re.sub(r"\s+", " ", _clean(v))
    if not 2 <= len(v) <= 255 or sum(c.isalpha() for c in v) < 2 or any(
            not (c.isalnum() or c in COMPANY_EXTRA) for c in v):
        raise ValueError("raison sociale : lettres, chiffres et . , ' - & ( ) / uniquement (2 à 255)")
    return v


def username(v: str) -> str:
    v = _clean(v).lower()
    if not USERNAME_RX.fullmatch(v):
        raise ValueError("identifiant : 3 à 64 caractères a-z, 0-9, . _ - (commence par une lettre ou un chiffre)")
    return v


def password(v: str) -> str:
    """10 to 128 characters, at least one letter and one digit. Never stripped (spaces count)."""
    if CONTROL.search(v):
        raise ValueError("caractères de contrôle interdits")
    if not 10 <= len(v) <= 128 or not re.search(r"[A-Za-z]", v) or not re.search(r"\d", v):
        raise ValueError("mot de passe : 10 caractères minimum, avec au moins une lettre et un chiffre")
    return v


def free_text(max_len: int):  # noqa: ANN201 - returns a validator
    def check(v: str) -> str:
        v = _clean(v)
        if len(v) > max_len:
            raise ValueError(f"{max_len} caractères maximum")
        return v
    return check


Phone = Annotated[str, AfterValidator(phone)]
Email = Annotated[str, AfterValidator(email)]
PersonName = Annotated[str, AfterValidator(person_name)]
CompanyName = Annotated[str, AfterValidator(company_name)]
Username = Annotated[str, AfterValidator(username)]
Password = Annotated[str, AfterValidator(password)]
# Optional variants: an empty string means "not given".
OptPhone = Annotated[Phone | None, BeforeValidator(_blank_to_none)]
OptEmail = Annotated[Email | None, BeforeValidator(_blank_to_none)]
OptPersonName = Annotated[PersonName | None, BeforeValidator(_blank_to_none)]
OptCompanyName = Annotated[CompanyName | None, BeforeValidator(_blank_to_none)]

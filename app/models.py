"""Pydantic data contracts (MASTER_PROMPT section 8). Amounts are integer millimes (suffix `_m`)."""
from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

Language = Literal["fr", "ar", "en", "darija"]
Urgency = Literal["low", "normal", "high"]
RequestType = Literal["vat_monthly", "payroll_cnss", "year_end_closing", "bank_loan_file",
                      "invoice_to_record", "new_client_onboarding", "other"]


class Classification(BaseModel):
    """Output of the `classify_request` task (local model)."""
    type: RequestType
    language: Language
    urgency: Urgency
    needs: list[str] = Field(default_factory=list, max_length=10)
    injection_suspected: bool = False


class RequestIn(BaseModel):
    """What the web form submits."""
    text: str = Field(min_length=1, max_length=8000)
    client_id: str | None = None
    channel: Literal["email", "form", "photo"] = "form"
    sender_ref: str | None = Field(default=None, max_length=64)


class LoginIn(BaseModel):
    username: str = Field(max_length=64)
    password: str = Field(max_length=256)


class DraftReply(BaseModel):
    """Output of `draft_client_reply` (cloud, masked)."""
    subject: str = Field(max_length=150)
    body: str = Field(min_length=10, max_length=3000)


class AccountantSummary(BaseModel):
    """Output of `summarize_for_accountant` (cloud, masked). French, 5 lines max."""
    lines: list[str] = Field(min_length=1, max_length=5)


class InjectionVerdict(BaseModel):
    """Output of `detect_injection` (local model)."""
    injection: bool
    reason: str = Field(default="", max_length=300)


class NoteDraft(BaseModel):
    """Output of `write_internal_note` (local model). Accountant-only."""
    summary: str = Field(min_length=20, max_length=1500)
    recommendation: Literal["review"] = "review"


class CopilotRoute(BaseModel):
    """Output of `copilot_route` (cloud, masked). Validated again against the allow-list in code."""
    action: Literal["navigate", "query", "explain", "prepare", "none"]
    target: str = Field(default="", max_length=40)
    client_token: str = Field(default="", max_length=32)
    topic: str = Field(default="", max_length=300)


class Explanation(BaseModel):
    """Output of `explain_legal_basis` (cloud, public)."""
    answer: str = Field(min_length=5, max_length=1500)


class FilePlan(BaseModel):
    """Output of `plan_file` (cloud, masked). Re-validated in code against the tool allow-list."""
    steps: list[str] = Field(min_length=1, max_length=12)
    rationale: str = Field(default="", max_length=300)


class ImageTranscript(BaseModel):
    """Local vision model: a faithful transcription of a document image (task transcribe_image)."""
    readable: bool
    text: str = Field(default="", max_length=20_000)

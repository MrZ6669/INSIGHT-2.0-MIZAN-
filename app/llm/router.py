"""LLM router: the single entry point for every model call (MASTER_PROMPT section 4.3).

Callers pass a registered task name, never a model name. The task's data class decides where the
call may go:
  SENSITIVE -> local model only. Local down -> LocalModelUnavailable (caller sets NEEDS_HUMAN).
  MASKED    -> cloud, but only after the leak scanner passes; otherwise re-routed to local.
  PUBLIC    -> cloud or local.
Every call is logged (task, class, target, model, prompt SHA-256 - never the prompt - duration,
tokens, result). Every output is validated with Pydantic; one retry with the error, then InvalidOutput.
"""
from __future__ import annotations

import hashlib
import json
import time
from collections import Counter
from dataclasses import dataclass
from pathlib import Path

from pydantic import BaseModel, ValidationError

from sqlalchemy import text

from app import audit, config, db, gateway_client
from app.llm import cache, cloud_client, leak_scanner, ollama_client
from app.llm.ollama_client import LocalModelUnavailable
from app.models import (AccountantSummary, Classification, CopilotRoute, DraftReply, Explanation, FilePlan,
                        ImageTranscript, InjectionVerdict, NoteDraft)

PROMPTS_DIR = Path(__file__).parent / "prompts"
SENSITIVE, MASKED, PUBLIC = "SENSITIVE", "MASKED", "PUBLIC"


@dataclass(frozen=True)
class Task:
    name: str
    data_class: str
    target: str  # "local" | "cloud"
    output: type[BaseModel]
    temperature: float = 0.0
    timeout_s: float = 60.0


# Each task is registered exactly once. New tasks are added here as their phase is built.
TASKS: dict[str, Task] = {t.name: t for t in [
    Task("classify_request", SENSITIVE, "local", Classification),
    Task("detect_injection", SENSITIVE, "local", InjectionVerdict),
    Task("write_internal_note", SENSITIVE, "local", NoteDraft),
    # A raw document image: real names, tax ids, IBANs. Local only, never cached, fails closed.
    Task("transcribe_image", SENSITIVE, "local", ImageTranscript, timeout_s=180),
    Task("draft_client_reply", MASKED, "cloud", DraftReply, temperature=0.2),
    Task("summarize_for_accountant", MASKED, "cloud", AccountantSummary),
    Task("copilot_route", MASKED, "cloud", CopilotRoute),
    Task("plan_file", MASKED, "cloud", FilePlan),
    Task("explain_legal_basis", PUBLIC, "cloud", Explanation, temperature=0.2),
]}


class UnknownTask(KeyError):
    """The task name is not in TASKS."""


class InvalidOutput(RuntimeError):
    """The model answered twice with JSON that does not match the schema."""


__all__ = ["TASKS", "Task", "run", "UnknownTask", "InvalidOutput", "LocalModelUnavailable"]


def system_prompt(task: str) -> str:
    return (PROMPTS_DIR / f"{task}.md").read_text(encoding="utf-8")


def _sha(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def choose_target(task: Task) -> str:
    """Pick local or cloud from the registry and LLM_MODE. SENSITIVE is always local."""
    if task.data_class == SENSITIVE:
        return "local"
    if config.settings.llm_mode == "local_only":
        return "local"
    return task.target


def _log(task: Task, target: str, prompt_sha: str, result: str, *, file_id: str | None,
         duration_ms: int, usage: dict | None = None, reason: str | None = None) -> None:
    model = config.settings.ollama_model if target == "local" else config.settings.gemini_model
    usage = usage or {}
    audit.write("llm.call", actor="agent", file_id=file_id, step=task.name, model=model or None,
                data_class=task.data_class, target=target, duration_ms=duration_ms,
                input_ref=f"sha256:{prompt_sha}", result=result, reason=reason,
                input_summary=f"route={task.data_class}->{target} tokens_in={usage.get('tokens_in')} "
                              f"tokens_out={usage.get('tokens_out')}")


def _vault_hits(payload: str, file_id: str | None) -> dict[str, int]:
    """Ask the gateway whether real values from the vault appear in the payload. Fail closed."""
    try:
        return gateway_client.scan_known([file_id, gateway_client.GLOBAL] if file_id else
                                         [gateway_client.GLOBAL], payload)
    except gateway_client.GatewayUnavailable:
        return {"GATEWAY_UNAVAILABLE": 1}


def _record_cloud_payload(task: str, file_id: str | None, payload: str, sha: str) -> None:
    """Keep exactly what left the laptop (masked), for the trust demo and the leak test."""
    with db.engine().begin() as conn:
        conn.execute(text("INSERT INTO cloud_payloads (ts, file_id, task, sha256, payload)"
                          " VALUES (UTC_TIMESTAMP(6), :f, :t, :h, :p)"),
                     {"f": file_id, "t": task, "h": sha, "p": payload})


def _call(task: Task, target: str, system: str, user: str, schema: dict,
          images_b64: list[str] | None) -> tuple[str, dict]:
    if target == "cloud":
        # Defence in depth: never let a SENSITIVE task reach the cloud client.
        assert task.data_class != SENSITIVE, "SENSITIVE task routed to cloud"
        return cloud_client.generate(system, user, schema, data_class=task.data_class,
                                     temperature=task.temperature, timeout_s=30)
    return ollama_client.chat(system, user, schema, images_b64=images_b64,
                              timeout=120 if images_b64 else task.timeout_s)


def run(task_name: str, payload: str, *, file_id: str | None = None,
        known_values: tuple[str, ...] = (), images_b64: list[str] | None = None) -> BaseModel:
    """Run a registered task on `payload` and return the validated Pydantic object."""
    if task_name not in TASKS:
        raise UnknownTask(task_name)
    task = TASKS[task_name]
    target = choose_target(task)

    if target == "cloud":
        kinds = Counter(f.kind for f in leak_scanner.scan(payload, known_values))
        kinds.update(_vault_hits(payload, file_id))
        if kinds:
            audit.write("leak.blocked", actor="agent", file_id=file_id, step=task.name,
                        data_class=task.data_class, target="cloud", result="blocked",
                        input_ref=f"sha256:{_sha(payload)}",
                        reason="identifiers in MASKED payload; re-routed to local",
                        input_summary=", ".join(f"{k}={n}" for k, n in sorted(kinds.items())))
            target = "local"

    system = system_prompt(task.name)
    schema = task.output.model_json_schema()
    user = payload
    for attempt in (1, 2):
        prompt_sha = _sha(system + "\n" + user)
        cache_key = _sha(task.name + "\n" + system + "\n" + user)
        start = time.monotonic()
        try:
            cached = cache.get(cache_key) if target == "cloud" else None
            if cached is not None:
                content, usage = cached["content"], {"tokens_in": 0, "tokens_out": 0, "cached": True}
            else:
                content, usage = _call(task, target, system, user, schema, images_b64)
        except LocalModelUnavailable as exc:
            _log(task, target, prompt_sha, "error", file_id=file_id, reason=f"local_unavailable:{exc}",
                 duration_ms=int((time.monotonic() - start) * 1000))
            raise
        except cloud_client.CloudUnavailable as exc:
            # MASKED/PUBLIC may fall back to the local model; SENSITIVE never reaches this branch.
            _log(task, target, prompt_sha, "error", file_id=file_id, reason=f"cloud_unavailable:{exc}",
                 duration_ms=int((time.monotonic() - start) * 1000))
            target = "local"
            continue
        duration = int((time.monotonic() - start) * 1000)
        try:
            obj = task.output.model_validate_json(content)
        except ValidationError as exc:
            _log(task, target, prompt_sha, "error", file_id=file_id, usage=usage,
                 duration_ms=duration, reason="invalid_json")
            user = (payload + "\n\nYour previous answer was invalid JSON for the schema. Errors: "
                    + json.dumps(exc.errors(include_url=False, include_input=False), default=str)[:800]
                    + "\nAnswer again with JSON only.")
            continue
        if target == "cloud":
            if cached is None:
                cache.put(cache_key, {"content": content})
            _record_cloud_payload(task.name, file_id, system + "\n" + user, prompt_sha)
        _log(task, target, prompt_sha, "ok", file_id=file_id, usage=usage, duration_ms=duration,
             reason="cache_hit" if cached is not None else None)
        return obj
    raise InvalidOutput(task.name)

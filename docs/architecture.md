# MIZAN architecture

One page for mentors and the jury. How to run it: `README.md`. Full specification: `MASTER_PROMPT.md`.

## Containers and network zones

```
                    127.0.0.1:8000 (browser)
                            │
 ┌──────────── egress ──────┼─────────────────────────────┐
 │                   ┌──────┴───────┐   masked / public    │
 │                   │     app      │ ───────────────────► Gemini (hosted)
 │                   │ FastAPI+React│                       │
 └───────────────────┤              ├───────────────────────┘
 ┌──────── sensitive (internal: no internet) ──────────────┐
 │                   │              │                      │
 │     ┌─────────────┴──┐   ┌───────┴──────┐   ┌─────────┐ │
 │     │    gateway     │   │    mysql     │   │ ollama  │ │
 │     │ redaction,vault│   │insight/audit/│   │qwen3.5  │ │
 │     │ raw docs, OCR  │   │    vault     │   │ (GPU)   │ │
 │     └────────────────┘   └──────────────┘   └─────────┘ │
 └─────────────────────────────────────────────────────────┘
```

- `app` is the only container that can reach the internet, and only `app/llm/cloud_client.py` does.
- MySQL users: `app_user` (insight: full; audit: INSERT + SELECT only; vault: none) and
  `gateway_user` (vault only). Root is used only by the init script.
- Host ports bind to 127.0.0.1. The `dbrelay` service (dev profile) exposes MySQL for tests.

## Request lifecycle

```
intake (form / photo / .eml)
  → hidden-instruction regex, stripped           [audit: injection.stripped]
  → classify_request              LOCAL
  → plan_file                     CLOUD (masked summary) → validated against app/agent/tools.py
  → check documents (checklist from rules/request_types.json)
      missing / unreadable → reminder draft → approval → WAITING_DOCS → new document → re-check
  → extract (gateway: TEIF XML, pdfplumber, OpenCV + Tesseract) → tokens only leave the gateway
  → validation rules (integer millimes)            rules/validation.py
  → detect_injection              LOCAL
  → red flags + legal basis       rules/red_flags.py, legal_basis.json
  → internal note if needed       LOCAL, accountant only
  → draft_client_reply            CLOUD (masked) → suspicion firewall → rehydrate in the gateway
  → summarize_for_accountant      CLOUD (masked)
  → outbox: pending_approval  ──► accountant approves / edits / rejects ──► send ──► audit
```

Any error sends the file to `NEEDS_HUMAN` ("À vérifier"). States and allowed transitions:
`app/agent/states.py`.

## LLM routing (`app/llm/router.py`)

| Class | Examples | Model |
|---|---|---|
| SENSITIVE | raw request, document text, notes, injection check | Ollama only. If it is down, the task fails closed |
| MASKED | masked request, invoice summary, Copilot message, plan | Gemini after the leak scanner and a vault scan pass, else local |
| PUBLIC | legal-basis explanation | Gemini, local fallback |

Every output is validated with Pydantic, with one retry. Every call is logged with the prompt SHA-256,
never the prompt itself. The exact masked text sent to the cloud is kept in `cloud_payloads` and shown
in the audit page.

## Controls that do not depend on the model

- **Approval gate** (`app/outbox/gate.py`): only an accountant can approve, send, reject or download
  an export. Neither the agent nor the Copilot has a code path to it.
- **Suspicion firewall**: alerts and notes are never in a drafting context, a cloud payload or the
  outbox. Drafts are checked for suspicion words (fr/ar); a hit regenerates the draft once, then the
  file goes to "À vérifier".
- **Copilot allow-list** (`app/copilot/router.py`): navigate, query, explain and prepare only. Orders
  to act are refused before any model sees them.
- **Audit log** (`app/audit/`): append-only and SHA-256 hash-chained. The database rejects UPDATE and
  DELETE (no privilege, plus triggers). `verify()` reports `intact (n)` or `broken at seq k`.

## Rules as data (all marked `TODO(confirm)` until a mentor checks them)

`app/rules/`: `request_types.json`, `config.json` (VAT rates, timbre, journal accounts),
`legal_basis.json`, `einvoice.json` (R1–R4, 1 Jan 2028), `suspicion_words.json`.

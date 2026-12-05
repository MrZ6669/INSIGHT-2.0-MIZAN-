# MIZAN · INSIGHT 2.0

An AI agent for Tunisian accounting firms. A client request comes in, the agent classifies it, checks
the documents, extracts and validates them, and drafts a reply. **An accountant approves** before
anything is sent, and every step goes into a hash-chained audit log.
All data is fictitious. Full spec: `docs/MASTER_PROMPT.md`.

> Status: **Phase 1 (skeleton)**. Intake → local classification → document checklist → board, audit log + verify.

## Run it (demo)

```bash
cp env.example .env      # fill in the values yourself (never commit .env)
docker volume inspect ollama_models   # the model qwen3.5:4b must already be in this volume
docker compose up -d --build
open http://localhost:8000            # log in as "comptable" with ACCOUNTANT_PASSWORD
```

## Development

```bash
python3 -m venv .venv && .venv/bin/pip install -r requirements-dev.txt
docker compose --profile dev up -d mysql dbrelay     # MySQL relay on 127.0.0.1:3307 (dev only)
.venv/bin/pytest -q                                  # uses insight_test / audit_test / vault_test
npm --prefix frontend ci
npm --prefix frontend run dev                        # http://localhost:5173, proxies /api to :8000
npm --prefix frontend run test -- --run
pre-commit run --all-files
```

## Architecture

| Container | Networks | Role |
|---|---|---|
| `app` (FastAPI + built React) | `sensitive`, `egress` | API, orchestrator, rules, audit log, LLM router. Only process that may call the cloud |
| `gateway` | `sensitive` only | Redaction and token vault (later: PDF/OCR/XML extraction) |
| `mysql` | `sensitive` only | Schemas `insight` (app), `audit` (append-only), `vault` (gateway only) |
| `ollama` (qwen3.5:4b, GPU) | `sensitive` only | Local model for all sensitive data |

`sensitive` is a Docker `internal` network with no internet access. Host ports bind to 127.0.0.1 only.
Docker does not publish ports for containers that are only on an internal network, so the dev-only
`dbrelay` service exposes MySQL on 127.0.0.1:3307 for tests.

## Which AI sees which data

| Data class | Examples | Model |
|---|---|---|
| SENSITIVE | raw requests, documents, token map, internal notes | **local Ollama only**. If it is down, the file goes to "À vérifier"; there is no cloud fallback |
| MASKED | redacted text with tokens like `[CLIENT_1]`, `[IBAN_1]` | Gemini, only after the leak scanner passes. Otherwise it stays local |
| PUBLIC | legal texts, FAQ | Gemini or local |

Every call goes through `app/llm/router.py` and is logged with task, data class, target, model, prompt
SHA-256 (never the prompt), duration and tokens. `LLM_MODE=local_only` keeps everything on the laptop.
Cloud answers for MASKED/PUBLIC tasks are cached in `.cache/llm/` (key = prompt SHA-256) as a demo
fallback. SENSITIVE answers are never cached.

## Data protection

- `app_user` has INSERT + SELECT only on `audit` and no access to `vault`. Triggers block UPDATE/DELETE
  on the audit log, and the SHA-256 hash chain reveals any change made by root ("Vérifier la chaîne").
- Raw request text is stored only in the vault (gateway). The `insight` schema keeps the masked text.
- Login: one demo accountant, argon2 hash, HttpOnly SameSite=Strict cookie, plus a required
  `X-Requested-With: insight-ui` header on every state-changing call (CSRF).
- No secrets in the repo: `.env` is git-ignored, and gitleaks runs in pre-commit.

## Known limits (Phase 1)

- Document upload, extraction, drafting, approval/outbox, red flags and Copilot come in phases 2–3.
- Client display names are stored in `insight.clients` (fictitious master data). Tokens are used for cloud payloads.
- The session cookie is not `Secure` because the demo runs on http://localhost.

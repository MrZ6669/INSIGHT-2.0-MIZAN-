# MIZAN · INSIGHT 2.0

An AI agent for Tunisian accounting firms. A client request comes in, the agent classifies it, checks
the documents, extracts and validates them, and drafts a reply. **An accountant approves** before
anything is sent, and every step goes into a hash-chained audit log.
All data is fictitious. Full spec: `docs/MASTER_PROMPT.md`.

> Status: **Phase 3**. Intake → local classification → extraction (TEIF XML, PDF, photo OCR) → validation →
> red flags with legal basis → accountant-only internal notes → masked draft (Gemini) → approval → send.
> Missing-document loop, injection handling, e-invoicing readiness radar. Audit log + verify.

## Run it (demo)

```bash
cp env.example .env      # fill in the values yourself (never commit .env)
docker volume inspect ollama_models   # the model qwen3.5:4b must already be in this volume
docker compose up -d --build
open http://localhost:8000            # log in as "comptable" with ACCOUNTANT_PASSWORD
```

## Fictitious dataset

```bash
.venv/bin/python data/generator/generate.py   # -> data/samples/generated/ (git-ignored), fixed seed
```
18 invoices (clean PDFs, TEIF-inspired XML, photos, a wrong total, a duplicate, a changed IBAN + outlier,
a hidden instruction, a missing tax id, an unreadable file), 6 request e-mails (fr/ar/darija), supplier
master data. Expected results: `data/expected/expected.json`. All names, tax ids and IBANs are invented.

Demo scenarios (browser, files in `data/samples/generated/invoices/`):
1. Atlas Textile, VAT: `ATL-XML-01.xml` + `ATL-PDF-01.pdf` → À valider → approve.
2. Café Ribat, Darija text + `CR-IMG-BLUR.jpg` → reminder in Darija → approve → on the dossier page
   upload `CR-IMG-CLEAN.jpg` → re-check → final reply.
3. Dar Yasmine, `DY-PDF-RF1.pdf` + `DY-PDF-RF2.pdf` → 4 alerts with legal basis, the hidden
   instruction highlighted and stripped, an accountant-only internal note, a clean client draft.
4. Clients → Dar Yasmine card (required, not ready, countdown to 1 Jan 2028) → "Préparer un conseil" → approve.

Scenario 1 in detail (browser): Nouvelle demande → client "Atlas Textile Demo SA (fictitious)" → attach
`ATL-XML-01.xml` and `ATL-PDF-01.pdf` → the file reaches "À valider" → À valider → Approuver et envoyer.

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

## Where the accountant validates

Every client message is an outbox item `pending_approval`. Only `POST /api/outbox/{id}/approve` (accountant
session + CSRF header) can approve it, and `gate.send()` refuses anything not approved by a named
accountant. The refusal is logged (`outbox.send · blocked`). The agent and the Copilot have no approve or send tool.

## Suspicion firewall

Red-flag alerts and internal notes are stored separately and are visible only on accountant screens
("Notes internes", the dossier page). They are never put in the drafting context, never sent to the
cloud (notes are written by the local model) and never put in an outbox payload. Every client draft is
also checked for suspicion words (fr/ar). A hit blocks the draft and regenerates it; a second hit sends
the file to "À vérifier".

## Known limits (Phase 3)

- Supplier master data comes from the generated `suppliers.json`. New suppliers are flagged, never auto-added.
- Duplicate detection works across files, so replaying a scenario twice flags a duplicate. Reset the
  demo data between replays.
- Legal articles marked `TODO(confirm)` in `app/rules/legal_basis.json` must be checked by a mentor.
- The planner uses a fixed default plan (`plan.default` in the log). `plan_file` on the cloud comes later.
- OCR can misread digits on photos. An amount mismatch on a photo is shown to the accountant but never
  put in a client message. A vision cross-check with the local model is planned.
- Client display names are stored in `insight.clients` (fictitious master data). Tokens are used for cloud payloads.
- The session cookie is not `Secure` because the demo runs on http://localhost.

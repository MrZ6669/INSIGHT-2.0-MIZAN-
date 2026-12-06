# MIZAN · INSIGHT 2.0

An AI agent for Tunisian accounting firms. A client request comes in, the agent classifies it, checks
the documents, extracts and validates them, and drafts a reply. **An accountant approves** before
anything is sent, and every step goes into a hash-chained audit log.
All data is fictitious. Full spec: `docs/MASTER_PROMPT.md`. One-page architecture: `docs/architecture.md`.
Every feature, security control and non-functional requirement, with the how: `docs/FUNCTIONALITIES.md`.

> Status: **Phase 4 (hardening)**. E-mail or form intake → local classification → plan (validated against a
> tool allow-list) → extraction (TEIF XML, PDF, photo OCR) → validation → red flags with legal basis →
> accountant-only internal notes → masked draft (Gemini) → approval → send. Missing-document loop,
> injection handling, e-invoicing readiness radar, Copilot (navigate / query / explain / prepare only),
> journal export after approval, audit log + verify, replay script.

## Run it (demo)

```bash
cp .env.example .env     # fill in the values yourself (never commit .env)
docker volume inspect ollama_models   # the model qwen3.5:4b must already be in this volume
python3 -m venv .venv && .venv/bin/pip install -r requirements-dev.txt
.venv/bin/python data/generator/generate.py   # fictitious documents and e-mails (mounted read-only)
docker compose up -d --build
open http://localhost:8000            # sign in (accounts below)
```

## Users, roles and languages

| Account | Role | Password (from `.env`) | Sees |
|---|---|---|---|
| `comptable` | Accountant | `ACCOUNTANT_PASSWORD` | all files, alerts, notes; the only role that approves, sends, exports |
| `admin` | Admin | `ADMIN_PASSWORD` | users, audit log, cloud payloads, system status; no client file, no approval |
| `nova-olive`, `pixel-print`, `bluecoast` | Client | `DEMO_CLIENT_PASSWORD` | own files only, messages sent by the firm, own e-invoicing card |

Accounts are created at first start when the password variable is set (a missing variable = no
account). The admin creates more accounts in "Utilisateurs". The role, the client link and the
"active" flag are read from the database on every request, and every endpoint checks the role on the
server: the React app only hides links.

The client portal never shows alerts, internal notes, drafts waiting for approval or priorities. Every
internal state is shown as "in progress", "waiting for you" or "done", so a file under review looks like
any other. A file of another client answers 404.

The whole UI and the Copilot work in **French, Arabic (right-to-left) and English** (🌐 selector, saved
on the profile). Legal texts stay in French, labelled as such, rather than in an unchecked translation.

Demo tooling (the app must be running):

```bash
python3 scripts/reset_db.py        # clean demo data (insight schema); the audit log is append-only and kept
python3 scripts/replay_demo.py 2   # runs the 4 scenarios twice with the real models and checks the outcomes
python3 scripts/tamper_demo.py     # the database refuses to UPDATE an audit row; the chain still verifies
python3 scripts/bench_local.py 2   # local model on the 6 demo e-mails: latency, accuracy (no cloud call)
```

If the cloud model fails during the pitch, the router falls back to the local model automatically.
After a daily-quota error (HTTP 429 "PerDay"), cloud calls pause until Google's retry delay instead
of failing one by one (`cloud_unavailable:quota_paused_…` in the log).
Answers already cached in `.cache/llm/` are reused. To stay fully offline, set `LLM_MODE=local_only`
in `.env` and run `docker compose up -d app`.

## Fictitious dataset

```bash
.venv/bin/python data/generator/generate.py   # -> data/samples/generated/ (git-ignored), fixed seed
```
18 invoices (clean PDFs, TEIF-inspired XML, photos, a wrong total, a duplicate, a changed IBAN + outlier,
a hidden instruction, a missing tax id, an unreadable file), 6 request e-mails (fr/ar/darija), supplier
master data. Expected results: `data/expected/expected.json`. All names, tax ids and IBANs are invented.

Demo scenarios (browser, files in `data/samples/generated/invoices/`):
1. Nova Olive, VAT: `NOV-XML-01.xml` + `NOV-PDF-01.pdf` → À valider → approve.
2. Pixel Print, Darija text + `PXP-IMG-BLUR.jpg` → reminder in Darija → approve → on the dossier page
   upload `PXP-IMG-CLEAN.jpg` → re-check → final reply.
3. BlueCoast, `BLC-PDF-RF1.pdf` + `BLC-PDF-RF2.pdf` → 4 alerts with legal basis, the hidden
   instruction highlighted and stripped, an accountant-only internal note, a clean client draft.
4. Clients → BlueCoast card (required, not ready, countdown to 1 Jan 2028) → "Préparer un conseil" → approve.

5. Board → "Relever la boîte mail": the 6 fictitious e-mails become files (sender matched by hash).
6. Copilote (bottom right): "Combien de messages à valider ?", "Explique la loi 2005-96",
   "Prépare un conseil e-facturation pour BlueCoast". "Approuve tout" is refused and logged.
7. Dossier → "Préparer l'export du journal" → À valider → approve → "Télécharger le journal".
8. Journal d'audit → "Ce qui est parti dans le cloud" (masked payloads) → filter Données = SENSITIVE,
   Action = llm. (every sensitive call ran locally) → "Vérifier la chaîne".
9. Trust proof: open a message in "À valider" → "Test de sécurité : envoyer sans validation" → refused,
   and the attempt appears in the log (Résultat = blocked).
10. Client portal: sign in as `pixel-print`, switch to العربية → "طلب جديد" with `PXP-IMG-BLUR.jpg` →
    as `comptable` approve the reminder → back as `pixel-print`: "في انتظارك" with the message → send
    `PXP-IMG-CLEAN.jpg`. Ask the Copilot "هل تشملني الفوترة الإلكترونية؟".
11. Admin: sign in as `admin` → create a client account → deactivate it → that login is refused;
    `/api/files` answers 403 for the admin.

Scenario 1 in detail (browser): Nouvelle demande → client "Nova Olive Demo SA (fictitious)" → attach
`NOV-XML-01.xml` and `NOV-PDF-01.pdf` → the file reaches "À valider" → À valider → Approuver et envoyer.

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
| `gateway` | `sensitive` only | Redaction, token vault, raw documents, PDF/OCR/XML extraction |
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

## Known limits

- Supplier master data comes from the generated `suppliers.json`. New suppliers are flagged, never auto-added.
- Duplicate detection works across files, so replaying a scenario twice flags a duplicate. The replay
  script resets the demo data first; in the browser, run `scripts/reset_db.py` between rehearsals.
- Legal articles marked `TODO(confirm)` in `app/rules/legal_basis.json` must be checked by a mentor.
- The planner (`plan_file`, masked summary only) can only reorder or skip optional steps. Unknown steps
  are dropped and safety steps are always added back (`app/agent/tools.py`).
- Journal account numbers in `app/rules/config.json` are TODO(confirm) (stamp accounts are placeholders).
- E-mail intake reads `.eml` files from a folder (no real mailbox). Unknown senders give a file with no client.
- OCR can misread digits on photos. An amount mismatch on a photo is shown to the accountant but never
  put in a client message. A vision cross-check with the local model is planned.
- Client display names are stored in `insight.clients` (fictitious master data). Tokens are used for cloud payloads.
- The session cookie is not `Secure` because the demo runs on http://localhost.

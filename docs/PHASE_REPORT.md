# MIZAN · INSIGHT 2.0: phase report

Work done on branch `feat/phase-1`, Saturday 5 Dec 2026, 20:50 → 23:35. Nothing is pushed yet.
Feature freeze 06:00, submission Sunday 10:00. All data is generated and fictitious.

## At a glance

| Phase | Commit | Time | Checkpoint |
|---|---|---|---|
| 1 Skeleton | `31a1611` | 21:10 | green |
| 2 MUST F1–F6 | `55a6efe` | 22:17 | green |
| 3 Pain points | `a981497` | 22:32 | green |
| 3b Copilot | `a41f3a9` | 22:49 | green |
| 4 Hardening | `6440638`, `ce5ef2c` | 23:02, 23:33 | green |
| Polish and fixes | `0191593`, `40382b2` | 23:18, 23:23 | done |
| 5 Roles + languages | `889e1b3`, `45d9cb9`, `b065a6b` | 23:53 → 00:02 | green |
| 5 Human sign-off | — | until 06:00 | **open: browser rehearsal** |

- Tests: **123/123** (pytest 109 · Vitest 14). Lint, pre-commit and gitleaks (full history) clean.
- Demo replay (`scripts/replay_demo.py`): 4 scenarios with the real models, **passed twice in a row**.
- Size: 154 files, about 12 000 lines added.

## Phase 1: skeleton (`31a1611`)

**Built**
- Docker Compose with network zones. `sensitive` is an internal network (no internet) holding MySQL,
  the gateway and Ollama. `app` is the only container that can reach the cloud. Ports bind to
  127.0.0.1 only.
- Ollama uses the GPU and the pre-pulled `qwen3.5:4b` from the external volume `ollama_models`.
  No model was pulled.
- MySQL 8.4 has three schemas:
  - `insight`: app data.
  - `audit`: append-only.
  - `vault`: token map, gateway only.
  The app connects as `app_user`, the gateway as `gateway_user`, never as root. Every table is
  `utf8mb4`.
- Audit log: SHA-256 hash chain, `audit.write()` as the only writer, triggers that block UPDATE and
  DELETE, and `verify()` returning `intact (n)` or `broken at seq k`.
- State machine for files (RECEIVED → … → DONE; any state except DONE can go to NEEDS_HUMAN).
- LLM router with a task registry:
  - SENSITIVE tasks always go to the local model.
  - MASKED tasks go to the cloud only after the leak scanner passes.
  - Every output is validated with Pydantic, with one retry.
  - Each call is logged with the prompt hash, never the prompt.
- `classify_request` runs live on Ollama: type, language (fr/ar/en/darija, with an Arabizi
  heuristic), urgency. A keyword fallback works when the model is unavailable.
- Login: argon2 password hash, signed HttpOnly SameSite=Strict cookie, CSRF header check.
- React (Vite, Tailwind, TanStack Query): Layout, Login, Board, New request, Audit log.

**Verified:** a request typed in the React form is classified by the local model, the board shows
the state change, the log verifies intact, and the router and database-privilege tests pass.

## Phase 2: documents, validation, drafting, approval (`55a6efe`)

**Built**
- Gateway (internal network only) owns the raw files and the vault:
  - TEIF-inspired XML with an XSD and an XXE-safe parser.
  - pdfplumber for text PDFs.
  - Photos: OpenCV deskew, then Tesseract `fra` OCR with a 0.80 confidence threshold.
  - Redaction to tokens such as `[CLIENT_1]` and `[IBAN_1]`.
- Validation rules in integer millimes: totals, VAT, dates, tax ID. A checklist of required
  documents per request type.
- Client reply drafted by Gemini on masked text only, then rehydrated by the gateway for display.
  Accountant summary in French.
- Approval gate (server side): propose → approve / edit then approve / reject (reason required) →
  send. A send without approval is refused and logged.
- Pages: File detail (documents with preview, extracted invoice, checks) and Approval (draft plus a
  "Pourquoi ?" panel).
- Fictitious dataset generator (fixed seed): 3 clients, invoices (PDF, XML, photos, edge cases),
  6 e-mails, supplier master data, `expected.json`.

**Verified:** scenario 1 (Atlas Textile VAT) runs end to end, a direct send is blocked and logged,
and no identifier appears in any cloud payload.

## Phase 3: pain points (`a981497`)

**Built**
- Red flags with severity, evidence (tokens only) and a legal basis: duplicate invoice, changed IBAN,
  new supplier, unusual amount, wrong total, missing tax ID, hidden instruction, e-invoice
  expected or unsure.
- `legal_basis.json`: any article not given in the spec is marked `TODO(confirm)`.
- E-invoicing readiness radar: rules R1–R4 in `einvoice.json`, a client card with a countdown to
  1 Jan 2028, and fines always labelled "reported". "Préparer un conseil" drafts advice for approval.
- Internal notes, visible to the accountant only and written by the local model. Suspicion
  firewall: alerts and notes never reach a draft context, a cloud payload or the outbox, and drafts
  are checked for suspicion words in fr/ar.
- Hidden-instruction handling: regex in fr/en/ar plus a local `detect_injection` check. The
  instruction is stripped before any model sees the text and highlighted in the UI.
- Missing-document loop: an unreadable photo leads to a reminder in the client's language. After
  approval the file waits; a new upload triggers a re-check and the final reply.
- A guard replaces a weak local "reply" that only echoes the client's message with a template.
- UI: alert cards with legal basis, Clients page, Notes internes page, alerts in the "Pourquoi ?"
  panel.

**Verified live**
- Scenario 2 (Darija text with a blurry photo, then a clean photo) runs end to end.
- Scenario 3 (Dar Yasmine) raises 4 alerts and creates an internal note; the client draft stays clean.
- Scenario 4 shows the readiness card with its countdown.
- 0 identifiers and 0 internal words in what went to the cloud.

## Phase 3b: Copilot (`a41f3a9`)

**Built**
- Chat panel on every page. The Copilot can only **navigate, query, explain, prepare**.
- The message is masked by the gateway first, including short client names ("Dar Yasmine").
- The model's choice is checked again against the allowed list. A keyword fallback works without
  any model.
- Orders to approve, send, pay, export or change bank details are refused before any model sees
  them. Questions about those topics are answered.
- "Explain" uses BM25 over the legal-basis catalogue and a FAQ.
- "Prepare" creates a draft waiting for approval, never a sent message. Every action is logged with
  actor = copilot.

**Verified live:** navigate, query, explain, prepare, and a refusal, each with its audit entry.

## Phase 4: hardening (`6440638`, `ce5ef2c`)

**Built**
- `scripts/replay_demo.py`: resets the demo data, runs 4 scenarios and checks the outcomes, including
  the privacy scan and the chain.
- `scripts/reset_db.py`: clears the demo data. The audit log is never reset.
- `scripts/tamper_demo.py`: shows the database refusing an UPDATE on the audit log.
- `scripts/bench_local.py`: measures the local model on the 6 demo e-mails.
- E-mail intake from a folder of `.eml` files:
  - The sender is matched to a client by SHA-256; no address is stored.
  - Each e-mail is processed once.
- Planner `plan_file`: works on a masked summary only. Steps outside the allowed list are dropped
  and the safety steps are always put back.
- Journal export (CSV/XLSX, balanced entries) goes through approval; the download is allowed only
  after approval.
- Trust features:
  - "Ce qui est parti dans le cloud" view.
  - Audit filters (actor, result, data type, action).
  - "Test de sécurité : envoyer sans validation" button.
- Priority badges on the board, and a "Relever la boîte mail" button.
- Gemini resilience:
  - Any cloud failure falls back to the local model.
  - Answers are cached.
  - After a daily-quota error, cloud calls pause until Google's retry time.

**Verified**
- Replay passed twice.
- Tamper demo: the UPDATE is refused and the chain stays intact.
- 6 e-mails classified correctly.
- Export balanced: debit = credit = 13 449.000 TND.
- Benchmark: 12/12 correct, about 2.2 s per call.
- A clean clone builds.

## Polish and fixes

- The Arabic e-invoicing question is now classified as "other", not "invoice to record" (prompt v2
  plus keywords).
- Noto Sans Arabic is bundled with the app: no call to a font CDN.
- `docs/architecture.md`: one page covering zones, the request lifecycle, routing and controls.
- The Gemini model id is lowercased when read. "Gemini-4-Hydrogen" returned HTTP 400.

## Phase 5: three roles and three languages (`889e1b3`, `45d9cb9`, `b065a6b`)

Asked by the team after phase 4: the platform has three users (client, accountant, admin) and must work in
French, Arabic and English, Copilot included.

**Built**
- Roles are enforced on the server. The role, the client link and the "active" flag are read from the
  database on every request.
  - **Accountant:** unchanged, and the only role that can approve, send or export.
  - **Admin:** user accounts (create, deactivate, reset password), system status, audit log and trust
    view. No client file and no approval, for separation of duties.
  - **Client:** a portal with their own files only. Another client's file answers 404.
- Client portal and the suspicion firewall:
  - Only three neutral statuses (in progress / waiting for you / done), so a file under review looks
    like any other.
  - Only messages already sent. Never alerts, notes, drafts or priorities.
  - The client id always comes from the session, never from the browser.
- Copilot per role:
  - Each role has its own allowed actions, re-checked in code.
  - A client's Copilot only knows their own company and never retrieves the anti-money-laundering or
    security entries (no tipping-off).
  - One FAQ per role and language (9 files).
  - Orders to act are refused before any model in fr/en/ar; questions are still answered.
- UI in fr / ar / en:
  - The language is saved on the profile.
  - Arabic turns the whole page right-to-left (logical CSS, so layouts mirror).
  - The three dictionaries have identical keys, enforced by a test.
  - Legal texts stay in French and are labelled as such.
- New screens: the client portal (my files, file, new request, e-invoicing) and the admin pages (users,
  system status). Navigation depends on the role.

**Verified**
- 123 tests (backend 109, frontend 14), including every role boundary, the client 404, the neutral
  statuses, spoofing of the client id, and refusals in Arabic.
- Live on the running stack:
  - A client is refused `/api/files`, sees their portal, and gets Copilot answers in ar/en/fr (the
    French one a refusal).
  - An admin sees system status and users and is refused `/api/files`.

**Needs a human:** add `ADMIN_PASSWORD` and `DEMO_CLIENT_PASSWORD` to `.env` (and the two lines to
`.env.example`), then run `python3 scripts/reset_db.py`.

## Security rules: status

| Rule | How it is enforced | Checked by |
|---|---|---|
| Sensitive data never reaches the cloud | router registry + leak scanner + gateway vault scan, fail closed | `test_router`, `test_leak`, replay payload scan |
| Only the accountant approves, sends, exports | server-side gate; agent, Copilot, admin and client have no path to it | `test_gate`, `test_copilot`, `test_roles`, trust button |
| A client sees only their own data, nothing internal | portal endpoints filtered by the session's client; neutral statuses | `test_roles` |
| Every action logged, log tamper-proof | hash chain, INSERT-only user, triggers | `test_log`, `tamper_demo.py` |
| No internal notes or suspicion in client messages | separate tables, firewall on drafts | `test_red_flags`, replay |
| No secrets in the repo | `.env` never read or committed; gitleaks in pre-commit | gitleaks on full history: clean |
| No root in app code, local ports only | `app_user` / `gateway_user`, 127.0.0.1 bindings | `test_db_privileges` |

## Incidents during the night

- Gemini returned HTTP 400 because `.env` held the display name instead of the model id. It now
  works: the user fixed `.env` and the app lowercases the value.
- The first API key hit the free-tier **daily** quota. Test replays used part of it. The user added a
  new key, which works, and the quota pause now limits wasted calls.
- The OCR misread a digit on a photo. Amount mismatches found on photos are shown to the accountant
  but never put in client messages.

## Known limits and items to confirm

- **TODO(confirm) with a mentor:**
  - legal articles in `legal_basis.json`
  - journal account numbers (the stamp accounts are placeholders)
  - rule R3
  - timbre amount
  - matricule fiscal pattern
  - required-document lists
- No second pass with a vision model on photos after OCR; the optional `find_names` is also not done.
- E-mail intake reads a folder, not a real mailbox.
- The local model's drafts are weaker than Gemini's (used only as fallback).
- The session cookie is not `Secure` because the demo runs on http://localhost.

## Still open

1. Add `ADMIN_PASSWORD` and `DEMO_CLIENT_PASSWORD` to `.env` and `.env.example`, then
   `python3 scripts/reset_db.py`.
2. Browser rehearsal of README scenarios 1–11 in the three languages (human sign-off).
3. Push and pull request, only when the user says so.

Known limits added in phase 5:
- Texts produced by the backend stay in their original language: state reasons, required-document
  labels and rule notes (French), and agent summaries (French).

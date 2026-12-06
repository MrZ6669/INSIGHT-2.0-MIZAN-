# MIZAN · What it does and how

MIZAN is an AI agent for Tunisian accounting firms. A client sends a request and documents. The agent
reads them, checks them and drafts an answer. **An accountant approves** before anything leaves the firm.
Every step is written to an audit log that cannot be changed.

All data in this project is **fictitious** (companies, people, tax ids, IBANs).

- How to run it: `README.md`
- One-page architecture: `docs/architecture.md`
- Full specification: `docs/MASTER_PROMPT.md`

---

## 1. The ideas behind everything

| Principle | What it means in practice |
|---|---|
| **The human decides** | The agent prepares. Only an accountant can approve, send, export, or close a file. The agent and the Copilot have no code path to do it. |
| **Sensitive data stays on the laptop** | Real names, tax ids, IBANs and documents are handled by the **local model (Ollama)** only. The hosted model (Gemini) only ever sees masked text such as `[CLIENT_1]`. |
| **Fail closed** | If something is unsure or broken (local model down, unreadable file, bad model output), the file goes to a human ("À vérifier"). Nothing is guessed, and nothing is sent. |
| **The server decides** | The React app only shows data and submits forms. Every rule and every role check runs on the server. |
| **Everything is traceable** | Every action (human, agent, Copilot, system) is written to an append-only, hash-chained audit log. |
| **Rules are data** | VAT rates, the stamp duty amount, legal articles, deadlines and e-invoicing dates live in JSON files (`app/rules/`). Values not yet checked by a mentor are marked `TODO(confirm)`. |

---

## 2. Who uses it (roles)

| Role | Can | Cannot |
|---|---|---|
| **Accountant** (`comptable`) | See all client files, documents, AI analysis, alerts, internal notes. Approve, edit, reject and send messages. Export. Run analysis. Write to clients. | Nothing is hidden from the accountant, but every action is logged. |
| **Client** (e.g. `nova-olive`, `bluecoast`, `pixel-print`) | See **its own** files and documents, send requests and documents, read messages the firm sent, see its deadlines and e-invoicing status, use invoicing tools, export its document list. | See alerts, internal notes, drafts waiting for approval, priorities, or any other client. Another client's file answers **404** (its existence is not revealed). |
| **Admin** (`admin`) | Manage users, client companies, accountant assignment, platform settings. Read the audit log and the "what went to the cloud" page. | Open client files (**403**), approve anything, or turn off the locked safety settings. |

**How it is enforced:** the session cookie only holds the username. On **every request**, the server reads
the role, the client link and the "active" flag from the database. A deactivated user is refused at once.
The React app hides links, but hiding is never the protection.

---

## 3. Functional requirements (what it does, and how)

### 3.1 Receiving requests (intake)

| Feature | How |
|---|---|
| **Web form** (accountant or client) | "Nouvelle demande": free text plus up to **10 files of 10 MB** each. Files go straight to the gateway. The app keeps only a reference. |
| **E-mail intake** | "Relever la boîte mail" reads `.eml` files from a read-only folder (simulated mailbox). The sender is matched to a client by the **SHA-256 of the address**, so no e-mail address is stored. Each mail is processed once. |
| **Client portal upload** | The client drops files into its own folders or answers a missing-document request. Every upload becomes a normal file of the pipeline. |
| **Languages** | Requests in French, Arabic, Darija or English are understood. |

### 3.2 Understanding the request (classification and plan)

| Feature | How |
|---|---|
| **Classify** (VAT, invoice to record, payroll/CNSS, other…) and detect the language and urgency | Task `classify_request`. The raw text is SENSITIVE, so it runs on the **local model only**. |
| **Plan the steps** | Task `plan_file` sees a **masked** summary only. The plan is checked against an **allow-list** (`app/agent/tools.py`): unknown steps are dropped, and the safety steps are always added back, in a fixed safe order. "Approve" and "send" are not on the list. |

### 3.3 Checking documents (checklist and missing documents)

| Feature | How |
|---|---|
| **Checklist per request type** | `rules/request_types.json` says which documents each request needs. Each one is marked present, missing, unreadable or invalid. |
| **Missing-document loop** | If something is missing or unreadable, the agent drafts a reminder in the client's language. The accountant approves it, and the file waits (`WAITING_DOCS`). When the client sends the document, the file is checked again automatically. |
| **Firm request for a document** | The accountant can ask a client for a specific document from the client's folder page. It goes through the same approval gate. |

### 3.4 Reading documents (extraction)

| Feature | How |
|---|---|
| **E-invoice XML (TEIF-inspired)** | Parsed and checked against an XSD schema. |
| **Text PDF** | Text is read with pdfplumber, then fields are found with simple, explainable patterns (supplier, tax id, client, number, date, lines, HT, VAT, stamp duty, TTC). |
| **Photos and scans** | OpenCV clean-up and Tesseract OCR, with a confidence score. Below the threshold, the document is "unreadable". |
| **Blurred photos** | The **local vision model** may transcribe the image. Its reading counts only if a **second independent check agrees** (the OCR shows the same total, or HT + VAT + stamp = TTC). Otherwise the accountant is asked to check. |
| **Nothing is invented** | A field not found in the document stays **empty** and is shown as "Absent du document", never as 0 or a default. |
| **Where it runs** | All reading happens in the **gateway** (internal network). Only tokens and masked text leave it. |

### 3.5 Checking invoices (validation rules)

Amounts are **integer millimes** everywhere (no rounding errors). The rules in `app/rules/validation.py`:

`FIELDS_PRESENT` · `TOTAL_MISMATCH` (HT + VAT + stamp ≠ TTC) · `VAT_SUM` · `LINES_SUM` · `VAT_RATE_UNUSUAL` ·
`TAX_ID_MISSING` · `TAX_ID_MALFORMED` · `DATE_INVALID` · `DATE_FUTURE` · `DATE_TOO_OLD` · `DATE_OUT_OF_PERIOD` ·
`LOW_CONFIDENCE` · `XML_SCHEMA`

Each check gives ok/failed plus a short detail. The accountant sees all of them.

### 3.6 Red flags (anomalies) with legal basis

| Alert | Severity | Legal basis (from `legal_basis.json`) |
|---|---|---|
| `BANK_DETAILS_CHANGED` (supplier IBAN differs from the known one) | critical | Law 2005-96 |
| `PROMPT_INJECTION` (hidden instruction in a document) | critical | Security policy |
| `DUPLICATE_INVOICE` (same supplier and number or amount, across files) | warning | VAT code |
| `AMOUNT_OUTLIER` (far above the supplier's usual range) | warning | AML law 2015-26 |
| `TOTAL_MISMATCH`, `TAX_ID_MISSING` | warning | VAT code |
| `EINVOICE_EXPECTED` / `EINVOICE_UNSURE` | warning / info | Finance law 2026, art. 53 |
| `NEW_SUPPLIER` | info | Law 2005-96 |

**How:** these are deterministic rules, not model guesses. Each alert shows what was seen and what to do.
The accountant can put it under investigation, mark it **resolved**, or **dismiss** it. The server keeps the
exact decision with who decided and when. Once decided, the detail card shows "Résolue par … · date" or
"Ignorée" instead of the buttons, so the same decision cannot be made twice. Every decision is logged.

### 3.7 Internal notes (the "suspicion firewall", internal side)

When the alerts on a file cross a threshold, the agent writes an **accountant-only note** with the **local
model** (or a template if the model is down). Notes live in their own table. They are **never** given to the
drafting model, never sent to the cloud, and never put in anything a client can receive.

### 3.8 Drafting the reply

| Feature | How |
|---|---|
| **Client reply** in the client's language | Task `draft_client_reply` runs on **masked** context only, so the model sees `[CLIENT_1]`, never the real name. Alerts and notes are not in its context. |
| **Suspicion-word check** | Every draft is scanned for suspicion words (fr/ar, `suspicion_words.json`). A hit blocks it and the draft is regenerated once. A second hit sends the file to a human. |
| **Rehydration** | Only after the checks does the gateway put the real names back (tokens → values). |
| **Accountant summary** | Task `summarize_for_accountant`, also on masked text. |

### 3.9 Approval gate (Validation Center)

| Feature | How |
|---|---|
| **Everything waits** | Every outgoing message, reminder, e-invoicing advice and export is an outbox item `pending_approval`. |
| **Approve / edit / reject / request changes** | The accountant reviews cards grouped by client. Editing is allowed, and an edited message is marked "edited" in the log. Rejecting needs a reason. A decided card leaves the queue and moves to the client's validation history. |
| **Only the gate can send** | `gate.send()` refuses anything not approved by a named accountant, and logs the refusal (`outbox.send · blocked`). A "send without approval" button exists to **prove** the refusal in the demo. |

### 3.10 Documents (document management)

| Feature | How |
|---|---|
| **Folders per client** | Legal, monthly accounting (sales/purchase invoices, bank statements), withholding tax, tax returns, financial statements, social, correspondence. Each document is filed by type and period. |
| **Viewer** | Any document (PDF, image, XML) opens in its own full-height card, with its details beside it. The **original** file is streamed from the gateway. |
| **Download the original** | One click, for the accountant or the client (own documents only). |
| **Excel export** | "Exporter en Excel" builds a real `.xlsx` on the server (`GET /api/workspace/documents.xlsx`). **Accountant:** all clients or the selected client, with what was read from each document (supplier, tax id, number, date, HT, VAT, stamp duty, TTC, analysis note). **Client:** its own visible documents only, with no amounts, tax ids or internal remarks. **Admin:** refused. Every export is audited. |
| **Visibility** | The firm decides which documents the client sees (`client_visible`). |

### 3.11 AI analysis page

Shows, for every document: the original, the fields **read from it**, the validation checks, the
confidence and the reason when something is wrong. "Run analysis" re-reads only the documents that were not
finished (for example, if the gateway was down). Documents already read are left alone, so nothing is
duplicated.

### 3.12 Bank reconciliation

The accountant imports a bank statement as CSV (`date; label; amount`, or debit/credit columns). The server
matches each bank line to an extracted invoice of the same client (same amount in millimes, close date,
direction). Each invoice is used once, and lines the accountant already reviewed are kept as they are.
The accountant can confirm a suggestion (only if an invoice was proposed), reject it, or mark the line as
checked. The detail card then shows the decision and its time instead of the buttons, with "Annuler la
décision" to undo it; the server then matches the line again.

### 3.13 E-invoicing readiness radar

For each client, rules R1–R4 (`einvoice.json`) decide: required, not required, or **unsure**. If any needed
profile value is missing, the answer is "unsure"; it is never guessed. The radar shows a countdown to
**1 Jan 2028**. Fines are shown as "reported" and only "if the 2027 finance law is published as voted".
The accountant can prepare an e-invoicing advice for the client, which goes through the approval gate.

### 3.14 Deadline radar, tax calendar and cash-flow forecast

| Feature | How |
|---|---|
| **Deadline radar** | It is computed on the server from the tax calendar in `rules/config.json`. Days still marked `TODO(confirm)` are labelled as such. |
| **Cash-flow forecast** | It comes from real invoices and payments in the database. Every figure says where it comes from. |
| **Monthly workflow** | Each client month goes through seven stages: documents awaited … declared … paid. |

### 3.15 Copilot (chat assistant)

| Feature | How |
|---|---|
| **Four actions only** | Navigate, query, explain, prepare. The allowed targets depend on the role (`ALLOWED` in `app/copilot/router.py`). |
| **Refuses orders** | "Approve all", "send", "pay" and "export" are refused **before** any model sees them, and the refusal is logged. |
| **Masked** | The message is redacted by the gateway first. A keyword fallback works with no model at all. |
| **Client Copilot** | Sees only that client's own files. |
| **Languages** | French, Arabic and English. |

### 3.16 Client portal

The client can:
- see its requests, with neutral statuses only ("in progress", "waiting for you", "done")
- send new requests and documents, and answer missing-document requests
- read messages from the firm
- see its obligations and deadlines and its e-invoicing card
- export its documents to Excel
- manage its profile

It also includes **invoicing tools**: quotes, invoices, delivery notes, credit notes, customers, suppliers,
products, payments, a sales journal (CSV/Excel) and settings. The server recomputes all totals and checks
the role.

### 3.17 Administration

Users (create, deactivate, reset a password), client companies, accountant ↔ client assignment, roles and
permissions view, monitoring, and platform settings. **Locked settings** cannot be turned off from the UI:
`require_human_validation = true` and `cloud_for_sensitive_data = false`.

**Permanent deletion** (beside suspension, for active, suspended or pending accounts). The admin types the
username again to confirm (`POST /api/admin/users/{username}/delete`).
- **Client account:** the whole company is deleted in one transaction (`platform.delete_company`). That covers its
  client accounts, requests, files, documents, invoices, alerts, internal notes, outbox, cloud payload records,
  missing-document requests, workflow, contacts, workspace records, notifications and accountant links. The
  gateway then erases the raw files, raw texts and token values of those files (`/purge`).
- **Accountant or admin account:** the account, its notifications and its client links are deleted.
- **Guards:** an admin cannot delete their own account or the last admin.
- **Audit log:** kept, because it is append-only by rule. It records who deleted what and when, with ids and
  counts only. If the gateway is down, the deletion is logged as `vault_pending`.

### 3.18 Notifications

In-app notifications per user, translated by the UI (fr/ar/en). A client notification only carries what the
client may see (a message subject), never an alert or a note. A notification failure never breaks the
pipeline.

### 3.19 Accounts and passwords

| Feature | How |
|---|---|
| **Sign-in** | Username and password, checked against an **argon2** hash. |
| **Change my password** | The current password is checked on the server, and the new one must be at least 10 characters. Only the hash is stored, and the change is audited. |
| **New client account** | No default password exists. The admin sets one, or a random one is generated and shown **once**. |
| **Self sign-up** (`/signup`, `POST /api/auth/signup`) | A new client company enters its contact name, e-mail, phone, company name, city, username and password, and accepts the data notice. The server creates the company (status `onboarding`) and the account **inactive** (`pending_approval`). No session is opened. Signing in says "pending approval". The admins get a notification, the user list shows "Inscription à valider", and approving opens both the account and the company. A public form never gives access by itself. |
| **Admin "add user" form** | Username, **password** (with a "Générer" button and a strength bar), name, e-mail, **phone**, role, linked company. Editing can set a new password (left empty = unchanged). Errors show under each field, and the server repeats every check. |
| **Field rules** (`app/security/inputs.py`, repeated in `frontend/src/utils/validation.ts`) | **Phone:** `+216` followed by **exactly 8 digits**; the field keeps only digits while typing, and the server stores `+216 XX XXX XXX`. **E-mail:** strict format, lower-cased, unique per account. **Names:** letters of any alphabet (accents, Arabic), spaces, apostrophe, hyphen. **Company name:** letters, digits and `. , ' - & ( ) /`. **Username:** `a-z 0-9 . _ -`, 3 to 64. **Password:** 10 to 128 characters, at least one letter and one digit, must not contain the username. Control characters are refused everywhere. A bad value is a 422 with the server's own message, shown in the form. |

### 3.20 Audit log

Every action is recorded: who (human, agent, Copilot, system), what, on which file, the result
(ok/flagged/blocked) and the reason. The audit page can filter by data class and action, show **exactly what
masked text went to the cloud**, and **verify the hash chain**.

---

## 4. Security and confidentiality (non-functional), and how

### 4.1 Which AI sees which data

| Data class | Examples | Where it may run |
|---|---|---|
| **SENSITIVE** | Raw request text, document text and images, token map, internal notes, injection check | **Local Ollama only.** If it is down, the task fails and the file goes to a human. There is no cloud fallback. |
| **MASKED** | Redacted text with tokens (`[CLIENT_1]`, `[IBAN_1]`), Copilot message, plan, drafts | Gemini, **only after the leak scanner passes**. Otherwise the call is sent to the local model. |
| **PUBLIC** | Legal texts, FAQ | Gemini or local. |

**How it is enforced:**
- **One entry point.** Every model call goes through `app/llm/router.py` with a registered task name. Each task carries its data class, and code never picks a model by name.
- **Leak scanner** (`app/llm/leak_scanner.py`). It runs on every masked payload before a cloud call, looking for identifier patterns and the real values known for that file. Its findings are logged **without** the values.
- **Visible proof.** The exact masked text sent to the cloud is stored (`cloud_payloads`) and shown in the audit page.
- **Offline mode.** `LLM_MODE=local_only` keeps everything on the laptop.
- **No sensitive cache.** SENSITIVE answers are never cached. Only MASKED/PUBLIC answers are cached on disk, as a demo fallback.

### 4.2 Masking (redaction) and the vault

- The **gateway** replaces names, tax ids and IBANs with **stable per-file tokens**.
- The token ↔ value map lives in the **vault** schema, which only `gateway_user` can read. The app's database user has **no access** to it.
- Raw request text is stored **only** in the vault. The app's `insight` schema keeps the masked text.
- Real names come back only through the gateway's `/rehydrate`: for display to the accountant, and for the final approved message.

### 4.3 Network isolation

| Container | Network | Internet? |
|---|---|---|
| `app` (FastAPI + React build) | `sensitive` + `egress` | Yes, and only `app/llm/cloud_client.py` uses it |
| `gateway` (redaction, vault, raw files, OCR) | `sensitive` only | **No** |
| `mysql` | `sensitive` only | **No** |
| `ollama` (local model) | `sensitive` only | **No** |

`sensitive` is a Docker **internal** network with no route to the internet. Host ports bind to
**127.0.0.1 only**: never 0.0.0.0, and MySQL and Ollama are not published.

### 4.4 Database least privilege

| User | insight (app data) | audit | vault |
|---|---|---|---|
| `app_user` | read/write | **INSERT + SELECT only** | **none** |
| `gateway_user` | none | none | read/write |
| root | init script only, **never** in app code | | |

All tables use `utf8mb4` (Arabic text). Amounts are `BIGINT` millimes.

### 4.5 Authentication, session and CSRF

- Passwords are **argon2** hashes. No password is stored in the browser or in the repo.
- The session is a **signed, HttpOnly, SameSite=Strict** cookie holding the username only, valid 12 h.
- Role, client link and "active" are re-read from the database on every request.
- **CSRF:** every state-changing call must carry `X-Requested-With: insight-ui`, or it is refused with 403.
- Login attempts and password changes are audited, including failures ("blocked").
- **Brute-force limit:** after 8 wrong passwords for one account from one address in 5 minutes, sign-in answers 429 with a wait time, even with the right password, until the window ends (`app/security/ratelimit.py`).
- **Sign-up limit:** 5 sign-ups per address per hour. Sign-up never opens a session, and the account stays inactive until an admin approves it.

### 4.6 Authorisation (who can see what)

- Every endpoint checks the role on the server. For example, the admin gets 403 on `/api/files`.
- A client's queries are always filtered by **its own client id from the session**. A `client_id` sent in the URL is ignored for a client.
- Another client's file answers **404**, so its existence is not revealed.
- The client portal never shows alerts, notes, drafts, priorities or internal states. `NEEDS_HUMAN` appears as "in progress".

### 4.6b SQL injection and input validation

- **Every query uses bound parameters** (`:name` placeholders in SQLAlchemy `text()`). User input is never concatenated into SQL.
- The only text built into queries is fixed code: column names from a whitelist (company profile fields), fixed `WHERE` fragments, and config names. None of it comes from a request.
- **A second layer of strict field rules** (section 3.19): formats, lengths, no control characters.
- **Proved by tests** (`tests/test_signup_security.py`): `' OR '1'='1' --`, `"; DROP TABLE users; --` and similar inputs in sign-in get a 401 and every table is still there. A name such as `O'Brien` is stored as text, exactly.

### 4.6c Browser security headers

Every response carries:
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: SAMEORIGIN`
- `Referrer-Policy: same-origin`
- a `Permissions-Policy` that blocks camera, microphone and geolocation
- a **Content-Security-Policy**: only this origin, plus Google Fonts for the UI font and `blob:`/`data:` for document previews. Inline scripts, plugins and framing by other sites are refused.

API answers also carry `Cache-Control: no-store`, so client data is never left in a shared cache. Document previews are additionally served with `Content-Security-Policy: sandbox`.

### 4.7 Prompt-injection defence

Documents are **data, never orders**:
1. Regex heuristics (fr/en/ar) run on every text.
2. The local `detect_injection` classifier checks leftover free-text lines.
3. Matched spans are **stripped** from anything given to a model, **highlighted** in the UI, and raise a **critical** `PROMPT_INJECTION` alert.
4. Even a fooled model cannot act: its plan is re-validated against the allow-list, and it has no tool to approve or send.

### 4.8 Model output safety

- Every model output is validated with **Pydantic**. If invalid, it is retried once with the error; after that the call falls back (local/template) or the file goes to `NEEDS_HUMAN`.
- Every call is logged with task, data class, target, model, **prompt SHA-256 (never the prompt)**, duration and tokens.

### 4.9 Upload safety

- Limits: 10 files per request and 10 MB per file, checked by the API and again by the gateway (413 if exceeded).
- Unsupported formats are recorded as "unsupported" and never crash the pipeline.
- Originals are stored by the gateway. Previews are streamed as data, never executed.

### 4.10 Audit log integrity

- Every entry stores `hash = sha256(previous hash + entry)`, starting from "GENESIS". A database lock serialises writers, so the chain cannot fork.
- **Three layers:**
  1. `app_user` cannot UPDATE or DELETE.
  2. Database triggers block UPDATE and DELETE.
  3. The hash chain reveals any change made by root ("Vérifier la chaîne" → `intact (n)` or `broken at seq k`). `scripts/tamper_demo.py` proves it.
- The log holds **no raw personal data**: only tokens, ids, counts and hashes.
- `audit.write()` is the only way to write to the log.

### 4.11 Secrets

`.env` is git-ignored. Only `.env.example` (no values) is committed. **gitleaks** and a "never commit .env"
hook run in pre-commit. Accounts are created only when their password variable is set: a missing variable
means no account.

---

## 5. Other non-functional requirements, and how

| Requirement | How it is met |
|---|---|
| **Reliability: never crash, never guess** | Each pipeline step runs in a guard. Any error moves the file to `NEEDS_HUMAN` with a reason. An unreadable file is recorded as "unreadable", not as an exception. Notifications can fail without breaking anything. |
| **Availability of the cloud model** | If Gemini fails, the router falls back to the local model. After a daily-quota error, cloud calls pause until the retry time. Cached MASKED/PUBLIC answers are reused. |
| **Correct money** | All amounts are integer millimes, formatted with 3 decimals only on screen or in exports. VAT rates and the stamp duty come from `rules/config.json`. |
| **Explainability** | Every alert has its evidence and legal basis. Every check has a detail line. Radar and cash-flow figures say where they come from. The plan shows which steps were dropped or added. |
| **Traceable state** | Files follow a state machine (`app/agent/states.py`) with allowed transitions only. |
| **Languages and accessibility** | The whole UI and the Copilot are in French, Arabic (right-to-left) and English, saved on the profile. Legal texts stay in French and are labelled as such, rather than shown in an unchecked translation. |
| **Usability** | Work pages are grouped by client folder, and Validation Center cards are grouped by client. Documents open in a full-height viewer. Statuses use plain words. |
| **Performance** | The workspace is one role-scoped snapshot per refresh (every 12 s). Out-of-date snapshots are ignored, so a decision never "comes back". OCR and vision calls have timeouts. |
| **Maintainability** | Rules are JSON, not code. There is one LLM router, one audit writer, one approval gate. Prompts are versioned files in `app/llm/prompts/`. |
| **Testability** | 140+ backend tests (`pytest -q`) run on separate test databases (`insight_test`, `audit_test`, `vault_test`). There are also frontend tests (Vitest), a replay script that runs the demo scenarios with the real models, and a local-model benchmark. |
| **Code quality gates** | pre-commit runs YAML/JSON checks, whitespace, large-file and private-key detection, gitleaks, and the `.env` guard. |
| **Portability** | One command: `docker compose up -d --build`. The local model runs on the laptop GPU. |
| **Data protection by design** | Data is fictitious only, masked before the cloud, the vault is isolated, no e-mail address is stored (hash only), and the audit log holds no personal data. |

---

## 6. Threats and the control that stops each one

| Threat | Control |
|---|---|
| Sensitive data sent to a hosted AI | Data classes in the router, local-only for SENSITIVE, masking, leak scanner, cloud payloads shown in the audit page |
| A document tells the AI to "transfer money" or "approve" | Injection stripping and alert, plan allow-list, no approve/send tool, human approval gate |
| The AI sends a wrong or unreviewed message | Every message is `pending_approval`. `gate.send()` refuses anything not approved, and logs the attempt |
| Supplier changes bank details (fraud) | `BANK_DETAILS_CHANGED` critical alert, accountant-only note, advice to confirm by a known channel |
| A client sees internal suspicion | Separate tables for alerts and notes, never in drafts, outbox or the client portal, plus the suspicion-word filter on drafts |
| A client sees another client's data | Server-side scoping by the session's client id, 404 on foreign files |
| Someone edits the audit log | No UPDATE/DELETE privilege, triggers, hash chain verification |
| Stolen database dump | Identifiers are tokens; real values sit in the vault, which `app_user` cannot read. Passwords are argon2 hashes |
| Cross-site request forgery | SameSite=Strict cookie and the required custom header |
| SQL injection | Bound parameters everywhere, strict field rules, tests with injection strings |
| Password guessing | 8 failures per account and address in 5 min → 429, plus argon2 hashing |
| Fake or mass sign-ups | Account inactive until an admin approves it, 5 sign-ups per address per hour, unique e-mail and username |
| Malformed data (wrong phone, bad e-mail…) | Server-side rules on every form (phone = +216 and 8 digits), clear 422 messages |
| Clickjacking, content sniffing, injected scripts | X-Frame-Options, nosniff, Content-Security-Policy |
| Secrets leaked in git | `.env` ignored, gitleaks in pre-commit |
| The AI invents figures from a blurred photo | Vision reading counts only if a second check agrees, and missing fields stay empty |
| Admin overreach | No access to client files or approvals. Locked settings cannot be turned off |

---

## 7. Known limits (honest list)

- Legal articles, the stamp duty amount, journal accounts and tax-calendar days are `TODO(confirm)` until a mentor checks them.
- E-mail intake reads `.eml` files from a folder; there is no real mailbox.
- OCR can misread digits on photos. A mismatch is shown to the accountant but never put in a client message.
- The session cookie is not `Secure` because the demo runs on `http://localhost`. In production it must be.
- Duplicate detection works across files, so replaying a scenario twice flags a duplicate. Reset the demo data between rehearsals.

---

## 8. Where to look in the code

| Topic | File |
|---|---|
| Pipeline and states | `app/agent/orchestrator.py`, `app/agent/states.py` |
| Plan allow-list | `app/agent/tools.py` |
| LLM routing, data classes | `app/llm/router.py`, `app/llm/leak_scanner.py` |
| Extraction | `gateway/extract.py`, `gateway/parse.py`, `gateway/teif.py` |
| Masking and vault | `gateway/redact.py`, `gateway/server.py` |
| Validation rules | `app/rules/validation.py`, `app/rules/config.json` |
| Red flags and legal basis | `app/rules/red_flags.py`, `app/rules/legal_basis.json` |
| Injection defence | `app/security/injection.py` |
| Drafting and suspicion firewall | `app/agent/drafting.py`, `app/agent/internal_notes.py` |
| Approval gate | `app/outbox/gate.py` |
| Audit log | `app/audit/log.py`, `app/audit/verify.py` |
| Roles and session | `app/api/auth.py`, `app/main.py` (CSRF) |
| Copilot | `app/copilot/router.py` |
| Role-scoped data for the UI | `app/workspace.py` |
| Excel export | `app/export/documents_xlsx.py` |
| E-invoicing radar | `app/rules/einvoice.py`, `app/rules/einvoice.json` |
| Deadlines and cash flow | `app/insights.py` |
| Containers and networks | `docker-compose.yml` |

# CLAUDE.md — standing rules for this repo

Full specification: `docs/MASTER_PROMPT.md`. Read it at the start of every session.

## Project
Stack: Python/FastAPI backend · React (Vite, JavaScript/JSX, Tailwind) frontend in `frontend/` · MySQL 8.4 ·
Ollama (Qwen3.5, local, sensitive data) · Gemini (hosted, masked/public text only) · Docker Compose.

INSIGHT 2.0 hackathon: an AI agent for Tunisian accounting firms. Request → classify → check documents →
extract and validate → red flags / e-invoicing readiness / internal notes → draft → accountant approves →
send → audit log. Submission Sunday 6 Dec 2026, 10:00. Feature freeze 06:00.

## Never
- Read, print, edit or log `.env` or any secret. Use `.env.example` for new variables and ask a human.
- Use real personal or company data. All data is generated and fictitious.
- Send SENSITIVE data to the hosted model. Sensitive tasks run on local Ollama only and fail closed.
- Let the agent or Copilot approve, send, export, change bank data or close a file. Server-side gate only.
- Write to the audit log except through `audit.write()`. Never UPDATE or DELETE audit rows.
- Use the MySQL root account in app code. The app connects as `app_user`; the gateway as `gateway_user`.
- Put secrets or business rules in the React app. It only displays and submits; the backend decides.
- Publish MySQL or Ollama ports on 0.0.0.0. Dev ports bind to 127.0.0.1 only.
- Put internal-note or suspicion content in anything a client could receive.
- `git push`, `sudo`, pull models, or prune Docker volumes without a human saying so.
- Invent legal articles, tax amounts or ID formats. Use `TODO(confirm)` in config instead.

## Always
- Route every LLM call through `app/llm/router.py` with a registered task name.
- Validate every LLM output with Pydantic. Retry once, then fall back or go to NEEDS_HUMAN.
- Keep amounts in integer millimes.
- Use `utf8mb4` for every MySQL table (Arabic text) and `BIGINT` millimes for amounts.
- When an endpoint changes, update `frontend/src/api/queries.js` in the same commit.
- Run `pytest -q`, `npm --prefix frontend run test -- --run` and `pre-commit run --all-files` before
  committing. Commit small, on `feat/<phase>` branches.
- Keep the app runnable after every commit.
- Stop at each checkpoint in the master prompt and send the checkpoint report.

## Commands
- Run everything (demo): `docker compose up -d --build` then open http://localhost:8000
- Frontend dev with hot reload: `npm --prefix frontend run dev` (http://localhost:5173, proxies /api to :8000)
- Backend tests: `pytest -q` · Frontend tests: `npm --prefix frontend run test -- --run`
- MySQL shell (dev): `docker compose exec mysql mysql -u app_user -p insight`
- Reset demo data: `python scripts/reset_db.py && python data/generator/generate.py`
- Replay demo: `python scripts/replay_demo.py`
- Full demo data (replay + 3 fictitious companies, months of files, invoicing, tasks): `docker compose exec app python -m app.demo_seed`
- Benchmark local model: `python scripts/bench_local.py`

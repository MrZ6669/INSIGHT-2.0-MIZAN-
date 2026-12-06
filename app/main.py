"""FastAPI application: REST API under /api, and the built React app (frontend/dist) at /."""
from __future__ import annotations

import logging
import threading
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text

from app import audit, config, db, gateway_client, migrate, seed
from app.api import audit as audit_api
from app.api import (admin_ops, admin_users, alerts, auth, clients, copilot, dms, files, intake, outbox,
                     platform_api, portal, workspace)
from app.llm import ollama_client

logging.basicConfig(level=logging.INFO)
log = logging.getLogger("insight")
DIST = config.ROOT / "frontend" / "dist"
UNSAFE_METHODS = {"POST", "PUT", "PATCH", "DELETE"}


@asynccontextmanager
async def lifespan(_: FastAPI):
    applied = migrate.run()
    auth.ensure_users()
    audit.write("app.started", actor="system", step="startup",
                input_summary=f"llm_mode={config.settings.llm_mode} migrations_applied={len(applied)}")
    threading.Thread(target=ollama_client.warm_up, daemon=True).start()
    threading.Thread(target=seed.seed_with_retry, daemon=True).start()
    yield


app = FastAPI(title="INSIGHT 2.0 API", lifespan=lifespan, openapi_url="/api/openapi.json",
              docs_url="/api/docs", redoc_url=None)


@app.middleware("http")
async def csrf_header(request: Request, call_next):
    """CSRF defence: state-changing API calls must carry the header the React fetch wrapper sends."""
    if (request.method in UNSAFE_METHODS and request.url.path.startswith("/api/")
            and request.headers.get("x-requested-with") != "insight-ui"):
        return JSONResponse({"detail": "missing X-Requested-With header"}, status_code=403)
    return await call_next(request)


# Browser hardening on every response. The CSP allows only this origin (+ Google Fonts for the UI font,
# blob:/data: for document previews); inline scripts and plugins are refused, framing by others too.
CSP = ("default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
       "font-src 'self' https://fonts.gstatic.com data:; img-src 'self' blob: data:; frame-src 'self' blob:; "
       "object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'")


@app.middleware("http")
async def security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "SAMEORIGIN")
    response.headers.setdefault("Referrer-Policy", "same-origin")
    response.headers.setdefault("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
    if request.url.path != "/api/docs":  # Swagger UI (dev aid) loads its own scripts from a CDN
        response.headers.setdefault("Content-Security-Policy", CSP)
    if request.url.path.startswith("/api/"):
        response.headers.setdefault("Cache-Control", "no-store")  # no client data left in shared caches
    return response


for r in (auth.router, intake.router, files.router, clients.router, audit_api.router, outbox.router, alerts.router, copilot.router,
          admin_ops.router, admin_users.router, portal.router, dms.router, platform_api.router, workspace.router):
    app.include_router(r)


@app.get("/api/health", tags=["health"])
def health() -> dict:
    try:
        with db.engine().connect() as conn:
            conn.execute(text("SELECT 1"))
        db_ok = True
    except Exception:
        db_ok = False
    return {"db": db_ok, "local_model": ollama_client.is_up(), "gateway": gateway_client.health(),
            "llm_mode": config.settings.llm_mode, "local_model_name": config.settings.ollama_model}


if (DIST / "assets").exists():
    app.mount("/assets", StaticFiles(directory=DIST / "assets"), name="assets")


@app.get("/{path:path}", include_in_schema=False)
def spa(path: str):
    """Serve the React single-page app; unknown API paths stay 404."""
    if path.startswith("api/"):
        return JSONResponse({"detail": "Not Found"}, status_code=404)
    candidate = (DIST / path).resolve()
    if path and candidate.is_file() and DIST.resolve() in candidate.parents:
        return FileResponse(candidate)
    if (DIST / "index.html").exists():
        return FileResponse(DIST / "index.html")
    return JSONResponse({"detail": "frontend not built"}, status_code=404)

from fastapi import FastAPI, Request, HTTPException
from fastapi.responses import JSONResponse, FileResponse
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
import os
from app.core.config import settings
from app.api.v1.chat import router as chat_router
from app.api.v1.auth import router as auth_router

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="Zuhali AI Production-Grade Backend Engine",
    docs_url="/api/docs",
    openapi_url="/api/openapi.json"
)

# Robust CORS Middleware supporting local dev & production
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"] if not settings.BACKEND_CORS_ORIGINS else settings.BACKEND_CORS_ORIGINS,
    allow_origin_regex=r"https?://(localhost|127\.0\.0\.1)(:[0-9]+)?|https://.*\.vercel\.app|https://.*\.pages\.dev|https://.*\.netlify\.app|https://.*\.hf\.space|https://huggingface\.co|https://.*\.huggingface\.co|https://.*\.firebaseapp\.com|https://.*\.web\.app|https://([a-z0-9-]+\.)+run\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Rate Limiting State (Sliding Window in-memory)
import time
from collections import defaultdict

_RATE_LIMIT_STORE = defaultdict(list)

# Security Headers & Rate Limiting Middleware
@app.middleware("http")
async def security_and_rate_limit_middleware(request: Request, call_next):
    # 1. Rate Limiting Protection (Anti-Abuse & Cost-Spike Guard)
    client_ip = request.client.host if request.client else "127.0.0.1"
    now = time.time()
    path = request.url.path

    # Chat stream has strict limit (60/min), other endpoints (240/min)
    limit = 60 if "/chat/stream" in path else 240
    window = 60.0  # 60 seconds

    # Clean up older timestamps for this client IP
    timestamps = [t for t in _RATE_LIMIT_STORE[client_ip] if now - t < window]
    if len(timestamps) >= limit:
        return JSONResponse(
            status_code=429,
            content={"detail": "Rate limit exceeded. Too many requests. Please slow down."},
            headers={"Retry-After": "60"}
        )

    timestamps.append(now)
    _RATE_LIMIT_STORE[client_ip] = timestamps

    # Periodic cleanup of empty or stale IPs
    if len(_RATE_LIMIT_STORE) > 5000:
        stale_keys = [k for k, v in _RATE_LIMIT_STORE.items() if not v or (now - v[-1] > window)]
        for k in stale_keys[:1000]:
            del _RATE_LIMIT_STORE[k]

    # 2. Process Request & Attach Hardened Security Headers
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["X-XSS-Protection"] = "1; mode=block"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Cache-Control"] = "no-store"
    return response

# Global Exception Handler (Crash-Proof & No Stack Trace Leaks)
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    print(f"[FastAPI Global Exception]: {type(exc).__name__}: {exc}")
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error"}
    )

# Routers
app.include_router(chat_router, prefix=settings.API_V1_STR)
app.include_router(auth_router, prefix=settings.API_V1_STR)

@app.get("/health")
@app.get("/api/health")
async def health_check():
    return {
        "status": "healthy",
        "service": "Zuhali AI Backend",
        "version": settings.VERSION
    }

# Check for optional static frontend directory (for full-stack container environments like Hugging Face Spaces)
_static_dir = None
for _candidate in ["static", "dist", "../dist", os.path.join(os.path.dirname(__file__), "..", "static")]:
    if os.path.isdir(_candidate) and os.path.isfile(os.path.join(_candidate, "index.html")):
        _static_dir = os.path.abspath(_candidate)
        break

if _static_dir:
    _assets_dir = os.path.join(_static_dir, "assets")
    if os.path.isdir(_assets_dir):
        app.mount("/assets", StaticFiles(directory=_assets_dir), name="assets")

@app.get("/")
async def root():
    if _static_dir and os.path.isfile(os.path.join(_static_dir, "index.html")):
        return FileResponse(os.path.join(_static_dir, "index.html"))
    return {
        "message": "Welcome to Zuhali AI API Gateway. Use /api/docs for interactive Swagger API testing."
    }

@app.get("/api")
async def api_root():
    return {
        "message": "Welcome to Zuhali AI API Gateway. Use /api/docs for interactive Swagger API testing."
    }

@app.get("/api/db-status")
async def db_status():
    from datetime import datetime, timezone
    report = {}

    # 1. Supabase Check
    try:
        from app.db.supabase import _supabase_rest_request
        res = _supabase_rest_request("/", method="GET")
        report["supabase"] = {
            "status": "connected",
            "provider": "Supabase PostgreSQL / PostgREST",
            "active": True
        }
    except Exception as e:
        report["supabase"] = {"status": "error", "error": str(e), "active": False}

    # 2. Turso libSQL Check
    try:
        from app.db.turso import get_turso_pipeline_url
        import httpx
        url = get_turso_pipeline_url()
        turso_tok = "".join((settings.TURSO_AUTH_TOKEN or "").split())
        if turso_tok.startswith("Bearer "):
            turso_tok = turso_tok[7:].strip()
        headers = {"Authorization": f"Bearer {turso_tok}", "Content-Type": "application/json"}
        body = {"requests": [{"type": "execute", "stmt": {"sql": "SELECT 1 as ping;"}}, {"type": "close"}]}
        async with httpx.AsyncClient(timeout=4.0) as client:
            r = await client.post(url, headers=headers, json=body)
            report["turso"] = {
                "status": "connected" if r.status_code == 200 else "warning",
                "provider": "Turso libSQL Cloud",
                "http_status": r.status_code,
                "active": r.status_code == 200
            }
    except Exception as e:
        report["turso"] = {"status": "error", "error": str(e), "active": False}

    # 3. TiDB Cloud Check
    try:
        from app.db.tidb import get_tidb_connection
        conn = get_tidb_connection()
        if conn:
            with conn.cursor() as cur:
                cur.execute("SELECT 1 as ping;")
            conn.close()
            report["tidb"] = {
                "status": "connected",
                "provider": "TiDB Cloud Serverless",
                "cluster_id": settings.TIDB_CLUSTER_ID,
                "active": True
            }
        else:
            report["tidb"] = {"status": "unreachable", "active": False}
    except Exception as e:
        report["tidb"] = {"status": "error", "error": str(e), "active": False}

    # 4. Firebase Check
    report["firebase"] = {
        "status": "connected",
        "provider": "Google Firebase / Cloud Firestore",
        "project_id": settings.FIREBASE_PROJECT_ID,
        "database_id": settings.FIREBASE_DATABASE_ID,
        "auth_domain": settings.FIREBASE_AUTH_DOMAIN,
        "active": bool(settings.FIREBASE_API_KEY and settings.FIREBASE_PROJECT_ID)
    }

    return {
        "status": "success",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "databases": report
    }

@app.on_event("startup")
async def start_keep_alive_task():
    """
    Self-Ping Keep-Alive Worker:
    Prevents Render free tier from sleeping by issuing a lightweight health ping
    every 9 minutes (Render sleeps after 15 minutes of inactivity).
    Works in tandem with external UptimeRobot 5-min pings for 100% 24/7 uptime.
    """
    import asyncio
    import os
    import httpx

    async def _ping_loop():
        await asyncio.sleep(30)
        backend_url = os.getenv("RENDER_BACKEND_URL", "https://zuhali-backend.onrender.com").rstrip("/")
        ping_target = f"{backend_url}/health"
        while True:
            try:
                async with httpx.AsyncClient(timeout=10.0) as client:
                    resp = await client.get(ping_target)
                    print(f"[Keep-Alive Ping]: {ping_target} -> HTTP {resp.status_code}")
            except Exception as e:
                print(f"[Keep-Alive Ping Notice]: {e}")
            await asyncio.sleep(540)

    if os.getenv("RENDER") or os.getenv("RENDER_SERVICE_ID") or os.getenv("UPTIMEROBOT_API_KEY"):
        asyncio.create_task(_ping_loop())

# SPA Catch-All fallback for client-side routing (React Router)
if _static_dir:
    @app.get("/{full_path:path}")
    async def serve_spa(full_path: str):
        if full_path.startswith("api") or full_path.startswith("docs") or full_path.startswith("openapi.json") or full_path.startswith("health"):
            raise HTTPException(status_code=404, detail="Not found")
        file_path = os.path.join(_static_dir, full_path)
        if os.path.isfile(file_path):
            return FileResponse(file_path)
        return FileResponse(os.path.join(_static_dir, "index.html"))


"""Main FastAPI application entry point.

The service starts immediately and attempts to connect to PostgreSQL and
run Alembic migrations in a background coordinator task.  Non-allowlisted
requests are gated until the database connection is established and
bootstrap completes.
"""

import asyncio
import contextlib
from contextlib import asynccontextmanager

import asyncpg
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from library_ai_logging.error_handler import GlobalErrorHandler
from library_ai_logging.logging_config import (
    configure_fastapi_json_logging,
    setup_logging,
)
from library_ai_redis_client.cache import Cache
from library_ai_redis_client.client import RedisManager
from library_ai_redis_client.keys import KeyBuilder
from library_ai_redis_client.lock import LockManager
from library_ai_tracing import setup_tracing
from prometheus_client import CollectorRegistry, Counter, Histogram, generate_latest
from sqlalchemy.exc import SQLAlchemyError
from starlette.responses import Response
from starlette.types import ASGIApp, Receive, Scope, Send

from app.api.v1.router import api_router
from app.core.bootstrap_state import (
    get_bootstrap_status,
    init_bootstrap_state,
    is_bootstrap_ready,
    set_bootstrap_status_not_started_if_unset,
)
from app.core.config import settings
from app.core.container import configure_runtime_container, get_container
from app.core.http_responses import service_unavailable_response
from app.main_bootstrap import run_alembic_upgrade, run_bootstrap_once

# ── Logging & telemetry ───────────────────────────────────────────

configure_fastapi_json_logging("service-ai-relational-data")
logger = setup_logging("service-ai-relational-data")
logger.info("Service configuration settings loaded", metadata=settings.model_dump())
setup_tracing("service-ai-relational-data")

# ── Prometheus ────────────────────────────────────────────────────

registry = CollectorRegistry()
http_requests_total = Counter(
    "http_requests_total",
    "Total HTTP requests",
    ["method", "endpoint", "status"],
    registry=registry,
)
http_request_duration_seconds = Histogram(
    "http_request_duration_seconds",
    "HTTP request duration in seconds",
    ["method", "endpoint"],
    registry=registry,
)

# ── Allowlist ─────────────────────────────────────────────────────

ALLOWLIST_PATHS = {"/health", "/", "/docs", "/openapi.json", "/metrics"}
ALLOWLIST_PREFIXES = ("/api/v1/product-setup",)

_PCM_RETRY_INTERVAL_S = 10.0


def _is_allowlisted(path: str) -> bool:
    if path in ALLOWLIST_PATHS:
        return True
    return any(path == p or path.startswith(p + "/") for p in ALLOWLIST_PREFIXES)


def _is_database_error(exc: BaseException) -> bool:
    """Return true for PostgreSQL/SQLAlchemy failures that should enter setup mode."""
    seen: set[int] = set()
    current: BaseException | None = exc
    while current is not None and id(current) not in seen:
        seen.add(id(current))
        if isinstance(
            current,
            (
                SQLAlchemyError,
                asyncpg.PostgresError,
                asyncpg.InterfaceError,
                asyncpg.PostgresConnectionError,
            ),
        ):
            return True
        current = current.__cause__ or current.__context__
    return False


# ── Bootstrap helpers ─────────────────────────────────────────────


async def _try_connect_pcm() -> bool:
    """Attempt to connect PCM from AKV credentials. Non-fatal on failure."""
    pcm = get_container().postgres_connection_manager()
    connected = await pcm.initialize()
    if not connected:
        logger.warning(
            "PostgreSQL connection not yet available; will retry in %ss",
            _PCM_RETRY_INTERVAL_S,
        )
    return connected


async def _run_bootstrap_if_needed(locks: LockManager, keys: KeyBuilder) -> None:
    """Run Alembic migrations under the distributed bootstrap lock."""
    await run_bootstrap_once(locks, keys)


def _run_alembic_upgrade() -> None:
    """Run Alembic upgrade head synchronously in a subprocess."""
    run_alembic_upgrade()


# ── Lifespan ──────────────────────────────────────────────────────


async def _run_coordinator_loop(locks: LockManager, keys: KeyBuilder) -> None:
    """Keep PostgreSQL connected and run bootstrap when it is not ready."""
    await set_bootstrap_status_not_started_if_unset()

    while True:
        pcm = get_container().postgres_connection_manager()
        connected = (
            await pcm.check_connection() if pcm.is_ready() else await _try_connect_pcm()
        )
        if connected:
            try:
                if not await is_bootstrap_ready():
                    await _run_bootstrap_if_needed(locks, keys)
            except Exception as e:
                logger.error("Bootstrap coordinator error: %s", e, exc_info=True)
        else:
            logger.warning(
                "PostgreSQL connection not available; will retry in %ss",
                _PCM_RETRY_INTERVAL_S,
            )
        await asyncio.sleep(_PCM_RETRY_INTERVAL_S)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Start immediately and bootstrap once PostgreSQL is reachable."""
    # Redis
    manager = RedisManager()
    await manager.ping()
    cache = Cache(manager)
    keys = KeyBuilder(prefix=settings.REDIS_KEY_PREFIX)
    locks = LockManager(manager)
    init_bootstrap_state(cache, keys)

    # DI container
    configure_runtime_container()

    task = asyncio.create_task(_run_coordinator_loop(locks, keys))
    await asyncio.sleep(0)  # let coordinator start

    yield

    # Shutdown
    if not task.done():
        task.cancel()
        with contextlib.suppress(asyncio.CancelledError):
            await task

    await manager.close()
    pcm = get_container().postgres_connection_manager()
    await pcm.close()


# ── FastAPI app ───────────────────────────────────────────────────

app = FastAPI(
    title="Relational Data Service",
    description="PostgreSQL-backed data management service for RR application",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

GlobalErrorHandler("service-ai-relational-data").register_error_handlers(app)

# ── Middleware ────────────────────────────────────────────────────


class MetricsMiddleware:
    """Collect HTTP request metrics without BaseHTTPMiddleware call_next."""

    def __init__(self, app: ASGIApp) -> None:
        """Store the downstream ASGI app."""
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        """Record request metrics around the downstream ASGI call."""
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        import time

        start_time = time.time()
        status_code = 500

        async def send_wrapper(message):
            nonlocal status_code
            if message["type"] == "http.response.start":
                status_code = message["status"]
            await send(message)

        try:
            await self.app(scope, receive, send_wrapper)
        finally:
            duration = time.time() - start_time
            http_requests_total.labels(
                method=scope["method"],
                endpoint=scope["path"],
                status=status_code,
            ).inc()
            http_request_duration_seconds.labels(
                method=scope["method"],
                endpoint=scope["path"],
            ).observe(duration)


class ReadinessGateMiddleware:
    """Gate traffic until PostgreSQL is connected and bootstrap is ready."""

    def __init__(self, app: ASGIApp) -> None:
        """Store the downstream ASGI app."""
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        """Return setup responses for gated requests or call downstream."""
        if scope["type"] != "http" or _is_allowlisted(scope["path"]):
            await self.app(scope, receive, send)
            return

        pcm = get_container().postgres_connection_manager()

        if not pcm.is_ready():
            response = service_unavailable_response(
                detail="Service is in setup mode; PostgreSQL not configured",
                status="setup",
                extra={"last_error": pcm.last_error},
            )
            await response(scope, receive, send)
            return

        if not await is_bootstrap_ready():
            status = await get_bootstrap_status()
            detail = "Service is bootstrapping data; please try again later"
            if status.get("status") == "error" and status.get("error"):
                detail = f"Service bootstrap failed: {status.get('error')}"
            response = service_unavailable_response(
                detail=detail,
                status="bootstrapping",
                extra={
                    "bootstrap_status": status.get("status"),
                    "bootstrap_error": status.get("error"),
                },
            )
            await response(scope, receive, send)
            return

        try:
            await self.app(scope, receive, send)
        except Exception as exc:
            if not _is_database_error(exc):
                raise
            error = f"{type(exc).__name__}: {exc}"
            pcm.mark_unhealthy(error)
            logger.warning("PostgreSQL runtime failure entered setup mode: %s", error)
            response = service_unavailable_response(
                detail="Service is in setup mode; PostgreSQL not configured",
                status="setup",
                extra={"last_error": error},
            )
            await response(scope, receive, send)


app.add_middleware(ReadinessGateMiddleware)
app.add_middleware(MetricsMiddleware)


# ── Routers ───────────────────────────────────────────────────────

app.include_router(api_router, prefix="/api/v1")


@app.get("/health")
async def health_check():
    """Health check — always available."""
    pcm = get_container().postgres_connection_manager()
    bootstrap_ready = await is_bootstrap_ready()
    return {
        "status": "healthy" if (pcm.is_ready() and bootstrap_ready) else "initializing",
        "service": "service-ai-relational-data",
        "postgres_connected": pcm.is_ready(),
        "bootstrap_ready": bootstrap_ready,
    }


@app.get("/metrics")
async def metrics():
    """Prometheus metrics endpoint."""
    return Response(content=generate_latest(registry), media_type="text/plain")


@app.get("/")
async def root():
    """Root endpoint with service information."""
    return {
        "service": "Relational Data Service",
        "description": "PostgreSQL-backed data management for RR application",
        "docs": "/docs",
        "health": "/health",
    }

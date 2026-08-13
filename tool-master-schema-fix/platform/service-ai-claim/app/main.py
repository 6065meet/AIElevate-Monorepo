"""Main module for Claim Service Application."""

import asyncio
import os
import time
from contextlib import asynccontextmanager

# Must be set before prometheus_client is imported — the library reads this env
# var once at module load time into a module-level `_use_created` bool.  Any
# import of prometheus_client that happens first (including transitive ones)
# will bake in the wrong value and _created series will be emitted regardless.
os.environ.setdefault("PROMETHEUS_DISABLE_CREATED_SERIES", "true")

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from library_ai_lifecycle_management import LifecycleManager, configure_app
from library_ai_logging.logging_config import setup_logging
from library_ai_tracing import teardown_tracing
from prometheus_client import Counter, Histogram

from app.api.v1.endpoints import (
    claims,
    metrics,
    organizations,
)
from app.core.container import configure_runtime_container

# ─── TEMPORARY: per-service denial_code_items backfill (AI-14933) ─────────────
# Self-triggering data migration — no feature flag, env var, or manual restart.
# The task waits for service-ai-data's reindex to go live, then adds the field to
# whatever claims still lack it. It keeps no completion marker: the sweep selects
# only documents that still need the work, so it converges and later startups cost
# one query. To remove once data is stable: delete this block, the create_task line
# in lifespan() below, and app/managers/per_service_denial_code_backfill.py.
from app.managers.per_service_denial_code_backfill import (
    PerServiceDenialCodeBackfillManager,
)


async def _run_per_service_denial_code_backfill() -> None:
    """Kick off the one-time backfill out of band (never blocks/crashes startup)."""
    try:
        await PerServiceDenialCodeBackfillManager().run_once_after_reindex()
    except Exception as exc:  # noqa: BLE001 - a backfill error must not take the service down
        setup_logging().error(
            f"per-service denial_code_items backfill task failed: {exc}"
        )


# ─── END TEMPORARY (AI-14933) ─────────────────────────────────────────────────


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Service lifecycle for graceful shutdown and client cleanup."""
    app.state.is_shutting_down = False
    app.state.container = configure_runtime_container()
    lifecycle = LifecycleManager(
        default_timeout_s=15, logger_name=os.getenv("SERVICE_NAME")
    )

    lifecycle.add_shutdown_step("container.close", app.state.container.close)
    lifecycle.add_shutdown_step("tracing.teardown", teardown_tracing)

    await lifecycle.startup()
    # TEMPORARY (AI-14933): fire-and-forget one-time backfill; kept on app.state
    # so it isn't garbage-collected. Delete with the block above once data is stable.
    app.state.denial_backfill_task = asyncio.create_task(
        _run_per_service_denial_code_backfill()
    )
    try:
        yield
    finally:
        app.state.is_shutting_down = True
        await lifecycle.shutdown()


app = FastAPI(title="Claim Service", version="1.0.0", lifespan=lifespan)
app.state.is_shutting_down = False

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allow only specific origin
    allow_credentials=True,
    allow_methods=["*"],  # Allow all methods (GET, POST, etc.)
    allow_headers=["*"],  # Allow all headers
)

# Register REST API routers
app.include_router(claims.router, prefix="/api/v1", tags=["Claims"])
app.include_router(organizations.router, prefix="/api/v1", tags=["Organizations"])
app.include_router(metrics.router, tags=["Metrics"])


logger = configure_app(app, service_name=os.getenv("SERVICE_NAME"))
logger.info("Service configuration settings loaded")

# Prometheus metrics — registered on the default REGISTRY so that
# generate_latest() in the /metrics endpoint picks them up.
REQUEST_COUNT = Counter(
    "http_requests_total",
    "Total number of requests",
    ["method", "endpoint", "status"],
)

REQUEST_LATENCY = Histogram(
    "http_request_duration_seconds",
    "Request processing time",
    ["method", "endpoint"],
    buckets=[0.25, 0.5, 0.75, 1.0, 2.5, 5.0],
)


@app.middleware("http")
async def log_and_metrics_middleware(request, call_next):
    """Track request metrics and log activity."""
    method = request.method
    raw_endpoint = request.url.path

    # Exclude infra-polling paths from request counting/logging.
    if raw_endpoint in {"/health", "/metrics"}:
        return await call_next(request)

    client_ip = request.client.host if request.client else "unknown"

    # Normalize the endpoint label to the route template (e.g.
    # /api/v1/claims/{claim_id}/notes) instead of the raw URL so that
    # dynamic path segments don't cause cardinality explosion.  We break on
    # the first matching route regardless of whether it contains '{' — the
    # previous guard skipped static routes, letting the loop fall through to
    # a parameterised route that happened to match the same regex.
    normalized_endpoint = raw_endpoint
    for route in request.app.routes:
        if hasattr(route, "path_regex") and route.path_regex.match(raw_endpoint):
            if hasattr(route, "path"):
                normalized_endpoint = route.path
                break
        elif hasattr(route, "path") and route.path == raw_endpoint:
            normalized_endpoint = route.path
            break

    logger.debug(f"Incoming request: {method} {raw_endpoint} from {client_ip}")
    start_time = time.time()
    status_code = 500  # Default to server error

    try:
        response = await call_next(request)
        status_code = response.status_code
    except Exception as e:
        logger.error(f"Request failed: {method} {raw_endpoint} - {str(e)}")
        raise
    finally:
        # Always record metrics even if request fails
        duration = time.time() - start_time
        # Use normalized endpoint (route template) for metrics to prevent
        # cardinality explosion
        REQUEST_LATENCY.labels(method=method, endpoint=normalized_endpoint).observe(
            duration
        )
        REQUEST_COUNT.labels(
            method=method, endpoint=normalized_endpoint, status=status_code
        ).inc()

        # Log with appropriate level based on status code (use raw endpoint for logs)
        log_message = (
            f"Completed: {method} {raw_endpoint} {status_code} ({duration:.2f}s)"
        )
        if status_code >= 500:
            logger.error(log_message)
        elif status_code >= 400:
            logger.warning(log_message)
        else:
            logger.info(log_message)

    return response


@app.get("/health")
def health_check():
    """Health check endpoint to verify the API is running."""
    if getattr(app.state, "is_shutting_down", False):
        return JSONResponse(status_code=503, content={"status": "ShuttingDown"})
    return {"status": "Healthy"}

"""Main entry point for the Data Service API."""

import asyncio
import os
import time

from fastapi import FastAPI, Request
from fastapi.concurrency import asynccontextmanager
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from library_ai_logging.error_handler import GlobalErrorHandler
from library_ai_logging.logging_config import (
    configure_fastapi_json_logging,
    setup_logging,
)
from library_ai_tracing import setup_tracing

# Suppress _created timestamp series before prometheus_client initialises.
os.environ.setdefault("PROMETHEUS_DISABLE_CREATED_SERIES", "true")

from prometheus_client import Counter, generate_latest
from starlette.responses import Response

from app.api.v1.endpoints import akv, data, elastic, filesystem, sql
from app.core.bootstrap_state import (
    cleanup_nonexpiring_bootstrap_run_lock,
    cleanup_old_startup_keys,
    get_bootstrap_error,
    get_bootstrap_status,
    get_elastic_error,
    get_elastic_status,
    is_bootstrap_ready,
    is_elastic_ready,
    reset_stale_bootstrap_in_progress,
    set_elastic_status_not_started_if_unset,
    set_status_not_started_if_unset,
)
from app.core.config import settings
from app.managers.elastic_connection_manager import ecm
from app.managers.setup_coordinator import setup_coordinator
from app.runtime.bootstrap import bootstrap
from app.runtime.redis_runtime import close_redis_runtime, init_redis_runtime
from scripts.background_task_runner import (
    start_background_task_runner,
    stop_background_task_runner,
)

# Configure FastAPI/Uvicorn JSON logging BEFORE setting up application logging
configure_fastapi_json_logging()

# Setup logging
logger = setup_logging()
logger.info("Service configuration settings loaded", metadata=settings.model_dump())


async def _resolve_and_apply_connection() -> bool:
    """Resolve and apply an ES connection.

    Get ES config to use and try to apply it.
    Returns True if a working connection is applied (ecm.is_ready()), else False.
    """
    try:
        loaded = await ecm.load_record_from_akv_cached(use_cache=True)
    except Exception as e:
        logger.error(
            f"Failed loading ES config from AKV: {e}",
            metadata={"startup_phase": "resolve_es_config"},
        )
        loaded = None

    if loaded is None:
        logger.info(
            "No ES config found in AKV (non-deployed mode).",
            metadata={"startup_phase": "resolve_es_config"},
        )
        return False

    record, _version = loaded
    try:
        await ecm.apply_connection(record.config)
        logger.info(
            "Applied ES connection from AKV (non-deployed mode).",
            metadata={"startup_phase": "resolve_es_config"},
        )
        return True
    except Exception as e:
        logger.error(
            f"AKV ES config present but failed to connect: {e}",
            metadata={"startup_phase": "resolve_es_config"},
        )
        return False


async def _bootstrap_once_if_needed():
    """Bootstrap the service if needed.

    Delegates decisioning to SetupCoordinator so startup and API paths
    share one source of orchestration truth.
    """
    started = await setup_coordinator.ensure_bootstrap_started_if_needed(
        setup_coordinator.build_startup_manager
    )
    if started:
        logger.info(
            "Startup bootstrap decision: started on this pod.",
            metadata={
                "startup_phase": "bootstrap_decision",
                "decision": "started",
            },
        )
    else:
        logger.info(
            "Startup bootstrap decision: skipped/no-op on this pod; "
            "see coordinator reason logs.",
            metadata={
                "startup_phase": "bootstrap_decision",
                "decision": "skipped_or_noop",
            },
        )


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Lifespan context manager for the FastAPI application."""
    await init_redis_runtime()
    redis_runtime_initialized = True

    async def coordinator():
        await cleanup_nonexpiring_bootstrap_run_lock()
        await cleanup_old_startup_keys()
        await reset_stale_bootstrap_in_progress()
        await set_elastic_status_not_started_if_unset()
        await set_status_not_started_if_unset()

        have_conn = await _resolve_and_apply_connection()
        if have_conn:
            try:
                await _bootstrap_once_if_needed()
            except Exception as e:
                logger.error(
                    "Failed to trigger bootstrap at startup: %s",
                    e,
                    exc_info=True,
                    metadata={
                        "startup_phase": "bootstrap_trigger",
                    },
                )

            try:
                await bootstrap.wait_complete()
            except Exception as e:
                logger.error(
                    "Bootstrap run failed at startup: %s",
                    e,
                    exc_info=True,
                    metadata={"startup_phase": "bootstrap_wait"},
                )

            if await is_bootstrap_ready():
                try:
                    start_background_task_runner()
                except Exception as e:  # pragma: no cover - defensive
                    logger.error(
                        "Failed to start background task runner: %s", e, exc_info=True
                    )
        else:
            logger.info(
                "No working ES connection at startup; service will remain gated "
                "until a config is applied and bootstrap completes.",
                metadata={"startup_phase": "resolve_es_config"},
            )

    task = asyncio.create_task(coordinator())

    try:
        yield
    finally:
        # Stop background runner first, then wait for coordinator to finish.
        try:
            await stop_background_task_runner()
        except Exception as e:  # pragma: no cover - defensive
            logger.error("Failed to stop background task runner: %s", e, exc_info=True)
        await task
        try:
            await ecm._akv.aclose()
        except Exception as e:  # pragma: no cover - defensive
            logger.error("Failed to close AKV async client: %s", e, exc_info=True)
        if redis_runtime_initialized:
            await close_redis_runtime()


app = FastAPI(title="Data Service", version="1.0.0", lifespan=lifespan)

# Setup tracing using library_ai_tracing
setup_tracing(app)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allow only specific origin
    allow_credentials=True,
    allow_methods=["*"],  # Allow all methods (GET, POST, etc.)
    allow_headers=["*"],  # Allow all headers
)


# Exact paths that should always bypass the gate
ALLOWLIST_PATHS = {"/health", "/metrics", "/docs", "/redoc", "/openapi.json"}

# Route subtree(s) that should bypass the gate (no trailing slash)
SETUP_ALLOWLIST_PREFIXES = (
    "/api/v1/product-setup",
    "/api/v1/akv",
)


def _is_allowlisted(path: str) -> bool:
    if path in ALLOWLIST_PATHS:
        return True
    # allow the subtree root and any sub-path below it
    return any(path == p or path.startswith(p + "/") for p in SETUP_ALLOWLIST_PREFIXES)


@app.middleware("http")
async def bootstrap_middleware(request: Request, call_next):
    """Gates requests until ES connection is applied and bootstrap is complete."""
    path = request.url.path

    if _is_allowlisted(path):
        return await call_next(request)

    # 1) Cluster-wide ES connection gate (Redis-backed shared state)
    if not await is_elastic_ready():
        es_status = await get_elastic_status()
        es_error = await get_elastic_error()

        if es_status == "in_progress":
            detail = "Service is in setup mode; Elasticsearch configuration in progress"
        elif es_status == "error":
            suffix = f": {es_error}" if es_error else ""
            detail = (
                "Service is in setup mode; Elasticsearch configuration error" + suffix
            )
        else:
            detail = "Service is in setup mode; Elasticsearch not configured"

        return JSONResponse(
            status_code=503,
            content={
                "detail": detail,
                "status": "setup",
            },
        )

    # 2) Per-worker ES client gate:
    #    If the cluster is marked ready but THIS worker hasn't yet applied
    #    a connection, try to resolve/apply it lazily. This covers the case
    #    where product-setup hit only one worker.
    if not ecm.is_ready():
        try:
            await _resolve_and_apply_connection()
        except Exception as e:
            logger.error(
                f"Failed to resolve/apply ES connection in worker during request: {e}",
                exc_info=True,
            )

        if not ecm.is_ready():
            # Still no local client; treat as setup-level failure for this worker.
            return JSONResponse(
                status_code=503,
                content={
                    "detail": "Service is in setup mode; Elasticsearch not configured",
                    "status": "setup",
                },
            )

    # 3) Bootstrap gate: require Redis READY state (cluster-scoped completion)
    if not await is_bootstrap_ready():
        bootstrap_status = await get_bootstrap_status()
        bootstrap_error = await get_bootstrap_error()
        detail = "Service is bootstrapping data; please try again later"
        if bootstrap_status == "error" and bootstrap_error:
            detail = f"Service bootstrap failed: {bootstrap_error}"
        return JSONResponse(
            status_code=503,
            content={
                "detail": detail,
                "status": "bootstrapping",
            },
        )

    return await call_next(request)


# ===== PROMETHEUS SETUP =====
# Metrics are registered on the default REGISTRY so generate_latest()
# captures them alongside process, tracing, and QUERY_DURATION metrics.
REQUEST_COUNT = Counter(
    "http_requests_total",
    "Total number of HTTP requests",
    ["method", "endpoint", "status"],
)


# Paths excluded from request counting/logging to avoid infra-polling noise.
_EXCLUDED_PATHS = {"/health", "/metrics"}


# ===== MIDDLEWARE =====
@app.middleware("http")
async def log_and_metrics_middleware(request, call_next):
    """Track request metrics and log activity."""
    method = request.method
    raw_endpoint = request.url.path

    if raw_endpoint in _EXCLUDED_PATHS:
        return await call_next(request)

    client_ip = request.client.host if request.client else "unknown"

    # Normalize to the matched route template so the endpoint label is
    # bounded by the number of routes, not traffic volume.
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


# ===== METRICS ENDPOINT =====
@app.get("/metrics", include_in_schema=False)
async def metrics_endpoint():
    """Prometheus metrics endpoint."""
    return Response(content=generate_latest(), media_type="text/plain")


# Register REST API for data retrieve
app.include_router(data.router, prefix="/api/v1/data", tags=["Index and Doc Retrieval"])
app.include_router(
    elastic.router, prefix="/api/v1/product-setup", tags=["Elasticsearch Setup"]
)
app.include_router(akv.router, prefix="/api/v1/akv", tags=["Azure Key Vault"])
app.include_router(sql.router, prefix="/api/v1/sql", tags=["SQL Runner"])
app.include_router(
    filesystem.router, prefix="/api/v1/filesystem", tags=["Filesystem Access"]
)

# Register error handlers
GlobalErrorHandler(logger).register_error_handlers(app)


@app.get("/health")
def health_check():
    """Health check endpoint."""
    return {"status": "Healthy"}

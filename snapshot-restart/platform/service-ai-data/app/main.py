"""Main entry point for the Data Service API."""

import asyncio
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
from prometheus_client import CollectorRegistry, Counter, Histogram, generate_latest
from starlette.responses import Response

from app.api.v1.endpoints import akv, data, elastic, sql
from app.core.bootstrap_state import (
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
from app.core.metrics import metrics_registry
from app.managers.elastic_connection_manager import ecm
from app.managers.startup_manager import StartupManager, get_resource_root_dir
from app.runtime.bootstrap import bootstrap
from app.runtime.redis_runtime import close_redis_runtime, init_redis_runtime
from app.services.elastic_service import ElasticService
from scripts.background_task_runner import (
    start_background_task_runner,
    stop_background_task_runner,
)

# Configure FastAPI/Uvicorn JSON logging BEFORE setting up application logging
configure_fastapi_json_logging()

# Setup logging
logger = setup_logging()
logger.info("Service configuration settings loaded", metadata=settings.model_dump())


# Bootstrap completion tracking
def _startup_manager_factory() -> StartupManager:
    resources_root = get_resource_root_dir()
    return StartupManager(
        ElasticService(ecm.client),
        resources_root=resources_root,
    )


async def _resolve_and_apply_connection() -> bool:
    """Resolve and apply an ES connection.

    Get ES config to use and try to apply it.
    Returns True if a working connection is applied (ecm.is_ready()), else False.
    """
    try:
        loaded = await ecm.load_record_from_akv_cached(use_cache=True)
    except Exception as e:
        logger.error(f"Failed loading ES config from AKV: {e}")
        loaded = None

    if loaded is None:
        logger.info("No ES config found in AKV (non-deployed mode).")
        return False

    record, _version = loaded
    try:
        await ecm.apply_connection(record.config)
        logger.info("Applied ES connection from AKV (non-deployed mode).")
        return True
    except Exception as e:
        logger.error(f"AKV ES config present but failed to connect: {e}")
        return False


async def _bootstrap_once_if_needed():
    """Bootstrap the service if needed.

    Checks the cluster-wide bootstrap state before triggering a local run.
    If another pod already holds the distributed lock (status == 'in_progress'),
    this pod defers immediately rather than blocking for BOOTSTRAP_LOCK_WAIT_S
    on lock acquisition and emitting misleading 'bootstrap started' log lines.
    The middleware will continue to gate data requests via Redis state until the
    leader pod marks bootstrap complete.
    """
    if await is_bootstrap_ready():
        return

    # Check cluster-wide status BEFORE triggering.
    # reset_stale_bootstrap_in_progress() has already run at startup, so
    # 'in_progress' here means a live pod genuinely holds the bootstrap lock.
    status = await get_bootstrap_status()
    if status == "in_progress":
        logger.info(
            "Bootstrap is already in progress on another pod; "
            "this instance will serve health/metrics and wait for the "
            "leader to mark bootstrap complete."
        )
        return

    started = await bootstrap.trigger(_startup_manager_factory)
    if started:
        logger.info("Bootstrap background run started on this pod.")
    else:
        logger.info("Bootstrap already running in this process.")


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Lifespan context manager for the FastAPI application."""
    await init_redis_runtime()
    await cleanup_old_startup_keys()
    await reset_stale_bootstrap_in_progress()
    await set_elastic_status_not_started_if_unset()
    await set_status_not_started_if_unset()

    async def coordinator():
        have_conn = await _resolve_and_apply_connection()
        if have_conn:
            try:
                await _bootstrap_once_if_needed()
            except Exception as e:
                logger.error(
                    "Failed to trigger bootstrap at startup: %s", e, exc_info=True
                )

            try:
                await bootstrap.wait_complete()
            except Exception as e:
                logger.error("Bootstrap run failed at startup: %s", e, exc_info=True)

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
                "until a config is applied and bootstrap completes."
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
# Create custom registry to avoid conflicts
custom_registry = CollectorRegistry()

# Define metrics
REQUEST_COUNT = Counter(
    "http_requests_total",
    "Total number of HTTP requests",
    ["method", "endpoint", "status"],
    registry=custom_registry,
)

REQUEST_LATENCY = Histogram(
    "http_request_duration_seconds",
    "Request processing time in seconds",
    ["method", "endpoint"],
    buckets=[0.25, 0.5, 0.75, 1.0, 2.5, 5.0],
    registry=custom_registry,
)


# ===== MIDDLEWARE =====
@app.middleware("http")
async def log_and_metrics_middleware(request, call_next):
    """Track request metrics and log activity."""
    method = request.method
    raw_endpoint = request.url.path
    client_ip = request.client.host if request.client else "unknown"

    # Get the route template for metrics (generic endpoint without dynamic params)
    normalized_endpoint = raw_endpoint
    for route in request.app.routes:
        # Check if this route matches the current request
        if hasattr(route, "path_regex") and route.path_regex.match(raw_endpoint):
            if hasattr(route, "path") and "{" in route.path:
                # Use the route template as the normalized endpoint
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


# ===== METRICS ENDPOINT =====
@app.get("/metrics", include_in_schema=False)
async def metrics_endpoint():
    """Prometheus metrics endpoint."""
    # Combine metrics from both registries
    output = generate_latest(custom_registry)
    output += generate_latest(metrics_registry)
    return Response(content=output, media_type="text/plain")


# Register REST API for data retrieve
app.include_router(data.router, prefix="/api/v1/data", tags=["Index and Doc Retrieval"])
app.include_router(
    elastic.router, prefix="/api/v1/product-setup", tags=["Elasticsearch Setup"]
)
app.include_router(akv.router, prefix="/api/v1/akv", tags=["Azure Key Vault"])
app.include_router(sql.router, prefix="/api/v1/sql", tags=["SQL Runner"])

# Register error handlers
GlobalErrorHandler(logger).register_error_handlers(app)


@app.get("/health")
def health_check():
    """Health check endpoint."""
    return {"status": "Healthy"}

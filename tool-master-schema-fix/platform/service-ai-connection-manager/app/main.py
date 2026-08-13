"""FastAPI application for service-ai-connection-manager."""

import contextlib
import ctypes
import ctypes.util
import gc
import os
import platform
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
from library_ai_tracing import teardown_tracing
from prometheus_client import Counter, Histogram

from app.api.v1.endpoints import connections, metrics

# ---------------------------------------------------------------------------
# Native memory release
# ---------------------------------------------------------------------------
# gc.collect() frees Python objects; malloc_trim(0) returns freed glibc heap
# pages back to the OS so that RSS (what `kubectl top pod` measures) doesn't
# climb monotonically across requests.  Without this, glibc keeps the pages
# in its free-list even after Python has released all references.
#
# The test-connection endpoint is especially heavy: it allocates SQLAlchemy
# C-extension objects, runs DB queries, and performs AES crypto — all of
# which touch native heap.

_libc = None
if platform.system() == "Linux":
    _libc_name = ctypes.util.find_library("c")
    if _libc_name:
        with contextlib.suppress(OSError):
            _libc = ctypes.CDLL(_libc_name, use_errno=True)


def _release_native_memory() -> None:
    """Run a full GC cycle and return freed pages to the OS (Linux only)."""
    gc.collect()
    if _libc is not None:
        with contextlib.suppress(Exception):
            _libc.malloc_trim(0)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Service lifecycle for graceful shutdown and client cleanup."""
    app.state.is_shutting_down = False
    lifecycle = LifecycleManager(
        default_timeout_s=15, logger_name=os.getenv("SERVICE_NAME")
    )
    lifecycle.add_shutdown_step(
        "connections.manager.close", connections.connections_manager.close
    )
    lifecycle.add_shutdown_step("tracing.teardown", teardown_tracing)

    await lifecycle.startup()
    try:
        yield
    finally:
        app.state.is_shutting_down = True
        await lifecycle.shutdown()


app = FastAPI(title="service-ai-connection-manager", version="1.0.0", lifespan=lifespan)
app.state.is_shutting_down = False

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allow only specific origin
    allow_credentials=True,
    allow_methods=["*"],  # Allow all methods (GET, POST, etc.)
    allow_headers=["*"],  # Allow all headers
)

# Setup logging/tracing/error handlers with shared app configuration
logger = configure_app(app, service_name=os.getenv("SERVICE_NAME"))

# Register REST API for example
app.include_router(connections.router, prefix="/api/v1", tags=["Connections"])
app.include_router(metrics.router, tags=["Metrics"])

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
    # /api/v1/connections/{id}) instead of the raw URL so that dynamic path
    # segments don't cause cardinality explosion.  We break on the first
    # matching route regardless of whether it contains '{' — the previous
    # guard skipped static routes, letting the loop fall through to a
    # parameterised route that happened to match the same regex.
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

        # Return any freed Python objects' pages back to the OS so RSS
        # doesn't climb monotonically over time (OOM prevention).
        _release_native_memory()

    return response


@app.get("/health")
def health_check():
    """Health check endpoint to verify the API is running."""
    if getattr(app.state, "is_shutting_down", False):
        return JSONResponse(status_code=503, content={"status": "ShuttingDown"})
    return {"status": "Healthy"}

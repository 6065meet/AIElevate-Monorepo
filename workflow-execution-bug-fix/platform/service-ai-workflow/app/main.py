"""Main module for Workflow Service Application."""

import asyncio
import contextlib
import os
import tempfile
import threading
import time
from contextlib import contextmanager
from pathlib import Path

try:
    # Unix-only
    import fcntl  # pragma: no cover
except ImportError:  # pragma: no cover
    # Windows doesn't have fcntl
    fcntl = None  # pragma: no cover

try:
    # Windows-only
    import msvcrt  # pragma: no cover
except ImportError:
    # Unix doesn't have msvcrt
    msvcrt = None  # pragma: no cover

from fastapi import FastAPI, Request, status
from fastapi.concurrency import asynccontextmanager
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from library_ai_logging.error_handler import GlobalErrorHandler
from library_ai_logging.logging_config import (
    configure_fastapi_json_logging,
    setup_logging,
)
from library_ai_tracing import setup_tracing
from prometheus_client import CollectorRegistry, Counter, Histogram

from app.api.v1.endpoints import (
    activities,
    claims,
    metrics,
    plugins,
    workflows,
)
from app.managers.startup import StartupManager

# Configure FastAPI/Uvicorn JSON logging BEFORE setting up application logging
configure_fastapi_json_logging("service-ai-workflow")
# Setup logging
logger = setup_logging("service-ai-workflow")
# Log all settings at startup using structured log
logger.info(
    "Service configuration settings loaded",
)

# Use cross-platform temporary directory
TEMP_DIR = tempfile.gettempdir()
LOCK_PATH = os.path.join(TEMP_DIR, "bootstrap.lock")
MARKER_PATH = os.path.join(TEMP_DIR, "bootstrap.done")
FAILED_PATH = os.path.join(TEMP_DIR, "bootstrap.failed")  # cross-process failure marker

# Global bootstrap state
bootstrap_complete = threading.Event()
bootstrap_failed = threading.Event()
# Check if bootstrap was already done
if os.path.exists(MARKER_PATH):
    bootstrap_complete.set()


def bootstrap_has_failed() -> bool:
    """Cross-process check if bootstrap has failed."""
    return bootstrap_failed.is_set() or os.path.exists(FAILED_PATH)


@contextmanager
def file_lock(path: str):
    """Context manager for file locking."""
    if fcntl is not None:
        # Unix-style file locking
        fd = os.open(path, os.O_CREAT | os.O_RDWR)
        try:
            fcntl.flock(fd, fcntl.LOCK_EX)
            yield
        finally:
            fcntl.flock(fd, fcntl.LOCK_UN)
            os.close(fd)
    # We ignore the code coverage as this is a Windows-specific code that cannot be
    # tested on Unix
    elif msvcrt is not None:  # pragma: no cover
        # Windows-style file locking using msvcrt
        fd = os.open(path, os.O_CREAT | os.O_RDWR)  # pragma: no cover
        try:  # pragma: no cover
            # Try to lock the file, with retries
            max_attempts = 100  # pragma: no cover
            for attempt in range(max_attempts):  # pragma: no cover
                try:  # pragma: no cover
                    msvcrt.locking(fd, msvcrt.LK_NBLCK, 1)  # pragma: no cover
                    break  # pragma: no cover
                except OSError:  # pragma: no cover
                    if attempt == max_attempts - 1:  # pragma: no cover
                        raise  # pragma: no cover
                    time.sleep(0.01)  # pragma: no cover
            yield  # pragma: no cover
        finally:  # pragma: no cover
            with contextlib.suppress(OSError):  # pragma: no cover
                msvcrt.locking(fd, msvcrt.LK_UNLCK, 1)  # pragma: no cover
            os.close(fd)  # pragma: no cover
    else:
        # Fallback - no file locking available, just proceed
        yield


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Lifespan context manager for the FastAPI application."""

    # Run bootstrap in background task - FastAPI starts immediately
    async def bootstrap_task():
        with file_lock(LOCK_PATH):
            if not os.path.exists(MARKER_PATH):
                logger.info("Starting bootstrap process...")
                runner = StartupManager(
                    resources_root=Path(__file__).resolve().parent / "resources"
                )
                try:
                    await runner.run()
                    open(MARKER_PATH, "w").close()
                    # clear any stale failure marker on success
                    with contextlib.suppress(FileNotFoundError):
                        Path(FAILED_PATH).unlink()
                    logger.info("Bootstrap process completed")
                except Exception as e:
                    logger.exception(
                        f"Bootstrap failed; scheduling restart via liveness. Error: {e}"
                    )
                    # mark failure cross-process and flip flags so /health reflects it
                    bootstrap_failed.set()
                    open(FAILED_PATH, "w").close()
            else:
                logger.info("Bootstrap already done; skipping")
        # Signal that bootstrap is complete
        bootstrap_complete.set()

    # Start bootstrap in background - don't wait for it
    task = asyncio.create_task(bootstrap_task())
    yield
    # Ensure bootstrap completes before shutdown
    await task


app = FastAPI(title="Workflow Service", version="1.0.0", lifespan=lifespan)

# Setup tracing using library_ai_tracing
setup_tracing(app)

# Configure CORS
# (moved after bootstrap_middleware below to ensure CORS headers are applied on 5xx)


@app.middleware("http")
async def bootstrap_middleware(request: Request, call_next):
    """Middleware to block API calls during bootstrap, except health checks."""
    # Allow health/liveness probe endpoints during bootstrap
    if request.url.path in ["/health", "/metrics"]:
        return await call_next(request)
    # Allow CORS preflight during bootstrap
    if request.method == "OPTIONS":
        return await call_next(request)

    # If bootstrap is not complete, block other API calls
    if not bootstrap_complete.is_set():
        return JSONResponse(
            status_code=503,
            content={
                "detail": (
                    "Service is starting up. Bootstrap in progress. "
                    "Please try again later."
                ),
                "status": "bootstrapping",
            },
        )

    # If bootstrap failed, return 500 for non-health endpoints
    if bootstrap_has_failed():
        return JSONResponse(
            status_code=500,
            content={"detail": "Bootstrap failed", "status": "bootstrap_failed"},
        )

    # Bootstrap complete, allow all requests
    return await call_next(request)


# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allow only specific origin
    allow_credentials=True,
    allow_methods=["*"],  # Allow all methods (GET, POST, etc.)
    allow_headers=["*"],  # Allow all headers
)


# Register REST API for rag retrieve
# Register REST API routers
app.include_router(workflows.router, prefix="/api/v1", tags=["Workflows"])
app.include_router(activities.router, prefix="/api/v1", tags=["Activities"])
app.include_router(claims.router, prefix="/api/v1", tags=["Claims"])
app.include_router(metrics.router, tags=["Metrics"])
app.include_router(
    plugins.router, prefix="/api/v1", tags=["Plugins"], include_in_schema=False
)


# Register error handlers
GlobalErrorHandler(logger).register_error_handlers(app)

# Create a separate Prometheus registry to avoid duplicate registration
custom_registry = CollectorRegistry()
REGISTRY = custom_registry  # Override default registry

# Define Prometheus metrics using the custom registry
REQUEST_COUNT = Counter(
    "http_requests_total",
    "Total number of requests",
    ["method", "endpoint", "status_code"],
    registry=custom_registry,
)

REQUEST_LATENCY = Histogram(
    "http_request_duration_seconds",
    "Request processing time",
    ["method", "endpoint"],
    registry=custom_registry,
)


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
        if hasattr(route, 'path_regex') and route.path_regex.match(raw_endpoint):
            if hasattr(route, 'path') and '{' in route.path:
                # Use the route template as the normalized endpoint
                normalized_endpoint = route.path
                break
        elif hasattr(route, 'path') and route.path == raw_endpoint:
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
        REQUEST_LATENCY.labels(
            method=method, endpoint=normalized_endpoint
        ).observe(duration)
        REQUEST_COUNT.labels(
            method=method, endpoint=normalized_endpoint, status_code=status_code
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
    if bootstrap_has_failed():
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={"status": "Unhealthy", "reason": "bootstrap_failed"},
        )
    return {"status": "Healthy"}

"""Main module for Claim Service Application."""

import os
import time

# Must be set before prometheus_client is imported — the library reads this env
# var once at module load time into a module-level `_use_created` bool.  Any
# import of prometheus_client that happens first (including transitive ones)
# will bake in the wrong value and _created series will be emitted regardless.
os.environ.setdefault("PROMETHEUS_DISABLE_CREATED_SERIES", "true")

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from library_ai_logging.error_handler import GlobalErrorHandler
from library_ai_logging.logging_config import (
    configure_fastapi_json_logging,
    setup_logging,
)
from library_ai_tracing import setup_tracing
from prometheus_client import Counter, Histogram

from app.api.v1.endpoints import (
    claims,
    metrics,
)

# Configure FastAPI/Uvicorn JSON logging BEFORE setting up application logging
configure_fastapi_json_logging()
# Setup logging
logger = setup_logging()
# Log all settings at startup using structured log
logger.info(
    "Service configuration settings loaded",
)

app = FastAPI(title="Claim Service", version="1.0.0")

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

# Register REST API routers
app.include_router(claims.router, prefix="/api/v1", tags=["Claims"])
app.include_router(metrics.router, tags=["Metrics"])


# Register error handlers
GlobalErrorHandler(logger).register_error_handlers(app)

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
    return {"status": "Healthy"}

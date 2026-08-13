"""Main entry point for the TOOLS Service API."""

import time

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from library_ai_logging.error_handler import GlobalErrorHandler
from library_ai_logging.logging_config import (
    configure_fastapi_json_logging,
    setup_logging,
)
from library_ai_tracing import setup_tracing

from app.api.v1.endpoints import metrics, tools
from app.core.config import settings
from app.metrics_registry import REQUEST_COUNT, REQUEST_LATENCY

app = FastAPI(title="TOOLS Service", version="1.0.0")

# Setup tracing using library_ai_tracing
setup_tracing(app)

# Configure FastAPI/Uvicorn JSON logging BEFORE setting up application logging
configure_fastapi_json_logging()

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allow only specific origin
    allow_credentials=True,
    allow_methods=["*"],  # Allow all methods (GET, POST, etc.)
    allow_headers=["*"],  # Allow all headers
)

# Setup logging
logger = setup_logging()
# Log all settings at startup using structured log
logger.info("Service configuration settings loaded", metadata=settings.model_dump())

# Register API routers
app.include_router(
    tools.router,
    prefix="/api/v1",
    tags=["Tools"],
)

app.include_router(
    metrics.router,
    tags=["Metrics"],
)

# Register error handlers
GlobalErrorHandler(logger).register_error_handlers(app)


@app.middleware("http")
async def log_and_metrics_middleware(request, call_next):
    """Track request metrics and log activity."""
    method = request.method
    raw_endpoint = request.url.path

    # Exclude infra-polling paths from request counting/logging.
    if raw_endpoint in {"/health", "/metrics"}:
        return await call_next(request)

    client_ip = request.client.host if request.client else "unknown"

    # Get the route template for metrics (generic endpoint without dynamic params).
    # Always use the matched route's path template — even for static routes — so
    # that every request gets a bounded, low-cardinality label.  The previous
    # guard `"{" in route.path` caused two problems:
    #   1. Static routes (e.g. /api/v1/tools/export) were not normalised and the
    #      loop continued, potentially matching a later parameterised route instead.
    #   2. Any path that matched no route kept its raw URL verbatim (cardinality
    #      explosion if callers pass arbitrary UUIDs / paths).
    normalized_endpoint = raw_endpoint
    for route in request.app.routes:
        # path_regex is present on Starlette Route objects; it always ends with
        # '$', so match() is equivalent to a full-string match.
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
    """Health check endpoint to verify service availability."""
    return {"status": "Healthy"}

"""Main entry point for the LLM Service API."""

import time

from fastapi import FastAPI, Response
from fastapi.middleware.cors import CORSMiddleware
from library_ai_logging.error_handler import GlobalErrorHandler
from library_ai_logging.logging_config import (
    configure_fastapi_json_logging,
    setup_logging,
)
from library_ai_tracing import setup_tracing
from prometheus_client import CONTENT_TYPE_LATEST, generate_latest

from app.api.v1.endpoints import (
    chat,
    completions,
    gpt,
    tools,
)
from app.api.v1.endpoints.metrics import (
    METRICS_REGISTRY,
    REQUEST_COUNT,
    REQUEST_LATENCY,
)
from app.core.config import settings

app = FastAPI(title="LLM Service", version="1.0.0")

# Setup tracing using library_ai_tracing
setup_tracing(app)

# Configure FastAPI/Uvicorn JSON logging BEFORE setting up application logging
configure_fastapi_json_logging("service-ai-llm")

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allow only specific origin
    allow_credentials=True,
    allow_methods=["*"],  # Allow all methods (GET, POST, etc.)
    allow_headers=["*"],  # Allow all headers
)

# Setup logging
logger = setup_logging("service-ai-llm")
# Log all settings at startup using structured log
logger.info("Service configuration settings loaded", metadata=settings.model_dump())

# Register API routers
app.include_router(
    chat.router,
    prefix="/api/v1/chat",
    tags=["Chat"],
)

app.include_router(
    gpt.router,
    prefix="/api/v1/gpt",
    tags=["GPT Response"],
)

app.include_router(
    tools.router,
    prefix="/api/v1/tools",
    tags=["Tools Management"],
)

app.include_router(
    completions.router,
    prefix="/api/v1/chat/completions",
    tags=["Completions"],
)


# Register error handlers
GlobalErrorHandler("service-ai-llm").register_error_handlers(app)

# Use the metrics registry from the metrics module
custom_registry = METRICS_REGISTRY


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
    """Health check endpoint to verify service availability."""
    return {"status": "Healthy"}


@app.get("/metrics", tags=["Metrics"])
async def metrics():
    """Endpoint for Prometheus metrics."""
    return Response(generate_latest(custom_registry), media_type=CONTENT_TYPE_LATEST)

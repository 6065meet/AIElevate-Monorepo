"""Main module for initializing and running the Claims Analytics Service API."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from library_ai_logging.error_handler import GlobalErrorHandler
from library_ai_logging.logging_config import (
    configure_fastapi_json_logging,
    setup_logging,
)
from library_ai_tracing import setup_tracing
from prometheus_client import CollectorRegistry, Counter, Histogram

from app.api.v1.endpoints import (
    common_mistakes,
    denied_claims,
    metrics,
    notifications,
    statistics,
)
from app.core.config import settings

app = FastAPI(title="Claims Analytics Service", version="1.0.0")

# Setup tracing using library_ai_tracing
setup_tracing(app)

# Configure FastAPI/Uvicorn JSON logging BEFORE setting up application logging
configure_fastapi_json_logging("service-ai-claims-analytics")

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allow only specific origin
    allow_credentials=True,
    allow_methods=["*"],  # Allow all methods (GET, POST, etc.)
    allow_headers=["*"],  # Allow all headers
)

# Setup logging
logger = setup_logging("service-ai-claims-analytics")

# Log all settings at startup using structured log
logger.info("Service configuration settings loaded", metadata=settings.model_dump())


@app.middleware("http")
async def log_requests_middleware(request, call_next):
    """Middleware to log all incoming API requests."""
    method = request.method
    endpoint = request.url.path
    client_ip = request.client.host if request.client else "unknown"

    logger.info(f"Incoming request: {method} {endpoint} from {client_ip}")

    with REQUEST_LATENCY.labels(method=method, endpoint=endpoint).time():
        response = await call_next(request)

    status_code = response.status_code
    REQUEST_COUNT.labels(
        method=method, endpoint=endpoint, status_code=status_code
    ).inc()

    logger.info(f"Response sent: {method} {endpoint} {status_code}")

    return response


# Register API routes
app.include_router(
    notifications.router,
    prefix="/api/v1/notifications",
    tags=["Notifications"],
)
app.include_router(
    common_mistakes.router,
    prefix="/api/v1/common-mistakes",
    tags=["Common Mistakes"],
)
app.include_router(
    statistics.router,
    prefix="/api/v1/statistics",
    tags=["Processing Statistics"],
)

app.include_router(
    denied_claims.router,
    prefix="/api/v1/denied-claims",
    tags=["Denied Claims Stats"],
)

app.include_router(
    metrics.router,
    prefix="/api/v1/metrics",
    tags=["Metrics"],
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
async def add_metrics_middleware(request, call_next):
    """Middleware to track request metrics."""
    method = request.method
    endpoint = request.url.path

    with REQUEST_LATENCY.labels(method=method, endpoint=endpoint).time():
        response = await call_next(request)

    status_code = response.status_code
    REQUEST_COUNT.labels(
        method=method, endpoint=endpoint, status_code=status_code
    ).inc()

    return response


@app.get("/health")
def health_check():
    """Health check endpoint to verify the API is running."""
    return {"status": "Healthy"}

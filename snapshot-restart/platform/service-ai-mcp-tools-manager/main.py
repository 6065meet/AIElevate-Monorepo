"""Main module for Tools Service Application."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from library_ai_logging.error_handler import GlobalErrorHandler
from library_ai_logging.logging_config import setup_logging
from prometheus_client import CollectorRegistry, Counter, Histogram

from app.api.v1.endpoints import (
    audit_logs,
    dify_users,
    metrics,
    plugins,
    settings,
    tools,
)

# Setup logging
logger = setup_logging("tools-service")
# Log all settings at startup using structured log
logger.info(
    "Service configuration settings loaded",
)

app = FastAPI(title="Tools Service", version="1.0.0")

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
app.include_router(tools.router, prefix="/api/v1", tags=["Toolss"])
app.include_router(settings.router, prefix="/api/v1", tags=["Settings"])
app.include_router(audit_logs.router, prefix="/api/v1", tags=["Audit logs"])
app.include_router(metrics.router, tags=["Metrics"])

app.include_router(
    dify_users.router, prefix="/api/v1", tags=["Dify Users"], include_in_schema=False
)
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
    ["method", "endpoint", "status"],
    registry=custom_registry,
)

REQUEST_LATENCY = Histogram(
    "http_request_duration_seconds",
    "Request processing time",
    ["method", "endpoint"],
    buckets=[0.25, 0.5, 0.75, 1.0, 2.5, 5.0],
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
        method=method, endpoint=endpoint, status=status_code
    ).inc()

    return response


@app.get("/health")
def health_check():
    """Health check endpoint to verify the API is running."""
    return {"status": "Healthy"}

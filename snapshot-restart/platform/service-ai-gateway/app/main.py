"""Main module for initializing and running the Gateway Service API."""

import re
import time
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from library_ai_logging.error_handler import GlobalErrorHandler
from library_ai_logging.logging_config import (
    configure_fastapi_json_logging,
    setup_logging,
)
from library_ai_tracing import setup_tracing
from prometheus_client import CollectorRegistry, Counter, Histogram, generate_latest
from starlette.responses import Response

from app.core.config import settings
from app.models.models import HealthCheck
from app.utils.http_client import create_service_client
from app.utils.openapi_utils import ServiceInfo, setup_combined_docs
from app.utils.router_factory import create_service_router

# Define the services once
SERVICES = [
    ServiceInfo(
        url=settings.DATA_SERVICE_URL, name="data", display_name="Data Service"
    ),
    ServiceInfo(
        url=settings.LLM_SERVICE_URL,
        name="llm",
        display_name="LLM Service",
    ),
    ServiceInfo(
        url=settings.CONNECTION_MANAGER_SERVICE_URL,
        name="connection-manager",
        display_name="Connection Manager",
    ),
    ServiceInfo(
        url=settings.CLAIM_SERVICE_URL,
        name="claim",
        display_name="Claim Service",
    ),
    ServiceInfo(
        url=settings.WORKFLOW_SERVICE_URL,
        name="workflow",
        display_name="Workflow Service",
    ),
]

# Store service clients for cleanup
service_clients = []


@asynccontextmanager
async def lifespan(app: FastAPI):  # pragma: no cover
    """Set the lifespan of the Gateway Service."""
    # Create clients for all services
    for service in SERVICES:
        client = create_service_client(service.url)
        service_clients.append(client)

    yield

    # Close all service clients
    for client in service_clients:
        await client.aclose()


def create_app() -> FastAPI:
    """Initialize and configure the FastAPI application."""
    app = FastAPI(title="Gateway Service", version="1.0.0", lifespan=lifespan)

    # Setup CORS
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # Register routers for all services
    for service in SERVICES:
        app.include_router(
            create_service_router(
                service_url=service.url,
                service_name=service.name,
            ),
            tags=[f"{service.display_name}"],
        )

    # Setup combined API documentation
    setup_combined_docs(app, SERVICES)

    # Register error handlers

    return app


# Create the application
app = create_app()

# Setup tracing using library_ai_tracing
setup_tracing(app)

# Configure FastAPI/Uvicorn JSON logging BEFORE setting up application logging
configure_fastapi_json_logging()

# Setup logging
logger = setup_logging()
# Log all settings at startup using structured log
logger.info("Service configuration settings loaded", metadata=settings.model_dump())

GlobalErrorHandler(logger).register_error_handlers(app)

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

REQUEST_FAILURE_COUNT = Counter(
    "http_requests_failed_total",
    "Total number of failed HTTP requests (4xx, 5xx)",
    ["method", "endpoint", "status"],
    registry=custom_registry,
)

# ===== PATH NORMALIZATION =====
# Patterns to normalize dynamic path segments for metrics cardinality reduction
UUID_PATTERN = re.compile(
    r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}",
    re.IGNORECASE
)
NUMERIC_ID_PATTERN = re.compile(r"/\d+(?=/|$)")
HASH_PATTERN = re.compile(r"/[0-9a-f]{32,}(?=/|$)", re.IGNORECASE)


def normalize_path_for_metrics(path: str) -> str:
    """Normalize path by replacing dynamic segments with placeholders.
    
    This reduces cardinality in Prometheus metrics by converting paths like:
    - /data/api/data/123e4567-e89b-12d3-a456-426614174000 → /data/api/data/{id}
    - /claim/api/claim/12345 → /claim/api/claim/{id}
    - /workflow/api/workflow/abc123def456... → /workflow/api/workflow/{hash}
    
    Args:
        path: The raw request path
        
    Returns:
        Normalized path with placeholders for dynamic segments

    """
    # Replace UUIDs with {id}
    normalized = UUID_PATTERN.sub("{id}", path)
    # Replace numeric IDs with {id}
    normalized = NUMERIC_ID_PATTERN.sub("/{id}", normalized)
    # Replace long hashes with {hash}
    normalized = HASH_PATTERN.sub("/{hash}", normalized)
    return normalized


# ===== MIDDLEWARE =====
@app.middleware("http")
async def log_and_metrics_middleware(request: Request, call_next):
    """Track request metrics and log activity."""
    method = request.method
    raw_endpoint = request.url.path
    client_ip = request.client.host if request.client else "unknown"
    start_time = time.time()

    # Get normalized endpoint for metrics (reduces cardinality)
    normalized_endpoint = normalize_path_for_metrics(raw_endpoint)

    logger.debug(f"Incoming request: {method} {raw_endpoint} from {client_ip}")
    status_code = None  # Default to server error

    try:
        # Process request and get response
        response = await call_next(request)
        status_code = response.status_code
    except HTTPException as e:
        logger.error(
            f"Request failed: {method} {raw_endpoint} - HTTPException: {e.detail}")
        status_code = e.status_code
        raise
    except Exception as e:
        logger.error(
            f"Request failed: {method} {raw_endpoint} - Unexpected error: {str(e)}")
        status_code = 500
        raise
    finally:
        # Track request duration and count
        duration = time.time() - start_time
        REQUEST_LATENCY.labels(method=method, 
                               endpoint=normalized_endpoint).observe(duration)
        REQUEST_COUNT.labels(
            method=method, endpoint=normalized_endpoint, status=status_code
        ).inc()

        # Track failure counts (4xx, 5xx)
        if status_code >= 400:
            REQUEST_FAILURE_COUNT.labels(method=method, 
                                         endpoint=normalized_endpoint, 
                                         status=status_code).inc()

        # Log with appropriate level based on status code
        log_message = f"""Completed: {method} 
                        {raw_endpoint} {status_code} ({duration:.2f}s)"""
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
    return Response(content=generate_latest(custom_registry), media_type="text/plain")

@app.get(
    "/",
    response_description="Return HTTP Status Code 200 (OK) when healthy.",
)
def healthcheck() -> HealthCheck:
    """Perform a healthcheck on a Health Check Endpoint.

    Returns:
        HealthCheck: Returns a JSON response with the health status.

    """
    return HealthCheck(status="OK")

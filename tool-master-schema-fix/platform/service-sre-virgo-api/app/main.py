"""Main FastAPI application entry point."""

import asyncio
import contextlib
import time
import traceback
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from library_ai_logging.error_handler import GlobalErrorHandler
from library_ai_logging.logging_config import (
    configure_fastapi_json_logging,
    setup_logging,
)
from library_ai_tracing import setup_tracing
from prometheus_client import CollectorRegistry, Counter, Histogram, generate_latest
from starlette.responses import Response

from app.api.v1.endpoints import (
    auth,
    btg,
    customer,
    deploy2dev,
    dns,
    health,
    junction_tables,
    role,
    team,
    tenant,
    tenant_product,
    user,
)
from app.core.config import settings
from app.jobs.active_sync_job import active_sync_job
from app.jobs.deploy2dev_expiry_job import deploy2dev_expiry_job
from app.jobs.pending_expiry_job import pending_expiry_job

# Configure FastAPI/Uvicorn JSON logging BEFORE setting up application logging
configure_fastapi_json_logging(settings.service_name)

# Setup logging
logger = setup_logging(settings.service_name)

# Prometheus metrics
registry = CollectorRegistry()
http_requests_total = Counter(
    "http_requests_total",
    "Total HTTP requests",
    ["method", "endpoint", "status"],
    registry=registry,
)
http_request_duration_seconds = Histogram(
    "http_request_duration_seconds",
    "HTTP request duration in seconds",
    ["method", "endpoint"],
    registry=registry,
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Manage background jobs lifecycle."""
    logger.info(
        f"Starting {settings.service_name} in {settings.environment} environment"
    )
    logger.info("Starting background jobs")
    expiry_task = asyncio.create_task(pending_expiry_job(), name="pending-expiry")
    sync_task = asyncio.create_task(active_sync_job(), name="active-sync")
    deploy2dev_task = asyncio.create_task(
        deploy2dev_expiry_job(), name="deploy2dev-expiry"
    )
    yield
    logger.info("Stopping background jobs")
    expiry_task.cancel()
    sync_task.cancel()
    deploy2dev_task.cancel()
    with contextlib.suppress(Exception):
        await asyncio.gather(
            expiry_task, sync_task, deploy2dev_task, return_exceptions=True
        )
    logger.info("Background jobs stopped")


# Create FastAPI application
app = FastAPI(
    title="Virgo API Service",
    description="Business logic and authentication layer for Virgo application",
    version="0.1.0",
    lifespan=lifespan,
)

# Add CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Add global error handler
GlobalErrorHandler(app)


# Setup OpenTelemetry tracing (after app is created)
setup_tracing(
    app,
    service_name=settings.otel_service_name,
    otel_endpoint=settings.otel_exporter_otlp_endpoint,
)


# Middleware for metrics collection
@app.middleware("http")
async def metrics_middleware(request: Request, call_next):
    """Collect metrics for HTTP requests."""
    start_time = time.time()

    response = await call_next(request)

    duration = time.time() - start_time
    method = request.method
    endpoint = request.url.path
    status = response.status_code

    http_requests_total.labels(method=method, endpoint=endpoint, status=status).inc()
    http_request_duration_seconds.labels(method=method, endpoint=endpoint).observe(
        duration
    )

    return response


# Middleware for detailed error logging
@app.middleware("http")
async def error_logging_middleware(request: Request, call_next):
    """Log detailed information about failed requests."""
    try:
        response = await call_next(request)

        # Log errors with full details
        if response.status_code >= 400:
            logger.error(
                "Request failed",
                status_code=response.status_code,
                method=request.method,
                url=str(request.url),
                path=request.url.path,
                query_params=dict(request.query_params),
                client_host=request.client.host if request.client else None,
            )

        return response
    except Exception as e:
        # Log unhandled exceptions with full traceback
        logger.error(
            "Unhandled exception in request",
            exception_type=type(e).__name__,
            exception_message=str(e),
            method=request.method,
            url=str(request.url),
            path=request.url.path,
            query_params=dict(request.query_params),
            traceback=traceback.format_exc(),
            client_host=request.client.host if request.client else None,
            exc_info=True,
        )
        raise


# Include auth router (not under /api/v1 prefix for compatibility)
app.include_router(auth.router, prefix="/auth", tags=["Authentication"])

# Include API routers under /api/v1
app.include_router(health.router, prefix="/api/v1", tags=["Health"])
app.include_router(user.router, prefix="/api/v1")
app.include_router(team.router, prefix="/api/v1")
app.include_router(junction_tables.router, prefix="/api/v1")
app.include_router(role.router, prefix="/api/v1")
app.include_router(customer.router, prefix="/api/v1")
app.include_router(tenant.router, prefix="/api/v1")
app.include_router(btg.router, prefix="/api/v1")
app.include_router(tenant_product.router, prefix="/api/v1")
app.include_router(dns.router, prefix="/api/v1")
app.include_router(deploy2dev.router, prefix="/api/v1")


# Health check endpoint
@app.get("/health")
async def health_check():
    """Health check endpoint - always available."""
    return {
        "status": "healthy",
        "service": settings.service_name,
        "environment": settings.environment,
        "version": "0.1.0",
    }


# Metrics endpoint
@app.get("/metrics")
async def metrics():
    """Prometheus metrics endpoint."""
    return Response(content=generate_latest(registry), media_type="text/plain")


# Root endpoint
@app.get("/")
async def root():
    """Root endpoint with service information."""
    return {
        "service": "Virgo API Service",
        "version": "0.1.0",
        "description": "Business logic and authentication layer for Virgo application",
        "docs": "/docs",
        "health": "/health",
        "auth": {
            "openid_login": "/auth/login",
            "logout": "/auth/logout",
        },
    }

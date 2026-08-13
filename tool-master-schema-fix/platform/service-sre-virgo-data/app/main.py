"""Main FastAPI application entry point."""

import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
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

from app.api.v1.router import api_router
from app.core.bootstrap_state import (
    BOOTSTRAP_LOCK_PATH,
    get_bootstrap_status,
    is_bootstrap_ready,
    mark_bootstrap_ready,
    set_bootstrap_status_complete,
    set_bootstrap_status_error,
    set_bootstrap_status_in_progress,
    set_bootstrap_status_not_started_if_unset,
)
from app.core.config import settings
from app.core.lock_manager import lock_manager
from app.core.locks import AsyncFileLock
from app.managers.migration_manager import BootstrapManager
from app.managers.seed_data import SeedManager

# Configure FastAPI/Uvicorn JSON logging BEFORE setting up application logging
configure_fastapi_json_logging("service-sre-virgo-data")

# Setup logging
logger = setup_logging("service-sre-virgo-data")
logger.info("Service configuration settings loaded", metadata=settings.model_dump())

# Setup OpenTelemetry tracing
setup_tracing("service-sre-virgo-data")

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


async def run_bootstrap_if_needed():
    """Run bootstrap process if not already completed.

    Always verifies database connectivity before proceeding,
    regardless of bootstrap status.
    """
    bootstrap_mgr = BootstrapManager()

    # ALWAYS verify database connection first (has built-in retry logic)
    # This ensures DB is reachable whether bootstrap is needed or not
    await bootstrap_mgr.verify_database_connection()

    if is_bootstrap_ready():
        logger.info("Bootstrap already completed, skipping...")
        return

    async with AsyncFileLock(BOOTSTRAP_LOCK_PATH):
        # Double-check after acquiring lock
        if is_bootstrap_ready():
            return

        set_bootstrap_status_in_progress()
        logger.info("Running bootstrap process...")

        try:
            # Run migrations
            await bootstrap_mgr.run_migrations()

            # Mark as complete
            set_bootstrap_status_complete()
            mark_bootstrap_ready()
            logger.info("Bootstrap completed successfully")

        except Exception as e:
            error_msg = f"{type(e).__name__}: {e}"
            set_bootstrap_status_error(error_msg)
            logger.error(f"Bootstrap failed: {error_msg}", exc_info=True)
            raise


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Lifespan context manager for FastAPI application."""

    async def coordinator():
        """Coordinate bootstrap process."""
        set_bootstrap_status_not_started_if_unset()
        try:
            await run_bootstrap_if_needed()
        except Exception as e:
            logger.error(f"Bootstrap coordinator error: {e}", exc_info=True)
            # Continue running but keep bootstrap gate active
            return

        # Seed reference data on every startup (runs after migrations).
        # Import here so the session factory is fully configured.
        from app.core.database import AsyncSessionLocal  # noqa: PLC0415

        async with AsyncSessionLocal() as db:
            try:
                await SeedManager.run_seeds(db)
            except Exception as e:
                logger.error(
                    f"Seed data load error: {e}",
                    exc_info=True,
                    metadata={"error": str(e)},
                )

    # Run bootstrap in background
    task = asyncio.create_task(coordinator())

    yield

    # Wait for bootstrap task to complete on shutdown
    await task

    # Release any advisory locks held on behalf of background job callers
    await lock_manager.cleanup()


# Create FastAPI application
app = FastAPI(
    title="Virgo Data Service",
    description="PostgreSQL-backed data management service for Virgo application",
    version="0.1.0",
    lifespan=lifespan,
)

# Add CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Add global error handler
GlobalErrorHandler(app)


# Middleware for metrics collection
@app.middleware("http")
async def metrics_middleware(request: Request, call_next):
    """Collect metrics for HTTP requests."""
    import time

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


# Middleware for bootstrap gate
@app.middleware("http")
async def bootstrap_gate_middleware(request: Request, call_next):
    """Gate non-essential endpoints until bootstrap completes."""
    # Always allow health check and docs
    if request.url.path in ["/health", "/", "/docs", "/openapi.json", "/metrics"]:
        return await call_next(request)

    # Check bootstrap status
    if not is_bootstrap_ready():
        status = get_bootstrap_status()
        return JSONResponse(
            status_code=503,
            content={
                "detail": "Service is initializing, please try again shortly",
                "bootstrap_status": status.get("status"),
                "error": status.get("error"),
            },
        )

    return await call_next(request)


# Include API router
app.include_router(api_router, prefix="/api/v1")


# Health check endpoint
@app.get("/health")
async def health_check():
    """Health check endpoint - always available."""
    bootstrap_status = get_bootstrap_status()
    return {
        "status": "healthy" if is_bootstrap_ready() else "initializing",
        "service": "service-sre-virgo-data",
        "version": "0.1.0",
        "bootstrap": bootstrap_status,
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
        "service": "Virgo Data Service",
        "version": "0.1.0",
        "description": "PostgreSQL-backed data management for Virgo application",
        "docs": "/docs",
        "health": "/health",
    }

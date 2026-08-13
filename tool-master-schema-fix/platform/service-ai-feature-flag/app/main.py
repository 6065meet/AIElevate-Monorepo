"""FastAPI application for service-ai-feature-flag."""

import os
import time
from contextlib import asynccontextmanager

os.environ.setdefault("PROMETHEUS_DISABLE_CREATED_SERIES", "true")

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from library_ai_lifecycle_management import LifecycleManager, configure_app
from library_ai_tracing import teardown_tracing
from prometheus_client import Counter, Histogram

from app.api.v1.endpoints import feature_flags, metrics
from app.models.feature_flags import ServiceHealthResponse
from app.services.feature_flag_facade import feature_flag_facade


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Service lifecycle for graceful shutdown and client cleanup."""
    app.state.is_shutting_down = False
    lifecycle = LifecycleManager(
        default_timeout_s=15,
        logger_name=os.getenv("SERVICE_NAME"),
    )
    lifecycle.add_shutdown_step("feature-flags.close", feature_flag_facade.close)
    lifecycle.add_shutdown_step("tracing.teardown", teardown_tracing)

    await lifecycle.startup()
    try:
        yield
    finally:
        app.state.is_shutting_down = True
        await lifecycle.shutdown()


app = FastAPI(title="service-ai-feature-flag", version="1.0.0", lifespan=lifespan)
app.state.is_shutting_down = False

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

logger = configure_app(app, service_name=os.getenv("SERVICE_NAME"))

app.include_router(feature_flags.router, prefix="/api/v1", tags=["Feature Flags"])
app.include_router(metrics.router, tags=["Metrics"])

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

    if raw_endpoint in {"/health", "/metrics"}:
        return await call_next(request)

    start_time = time.time()
    status_code = 500

    normalized_endpoint = raw_endpoint
    for route in request.app.routes:
        if hasattr(route, "path_regex") and route.path_regex.match(raw_endpoint):
            if hasattr(route, "path"):
                normalized_endpoint = route.path
                break
        elif hasattr(route, "path") and route.path == raw_endpoint:
            normalized_endpoint = route.path
            break

    try:
        response = await call_next(request)
        status_code = response.status_code
    except Exception as exc:  # noqa: BLE001
        logger.error(f"Request failed: {method} {raw_endpoint} - {exc}")
        raise
    finally:
        duration = time.time() - start_time
        REQUEST_LATENCY.labels(method=method, endpoint=normalized_endpoint).observe(
            duration
        )
        REQUEST_COUNT.labels(
            method=method,
            endpoint=normalized_endpoint,
            status=status_code,
        ).inc()

    return response


@app.get("/health", response_model=ServiceHealthResponse)
def health_check() -> ServiceHealthResponse | JSONResponse:
    """Health check endpoint to verify the API is running."""
    if getattr(app.state, "is_shutting_down", False):
        return JSONResponse(
            status_code=503,
            content=ServiceHealthResponse(
                status="ShuttingDown",
                ld_initialized=feature_flag_facade.is_initialized,
            ).model_dump(),
        )

    return ServiceHealthResponse(
        status="Healthy",
        ld_initialized=feature_flag_facade.is_initialized,
    )

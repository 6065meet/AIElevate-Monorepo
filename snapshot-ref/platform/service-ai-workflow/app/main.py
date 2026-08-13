"""Main module for Workflow Service Application."""

import logging
import os
import time

import psutil
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from haystack import tracing
from library_ai_logging.error_handler import GlobalErrorHandler
from library_ai_logging.logging_config import (
    configure_fastapi_json_logging,
    setup_logging,
)
from library_ai_redis_client import RedisManager
from library_ai_tracing import setup_tracing
from prometheus_client import CollectorRegistry, Counter, Histogram

import app.pipelines  # noqa: F401
from app.api.v1.endpoints import (
    agents,
    executions,
    metrics,
    pipelines,
)
from app.core.config import settings
from app.execution import InterruptController
from app.observability import HaystackExecutionTracer

# Configure FastAPI/Uvicorn JSON logging BEFORE setting up application logging
configure_fastapi_json_logging()
logger = setup_logging()

# IMPORTANT: Testing, do not push "true" default to PROD
ENABLE_MEM_PROFILING = os.getenv("ENABLE_MEM_PROFILING", "true").lower() == "true"

if ENABLE_MEM_PROFILING:
    import tracemalloc

    tracemalloc.start(25)

_process = psutil.Process(os.getpid())


def _log_rss(logger, stage: str) -> None:
    if not ENABLE_MEM_PROFILING:
        return

    rss_mb = _process.memory_info().rss / (1024 * 1024)
    logger.info(
        "Memory usage snapshot",
        metadata={
            "stage": stage,
            "rss_mb": round(rss_mb, 2),
        },
    )


def _log_top_allocations(logger, stage: str, limit: int = 10) -> None:
    if not ENABLE_MEM_PROFILING or not tracemalloc.is_tracing():
        return

    snapshot = tracemalloc.take_snapshot()
    top_stats = snapshot.statistics("lineno")

    logger.info(
        "Top memory allocations",
        metadata={
            "stage": stage,
            "allocations": [
                {
                    "location": str(stat.traceback),
                    "size_mb": round(stat.size / (1024 * 1024), 2),
                    "count": stat.count,
                }
                for stat in top_stats[:limit]
            ],
        },
    )


# Normalize Haystack loggers to flow into our logging pipeline
for name in (
    "haystack",
    "haystack.components",
    "haystack.nodes",
):
    haystack_logger = logging.getLogger(name)
    haystack_logger.setLevel(logging.INFO)
    haystack_logger.propagate = True


_log_rss(logger, "startup-after-logging")
# Log all settings at startup using structured log
logger.info(
    "Service configuration settings loaded",
)

app = FastAPI(title="Agent Service", version="1.0.0")

# Setup tracing using library_ai_tracing
setup_tracing(app)

# Initialize Redis client and interrupt controller for pipeline interruption
# Redis client is shared across the application via dependency injection
redis_client = None
interrupt_controller = None
try:
    from app.core.dependencies import set_data_client, set_redis_client
    from app.services.feature_flag_service import feature_flag_service

    flag_detail = feature_flag_service.get_variation_detail(
        "release-ai-11224-allow-pipeline-interruption",
        default=False,
        service_name="service-ai-workflow",
        environment=settings.AILEVATE_CUSTOMER_ENVIRONMENT,
        feature_area="enable-interruption",
    )

    # Always initialize Redis client for dependency injection
    redis_client = RedisManager()
    set_redis_client(redis_client)
    logger.info("Redis client initialized")

    # Only initialize InterruptController if flag is enabled
    if flag_detail["value"]:
        interrupt_controller = InterruptController(redis_client=redis_client)
        logger.info(
            "InterruptController initialized (feature flag enabled)",
            extra={"flag_reason": flag_detail.get("reason")},
        )
    else:
        logger.info(
            "InterruptController initialization skipped (feature flag disabled)",
            extra={"flag_reason": flag_detail.get("reason")},
        )
except Exception as e:
    # Log warning but continue - feature will be disabled
    logger.warning(
        f"Failed to initialize Redis/InterruptController (interrupts disabled): {e}"
    )
    from app.core.dependencies import set_redis_client

    redis_client = None
    interrupt_controller = None
    set_redis_client(None)

# Initialize data client for snapshots
try:
    from library_ai_data_client.data_service_client import DataServiceClient

    data_client = DataServiceClient()
    set_data_client(data_client)
    logger.info("DataServiceClient initialized for snapshots")
except Exception as e:
    logger.warning(f"Failed to initialize DataServiceClient (snapshots disabled): {e}")
    data_client = None
    set_data_client(None)

_haystack_tracer = HaystackExecutionTracer(
    interrupt_controller=interrupt_controller, data_client=data_client
)
tracing.enable_tracing(_haystack_tracer)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allow only specific origin
    allow_credentials=True,
    allow_methods=["*"],  # Allow all methods (GET, POST, etc.)
    allow_headers=["*"],  # Allow all headers
)

# Register REST API routers
app.include_router(agents.router, prefix="/api/v1", tags=["Agents"])
app.include_router(pipelines.router, prefix="/api/v1", tags=["Workflows"])
app.include_router(executions.router, prefix="/api/v1", tags=["Executions"])
app.include_router(metrics.router, tags=["Metrics"])

_log_rss(logger, "startup-after-router-registration")
_log_top_allocations(logger, "startup-after-router-registration")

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

_log_rss(logger, "startup-after-prometheus")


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
    """Health check endpoint to verify the API is running."""
    return {"status": "Healthy"}

"""Main module for Workflow Service Application."""

import logging
import os
import time

import psutil
from fastapi import FastAPI
from fastapi.concurrency import asynccontextmanager
from fastapi.middleware.cors import CORSMiddleware
from haystack import tracing
from library_ai_logging.error_handler import GlobalErrorHandler
from library_ai_logging.logging_config import (
    configure_fastapi_json_logging,
    setup_logging,
)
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
from app.runtime.redis_runtime import (
    close_redis_runtime,
    get_redis_manager,
    init_redis_runtime,
)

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
    "haystack.core.pipeline.async_pipeline",
):
    haystack_logger = logging.getLogger(name)
    haystack_logger.setLevel(logging.INFO)
    haystack_logger.propagate = True


class _ExecutionContextLogFilter(logging.Filter):
    """Inject execution_id from tracer context into log records when available."""

    def filter(self, record: logging.LogRecord) -> bool:
        if not getattr(record, "execution_id", None):
            context = HaystackExecutionTracer.get_context()
            if context and context.execution_id:
                record.execution_id = context.execution_id
        return True


_execution_context_log_filter = _ExecutionContextLogFilter()
for name in (
    "haystack",
    "haystack.components",
    "haystack.nodes",
    "haystack.core.pipeline.async_pipeline",
):
    target_logger = logging.getLogger(name)
    if not any(
        isinstance(existing, _ExecutionContextLogFilter)
        for existing in target_logger.filters
    ):
        target_logger.addFilter(_execution_context_log_filter)


_log_rss(logger, "startup-after-logging")
# Log all settings at startup using structured log
logger.info(
    "Service configuration settings loaded",
)


def _build_haystack_tracer(redis_client) -> HaystackExecutionTracer:
    """Build tracer and optional interrupt controller from runtime Redis."""
    interrupt_controller = None
    try:
        from app.services.feature_flag_service import feature_flag_service

        flag_detail = feature_flag_service.get_variation_detail(
            "release-ai-11224-allow-pipeline-interruption",
            default=False,
            service_name="service-ai-workflow",
            environment=settings.AILEVATE_CUSTOMER_ENVIRONMENT,
            feature_area="enable-interruption",
        )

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
        logger.warning(
            f"Failed to initialize InterruptController (interrupts disabled): {e}"
        )

    return HaystackExecutionTracer(
        interrupt_controller=interrupt_controller,
        redis_client=redis_client,
    )


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Initialize and close shared runtime resources."""
    redis_client = None
    try:
        await init_redis_runtime()
        redis_client = get_redis_manager()
        logger.info("Redis runtime initialized")
    except Exception as e:
        logger.warning(
            "Failed to initialize Redis runtime (interrupts and batching disabled): %s",
            e,
        )

    tracing.enable_tracing(_build_haystack_tracer(redis_client))

    try:
        yield
    finally:
        await close_redis_runtime()


app = FastAPI(title="Agent Service", version="1.0.0", lifespan=lifespan)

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

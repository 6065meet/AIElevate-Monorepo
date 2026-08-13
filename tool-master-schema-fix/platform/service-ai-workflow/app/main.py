"""Main module for Workflow Service Application."""

import logging
import os
import time

from fastapi import Depends, FastAPI, Request
from fastapi.concurrency import asynccontextmanager
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from haystack import tracing
from library_ai_lifecycle_management import configure_app
from library_ai_logging.logging_config import setup_logging
from library_ai_tracing import teardown_tracing

# Suppress _created timestamp series before prometheus_client initialises.
os.environ.setdefault("PROMETHEUS_DISABLE_CREATED_SERIES", "true")

from prometheus_client import Counter

import app.pipelines  # noqa: F401
from app.api.v1.endpoints import (
    agents,
    executions,
    metrics,
    pipelines,
)
from app.components.gateways.claim_processing import reset_stale_in_progress_claims
from app.core.config import settings
from app.core.dependencies import require_data_service_ready
from app.execution import InterruptController
from app.observability import HaystackExecutionTracer
from app.runtime.athena_client_runtime import (
    close_athena_client_runtime,
    init_athena_client_runtime,
)
from app.runtime.background_tasks import shutdown_background_tasks
from app.runtime.data_client_runtime import (
    close_data_client,
    close_relational_data_client,
    init_data_client,
    init_relational_data_client,
)
from app.runtime.redis_runtime import (
    close_redis_runtime,
    get_redis_manager,
    init_redis_runtime,
)

logger = setup_logging()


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


# Log all settings at startup using structured log
logger.info(
    "Service configuration settings loaded",
)


async def _build_haystack_tracer(redis_client) -> HaystackExecutionTracer:
    """Build tracer and optional interrupt controller from runtime Redis."""
    interrupt_controller = None
    try:
        from app.services.feature_flag_service import feature_flag_service

        flag_detail = await feature_flag_service.get_variation_detail(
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
    app.state.is_shutting_down = False
    await init_data_client()
    await init_relational_data_client()
    await init_athena_client_runtime()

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

    tracing.enable_tracing(await _build_haystack_tracer(redis_client))

    await reset_stale_in_progress_claims()

    try:
        yield
    finally:
        app.state.is_shutting_down = True

        await shutdown_background_tasks(redis_manager=redis_client)
        await close_athena_client_runtime()
        await close_redis_runtime()
        await close_relational_data_client()
        await close_data_client()
        teardown_tracing()


app = FastAPI(title="Agent Service", version="1.0.0", lifespan=lifespan)
app.state.is_shutting_down = False

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allow only specific origin
    allow_credentials=True,
    allow_methods=["*"],  # Allow all methods (GET, POST, etc.)
    allow_headers=["*"],  # Allow all headers
)

# Register REST API routers.
# ``require_data_service_ready`` is applied to every business endpoint so that
# requests are rejected with HTTP 503 while the data service is bootstrapping
# or unreachable
_api_deps = [Depends(require_data_service_ready)]
app.include_router(
    agents.router, prefix="/api/v1", tags=["Agents"], dependencies=_api_deps
)
app.include_router(
    pipelines.router, prefix="/api/v1", tags=["Workflows"], dependencies=_api_deps
)
app.include_router(
    executions.router, prefix="/api/v1", tags=["Executions"], dependencies=_api_deps
)
app.include_router(metrics.router, tags=["Metrics"])

logger = configure_app(app, service_name=settings.SERVICE_NAME)

# Prometheus metrics — registered on the default REGISTRY so that
# generate_latest() in the /metrics endpoint picks them up.
REQUEST_COUNT = Counter(
    "http_requests_total",
    "Total number of requests",
    ["method", "endpoint", "status"],
)


@app.middleware("http")
async def log_and_metrics_middleware(request, call_next):
    """Track request metrics and log activity."""
    method = request.method
    raw_endpoint = request.url.path

    # Exclude infra-polling paths from request counting/logging.
    if raw_endpoint in {"/health", "/metrics"}:
        return await call_next(request)

    client_ip = request.client.host if request.client else "unknown"

    # Get the route template for metrics (generic endpoint without dynamic params)
    normalized_endpoint = raw_endpoint
    for route in request.app.routes:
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
def health_check(request: Request):
    """Health check endpoint to verify the API is running."""
    if getattr(request.app.state, "is_shutting_down", False):
        return JSONResponse(status_code=503, content={"status": "ShuttingDown"})
    return {"status": "Healthy"}

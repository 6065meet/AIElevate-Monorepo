"""Main entry point for the Data Service API."""

import asyncio
import os

from fastapi import FastAPI, Request
from fastapi.concurrency import asynccontextmanager
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from library_ai_lifecycle_management import configure_app
from library_ai_logging.logging_config import (
    setup_logging,
)
from library_ai_tracing import teardown_tracing

# Suppress _created timestamp series before prometheus_client initialises.
os.environ.setdefault("PROMETHEUS_DISABLE_CREATED_SERIES", "true")

from app.api.v1.endpoints import akv, data, elastic, filesystem, sql
from app.core import metrics as metrics_mod
from app.core.allowlist import is_allowlisted
from app.core.bootstrap_state import (
    cleanup_nonexpiring_bootstrap_run_lock,
    cleanup_old_startup_keys,
    get_bootstrap_error,
    get_bootstrap_status,
    get_elastic_error,
    get_elastic_status,
    is_bootstrap_ready,
    is_elastic_ready,
    reset_stale_bootstrap_in_progress,
    set_elastic_status_not_started_if_unset,
    set_status_not_started_if_unset,
)
from app.core.config import settings
from app.core.container import configure_runtime_container
from app.core.metrics import (
    REQUEST_COUNT,
    prometheus_metrics_response,
    request_metrics_middleware,
)
from app.core.middleware import setup_readiness_gate
from app.managers.elastic_connection_manager import ecm
from app.managers.setup_coordinator import setup_coordinator
from app.runtime.bootstrap import bootstrap
from app.runtime.redis_runtime import close_redis_runtime, init_redis_runtime
from scripts.background_task_runner import (
    start_background_task_runner,
    stop_background_task_runner,
)

# Setup logging
logger = setup_logging()
logger.info("Service configuration settings loaded", metadata=settings.model_dump())


def _is_allowlisted(path: str) -> bool:
    """Backward-compatible alias for the shared allowlist helper."""
    return is_allowlisted(path)


async def _resolve_and_apply_connection() -> bool:
    """Resolve and apply an ES connection.

    Get ES config to use and try to apply it.
    Returns True if a working connection is applied (ecm.is_ready()), else False.
    """
    try:
        loaded = await ecm.load_record_from_akv_cached()
    except Exception as e:
        logger.error(
            f"Failed loading ES config from AKV: {e}",
            metadata={"startup_phase": "resolve_es_config"},
        )
        loaded = None

    if loaded is None:
        logger.info(
            "No ES config found in AKV (non-deployed mode).",
            metadata={"startup_phase": "resolve_es_config"},
        )
        return False

    record, _version = loaded
    try:
        await ecm.apply_connection(record.config)
        logger.info(
            "Applied ES connection from AKV (non-deployed mode).",
            metadata={"startup_phase": "resolve_es_config"},
        )
        return True
    except Exception as e:
        logger.error(
            f"AKV ES config present but failed to connect: {e}",
            metadata={"startup_phase": "resolve_es_config"},
        )
        return False


async def _bootstrap_once_if_needed():
    """Bootstrap the service if needed.

    Delegates decisioning to SetupCoordinator so startup and API paths
    share one source of orchestration truth.
    """
    started = await setup_coordinator.ensure_bootstrap_started_if_needed(
        setup_coordinator.build_startup_manager
    )
    if started:
        logger.info(
            "Startup bootstrap decision: started on this pod.",
            metadata={
                "startup_phase": "bootstrap_decision",
                "decision": "started",
            },
        )
    else:
        logger.info(
            "Startup bootstrap decision: skipped/no-op on this pod; "
            "see coordinator reason logs.",
            metadata={
                "startup_phase": "bootstrap_decision",
                "decision": "skipped_or_noop",
            },
        )


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Lifespan context manager for the FastAPI application."""
    app.state.container = configure_runtime_container()
    app.state.is_shutting_down = False
    await init_redis_runtime()
    redis_runtime_initialized = True

    async def coordinator():
        await cleanup_nonexpiring_bootstrap_run_lock()
        await cleanup_old_startup_keys()
        await reset_stale_bootstrap_in_progress()
        await set_elastic_status_not_started_if_unset()
        await set_status_not_started_if_unset()

        have_conn = await _resolve_and_apply_connection()
        if have_conn:
            try:
                await setup_coordinator.run_reindex_checks()
            except Exception as e:
                logger.error(
                    "Reindex checks failed at startup: %s",
                    e,
                    exc_info=True,
                    metadata={"startup_phase": "reindex_checks"},
                )

            try:
                await setup_coordinator.drop_obsolete_indices()
            except Exception as e:
                logger.error(
                    "Obsolete index cleanup failed at startup: %s",
                    e,
                    exc_info=True,
                    metadata={"startup_phase": "obsolete_index_cleanup"},
                )

            try:
                await _bootstrap_once_if_needed()
            except Exception as e:
                logger.error(
                    "Failed to trigger bootstrap at startup: %s",
                    e,
                    exc_info=True,
                    metadata={
                        "startup_phase": "bootstrap_trigger",
                    },
                )

            try:
                await bootstrap.wait_complete()
            except Exception as e:
                logger.error(
                    "Bootstrap run failed at startup: %s",
                    e,
                    exc_info=True,
                    metadata={"startup_phase": "bootstrap_wait"},
                )

            if await is_bootstrap_ready():
                try:
                    start_background_task_runner()
                except Exception as e:  # pragma: no cover - defensive
                    logger.error(
                        "Failed to start background task runner: %s", e, exc_info=True
                    )
        else:
            logger.info(
                "No working ES connection at startup; service will remain gated "
                "until a config is applied and bootstrap completes.",
                metadata={"startup_phase": "resolve_es_config"},
            )

    task = asyncio.create_task(coordinator())
    # Give the coordinator at least one event-loop turn so startup lifecycle
    # work is not skipped when lifespan exits immediately in tests.
    await asyncio.sleep(0)

    try:
        yield
    finally:
        app.state.is_shutting_down = True
        try:
            await stop_background_task_runner()
        except Exception as e:  # pragma: no cover - defensive
            logger.error("Failed to stop background task runner: %s", e, exc_info=True)

        try:
            if not task.done():
                task.cancel()
            await asyncio.wait_for(task, timeout=10)
        except asyncio.TimeoutError:  # pragma: no cover - defensive
            logger.error("Timed out waiting for coordinator task cancellation")
        except asyncio.CancelledError:
            pass
        except Exception as e:  # pragma: no cover - defensive
            logger.error("Coordinator shutdown failed: %s", e, exc_info=True)

        try:
            await ecm.close()
        except Exception as e:  # pragma: no cover - defensive
            logger.error(
                "Failed to close elastic connection manager: %s", e, exc_info=True
            )

        try:
            if redis_runtime_initialized:
                await close_redis_runtime()
        except Exception as e:  # pragma: no cover - defensive
            logger.error("Failed to close Redis runtime: %s", e, exc_info=True)

        try:
            teardown_tracing()
        except Exception as e:  # pragma: no cover - defensive
            logger.error("Failed to teardown tracing: %s", e, exc_info=True)


app = FastAPI(
    title="Data Service",
    version="1.0.0",
    lifespan=lifespan,
    # Keep routing unchanged while allowing Swagger to target prefixed paths
    # (for example, /data when port-forwarding through an upstream proxy).
    servers=[
        {"url": "/", "description": "Direct service"},
        {"url": "/data", "description": "Prefixed proxy/port-forward"},
    ],
)
app.state.is_shutting_down = False

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allow only specific origin
    allow_credentials=True,
    allow_methods=["*"],  # Allow all methods (GET, POST, etc.)
    allow_headers=["*"],  # Allow all headers
)


@app.middleware("http")
async def bootstrap_middleware(request: Request, call_next):
    """Gates requests until ES connection is applied and bootstrap is complete."""
    return await setup_readiness_gate(
        request,
        call_next,
        is_elastic_ready=is_elastic_ready,
        get_elastic_status=get_elastic_status,
        get_elastic_error=get_elastic_error,
        is_worker_elastic_ready=lambda: ecm.is_ready(),
        resolve_and_apply_connection=_resolve_and_apply_connection,
        is_bootstrap_ready=is_bootstrap_ready,
        get_bootstrap_status=get_bootstrap_status,
        get_bootstrap_error=get_bootstrap_error,
        logger=logger,
    )


# ===== MIDDLEWARE =====
@app.middleware("http")
async def log_and_metrics_middleware(request, call_next):
    """Track request metrics and log activity."""
    metrics_mod.REQUEST_COUNT = REQUEST_COUNT
    return await request_metrics_middleware(request, call_next, logger=logger)


# ===== METRICS ENDPOINT =====
@app.get("/metrics", include_in_schema=False)
async def metrics_endpoint():
    """Prometheus metrics endpoint."""
    return prometheus_metrics_response()


# Register REST API for data retrieve
app.include_router(data.router, prefix="/api/v1/data", tags=["Index and Doc Retrieval"])
app.include_router(
    elastic.router, prefix="/api/v1/product-setup", tags=["Elasticsearch Setup"]
)
app.include_router(akv.router, prefix="/api/v1/akv", tags=["Azure Key Vault"])
app.include_router(sql.router, prefix="/api/v1/sql", tags=["SQL Runner"])
app.include_router(
    filesystem.router, prefix="/api/v1/filesystem", tags=["Filesystem Access"]
)

logger = configure_app(app, service_name=settings.SERVICE_NAME)


@app.get("/health")
def health_check(request: Request):
    """Health check endpoint."""
    if getattr(request.app.state, "is_shutting_down", False):
        return JSONResponse(status_code=503, content={"status": "ShuttingDown"})
    return {"status": "Healthy"}

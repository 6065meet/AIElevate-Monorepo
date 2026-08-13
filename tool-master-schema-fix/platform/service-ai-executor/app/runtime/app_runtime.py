"""Shared denied-claims runtime objects for executor queue-service mode."""

from __future__ import annotations

from uuid import uuid4

from library_ai_logging.logging_config import setup_logging

from app.core.container import (
    close_runtime_container,
    configure_runtime_container,
    get_container,
)
from app.executor.denied_claims.control_service import DeniedClaimsControlService
from app.executor.denied_claims.runtime import ReadyQueueDispatcherRuntime
from app.executor.denied_claims.scheduler_runtime import (
    DeniedClaimsSchedulerRuntime,
)
from app.executor.denied_claims.service import DeniedClaimsExecutorService
from app.queue.background_tasks import BackgroundTaskRegistry
from app.runtime.denied_claims_runtime import get_denied_claims_runtime_coordinator
from app.runtime.redis_runtime import (
    build_key_builder,
    close_redis_runtime,
    get_redis_manager,
    init_redis_runtime,
)

logger = setup_logging(__name__)

_executor_service: DeniedClaimsExecutorService | None = None
_dispatcher_runtime: ReadyQueueDispatcherRuntime | None = None
_scheduler_runtime: DeniedClaimsSchedulerRuntime | None = None
_control_service: DeniedClaimsControlService | None = None
_manual_sweep_registry: BackgroundTaskRegistry | None = None


async def init_app_runtime() -> None:
    """Initialize service runtime objects."""
    global _executor_service, _dispatcher_runtime, _scheduler_runtime, _control_service
    global _manual_sweep_registry

    if _executor_service is not None:
        return

    await init_redis_runtime()
    container = configure_runtime_container(redis_manager=get_redis_manager())

    control_service = DeniedClaimsControlService(
        container.redis_manager,
        key_builder=build_key_builder(),
    )
    executor_service = DeniedClaimsExecutorService(
        container.redis_manager,
        key_builder=build_key_builder(),
        workflow_mgr=container.workflow_manager,
        runtime_coordinator=container.runtime_coordinator
        or get_denied_claims_runtime_coordinator(),
        control_service=control_service,
    )
    dispatcher_runtime = ReadyQueueDispatcherRuntime(
        executor_service,
        controls=control_service,
    )
    scheduler_runtime = DeniedClaimsSchedulerRuntime(
        executor_service,
        controls=control_service,
    )

    _control_service = control_service
    _executor_service = executor_service
    _dispatcher_runtime = dispatcher_runtime
    _scheduler_runtime = scheduler_runtime
    _manual_sweep_registry = BackgroundTaskRegistry()
    _manual_sweep_registry.start()

    await dispatcher_runtime.start()
    await scheduler_runtime.start()
    logger.info("Executor app runtime initialized")


async def close_app_runtime() -> None:
    """Shutdown service runtime objects."""
    global _executor_service, _dispatcher_runtime, _scheduler_runtime, _control_service
    global _manual_sweep_registry

    if _scheduler_runtime is not None:
        await _scheduler_runtime.stop()
    if _dispatcher_runtime is not None:
        await _dispatcher_runtime.stop()
    if _manual_sweep_registry is not None:
        _manual_sweep_registry.stop_accepting()
        await _manual_sweep_registry.drain(timeout_s=10.0)

    _executor_service = None
    _dispatcher_runtime = None
    _scheduler_runtime = None
    _control_service = None
    _manual_sweep_registry = None
    await close_runtime_container()
    await close_redis_runtime()
    logger.info("Executor app runtime closed")


def get_denied_claims_service() -> DeniedClaimsExecutorService:
    """Return the initialized denied-claims executor service."""
    if _executor_service is None:
        raise RuntimeError("Executor app runtime not initialized")
    return _executor_service


def get_denied_claims_dispatcher_runtime() -> ReadyQueueDispatcherRuntime:
    """Return the initialized denied-claims dispatcher runtime."""
    if _dispatcher_runtime is None:
        raise RuntimeError("Executor worker runtime not initialized")
    return _dispatcher_runtime


def get_denied_claims_scheduler_runtime() -> DeniedClaimsSchedulerRuntime:
    """Return the initialized denied-claims scheduler runtime."""
    if _scheduler_runtime is None:
        raise RuntimeError("Executor scheduler runtime not initialized")
    return _scheduler_runtime


def is_denied_claims_dispatcher_running() -> bool:
    """Return whether the denied-claims dispatcher runtime is active."""
    return _dispatcher_runtime is not None and _dispatcher_runtime.is_running


def is_denied_claims_scheduler_running() -> bool:
    """Return whether the denied-claims scheduler runtime is active."""
    return _scheduler_runtime is not None and _scheduler_runtime.is_running


async def trigger_manual_sweep() -> None:
    """Run one manual scheduler-style sweep in the background."""
    executor_service = get_denied_claims_service()
    await executor_service.run_enqueue_sweep(trigger_source="manual")


def start_manual_sweep() -> str:
    """Start one tracked manual sweep task."""
    if _manual_sweep_registry is None:
        raise RuntimeError("Manual sweep registry not initialized")
    task_id = f"manual-sweep:{uuid4().hex}"
    _manual_sweep_registry.create(task_id, _run_manual_sweep(task_id))
    return task_id


async def _run_manual_sweep(task_id: str) -> None:
    """Run one manual sweep and log any failure without leaking task exceptions."""
    try:
        await trigger_manual_sweep()
    except Exception:  # noqa: BLE001
        logger.exception("Manual denied-claims sweep task failed: %s", task_id)


def get_runtime_container():
    """Return the configured executor runtime container."""
    return get_container()

"""Runtime dependency container for service-ai-executor."""

from __future__ import annotations

from dataclasses import dataclass

from library_ai_api_client.api_client import APIClient
from library_ai_connections_client.connections_service_client import (
    ConnectionsServiceClient,
)
from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_redis_client import ExecutionRuntimeCoordinator, RedisManager
from library_ai_relational_data_client import RelationalDataServiceClient

from app.core.config import settings
from app.managers.execution_manager import ExecutionManager
from app.managers.workflow_manager import WorkflowManager
from app.runtime.redis_runtime import build_key_builder

_container: ExecutorContainer | None = None


@dataclass(slots=True)
class ExecutorContainer:
    """Configured runtime dependencies for executor service code paths."""

    data_client: DataServiceClient
    relational_data_client: RelationalDataServiceClient
    connections_client: ConnectionsServiceClient
    workflow_api_client: APIClient
    redis_manager: RedisManager | None
    runtime_coordinator: ExecutionRuntimeCoordinator | None
    workflow_manager: WorkflowManager
    execution_manager: ExecutionManager

    async def close(self) -> None:
        """Close owned clients and managers in dependency-safe order."""
        await self.workflow_manager.cleanup()


def _build_runtime_coordinator(
    redis_manager: RedisManager | None,
) -> ExecutionRuntimeCoordinator | None:
    """Build the denied-claims runtime coordinator when Redis is available."""
    if redis_manager is None:
        return None
    return ExecutionRuntimeCoordinator(
        redis_manager,
        pipeline=settings.DENIED_CLAIMS_PIPELINE_SLUG,
        subject_type="org",
        key_builder=build_key_builder(
            prefix=settings.EXECUTION_RUNTIME_REDIS_KEY_PREFIX
        ),
        ttl_s=settings.DENIED_CLAIMS_RUNTIME_TTL_SECONDS,
        fail_open=False,
    )


def build_container(
    *,
    redis_manager: RedisManager | None = None,
) -> ExecutorContainer:
    """Build a fully wired executor runtime container."""
    runtime_coordinator = _build_runtime_coordinator(redis_manager)
    relational_data_client = RelationalDataServiceClient(
        base_url=settings.RELATIONAL_DATA_SERVICE_URL
    )

    workflow_manager = WorkflowManager()
    workflow_manager.configure(
        data_service=DataServiceClient(),
        relational_client=relational_data_client,
        connections_service=ConnectionsServiceClient(),
        api_client=APIClient(base_url=settings.WORKFLOW_SERVICE_URL),
        redis_client=redis_manager,
        runtime_coordinator=runtime_coordinator,
    )

    execution_manager = ExecutionManager(
        data_client=workflow_manager.data_service,
        relational_client=relational_data_client,
        redis_client=redis_manager,
    )

    return ExecutorContainer(
        data_client=workflow_manager.data_service,
        relational_data_client=relational_data_client,
        connections_client=workflow_manager.connections_service,
        workflow_api_client=workflow_manager.api_client,
        redis_manager=redis_manager,
        runtime_coordinator=runtime_coordinator,
        workflow_manager=workflow_manager,
        execution_manager=execution_manager,
    )


def configure_runtime_container(
    *,
    redis_manager: RedisManager | None = None,
) -> ExecutorContainer:
    """Configure and store the process-level executor container."""
    global _container
    _container = build_container(redis_manager=redis_manager)
    return _container


def get_container() -> ExecutorContainer:
    """Return the configured executor runtime container."""
    if _container is None:
        raise RuntimeError("Executor runtime container is not configured")
    return _container


def get_configured_container() -> ExecutorContainer | None:
    """Return the configured container without creating one."""
    return _container


async def close_runtime_container() -> None:
    """Close and clear the process-level executor runtime container."""
    global _container
    if _container is None:
        return
    await _container.close()
    _container = None

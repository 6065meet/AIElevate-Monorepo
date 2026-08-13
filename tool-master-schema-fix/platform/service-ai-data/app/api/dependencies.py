"""Dependencies for FastAPI routes."""

from fastapi import Depends, HTTPException
from library_ai_connections_client.connections_service_client import (
    ConnectionsServiceClient,
)
from library_ai_logging.logging_config import setup_logging

from app.core.container import get_configured_container
from app.managers.akv_manager import AKVManager
from app.managers.data_manager import DataManager
from app.managers.elastic_connection_manager import ecm
from app.managers.filesystem_manager import FilesystemManager
from app.managers.sql_manager import SQLPolicy, SQLRunnerManager
from app.services.akv_service import AKVService
from app.services.elastic_service import ElasticService
from app.services.filesystem_service import FilesystemService
from app.services.sql_service import SQLRunnerService

logger = setup_logging()


async def get_elastic_service() -> ElasticService:
    """Dependency to get the ElasticService; raises 503 if not ready."""
    if not ecm.is_ready():
        raise HTTPException(status_code=503, detail="Elasticsearch not configured")
    return ElasticService(ecm.client)


def get_data_manager(
    es: ElasticService = Depends(get_elastic_service),  # noqa: B008
) -> DataManager:
    """Dependency to get the DataManager."""
    return DataManager(es)


def get_akv_service() -> AKVService:
    """Dependency to get the AKVService (easy to override in tests)."""
    container = get_configured_container()
    if container is not None:
        return container.akv_service()
    return AKVService()


def get_akv_manager() -> AKVManager:
    """Dependency to get the AKVManager."""
    logger.info("get_akv_manager dependency called")

    try:
        container = get_configured_container()
        if container is not None:
            return container.akv_manager()
        return AKVManager(ecm.configured_akv_service or get_akv_service())
    except Exception as e:
        logger.error(f"Failed to create AKVManager: {type(e).__name__}: {e}")
        raise


def get_connections_service_client() -> ConnectionsServiceClient:
    """Dependency to get the ConnectionsServiceClient."""
    container = get_configured_container()
    if container is not None:
        return container.connections_client()
    return ConnectionsServiceClient()


def get_sql_runner_service() -> SQLRunnerService:
    """Dependency to get the SQLRunnerService."""
    container = get_configured_container()
    if container is not None:
        return container.sql_runner_service()
    return SQLRunnerService(engine_echo=False)


def get_sql_runner_manager() -> SQLRunnerManager:
    """Dependency to get the SQLRunnerManager."""
    container = get_configured_container()
    if container is not None:
        return container.sql_runner_manager()
    return SQLRunnerManager(
        sql_service=get_sql_runner_service(),
        connections_client=get_connections_service_client(),
        policy=SQLPolicy(
            require_limit=True,
            max_limit=50_000,
            max_sql_chars=100_000,
        ),
    )


def get_filesystem_service() -> FilesystemService:
    """Dependency to get the FilesystemService."""
    container = get_configured_container()
    if container is not None:
        return container.filesystem_service()
    return FilesystemService()


def get_filesystem_manager(
    connections_client: ConnectionsServiceClient = Depends(  # noqa: B008
        get_connections_service_client
    ),
    filesystem_service: FilesystemService = Depends(  # noqa: B008
        get_filesystem_service
    ),  # noqa: B008
) -> FilesystemManager:
    """Dependency to get the FilesystemManager."""
    container = get_configured_container()
    if container is not None:
        return container.filesystem_manager(
            connections_client=connections_client,
            filesystem_service=filesystem_service,
        )
    return FilesystemManager(
        connections_client=connections_client,
        filesystem_service=filesystem_service,
    )

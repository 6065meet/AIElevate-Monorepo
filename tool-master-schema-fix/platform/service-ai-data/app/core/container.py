"""Runtime dependency container for service-ai-data."""

from __future__ import annotations

from typing import Any

from dependency_injector import containers, providers
from library_ai_akv_client.local_akv_service import LocalAKVService
from library_ai_akv_client.testing import InMemorySecretProvider
from library_ai_connections_client.connections_service_client import (
    ConnectionsServiceClient,
)
from library_ai_connections_client.testing import StubConnectionsServiceClient

from app.core.config import settings
from app.managers.akv_manager import AKVManager
from app.managers.elastic_connection_manager import ecm
from app.managers.filesystem_manager import FilesystemManager
from app.managers.sql_manager import SQLPolicy, SQLRunnerManager
from app.services.akv_service import AKVService
from app.services.filesystem_service import FilesystemService
from app.services.sql_service import SQLRunnerService

_container: Container | None = None


class Container(containers.DeclarativeContainer):
    """Small DI container for environment-selected external dependencies."""

    config = providers.Configuration(strict=True)

    akv_service = providers.Selector(
        config.AKV_MODE,
        remote=providers.Singleton(
            AKVService,
            vault_name=config.AKV_VAULT_NAME,
        ),
        local=providers.Singleton(
            LocalAKVService,
            base_url=config.LOCAL_AKV_BASE_URL,
        ),
        stub=providers.Singleton(
            InMemorySecretProvider,
            initial_values=config.AKV_STUB_INITIAL_VALUES,
        ),
    )

    connections_client = providers.Selector(
        config.CONNECTIONS_MODE,
        remote=providers.Singleton(
            ConnectionsServiceClient,
            base_url=config.CONNECTIONS_SERVICE_URL,
        ),
        stub=providers.Singleton(
            StubConnectionsServiceClient,
            connections=config.CONNECTIONS_STUB_CONNECTIONS,
        ),
    )


    akv_manager = providers.Factory(AKVManager, akv_service=akv_service)

    sql_runner_service = providers.Factory(SQLRunnerService, engine_echo=False)

    sql_policy = providers.Factory(
        SQLPolicy,
        require_limit=True,
        max_limit=50_000,
        max_sql_chars=100_000,
    )

    sql_runner_manager = providers.Factory(
        SQLRunnerManager,
        sql_service=sql_runner_service,
        connections_client=connections_client,
        policy=sql_policy,
    )

    filesystem_service = providers.Factory(FilesystemService)

    filesystem_manager = providers.Factory(
        FilesystemManager,
        connections_client=connections_client,
        filesystem_service=filesystem_service,
    )


def build_container(config_overrides: dict[str, Any] | None = None) -> Container:
    """Build a container from process settings."""
    config = settings.model_dump()
    if config_overrides:
        config.update(config_overrides)

    container = Container()
    container.config.from_dict(config)
    return container


def configure_runtime_container(container: Container | None = None) -> Container:
    """Configure process-level dependencies from the runtime container."""
    global _container

    _container = container or build_container()
    akv_service = _container.akv_service()
    ecm.configure_akv_service(akv_service)

    return _container


def get_container() -> Container:
    """Return the configured container, lazily configuring it if needed."""
    if _container is None:
        return configure_runtime_container()
    return _container


def get_configured_container() -> Container | None:
    """Return the configured container without creating one."""
    return _container

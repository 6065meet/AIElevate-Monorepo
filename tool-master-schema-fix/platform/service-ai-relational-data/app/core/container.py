"""Runtime dependency container for service-ai-relational-data."""

from __future__ import annotations

from typing import Any

from dependency_injector import containers, providers
from library_ai_akv_client.akv_service_client import AKVService
from library_ai_akv_client.local_akv_service import LocalAKVService
from library_ai_akv_client.testing import InMemorySecretProvider

from app.core.config import settings
from app.managers.postgres_connection_manager import PostgresConnectionManager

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

    postgres_connection_manager = providers.Singleton(
        PostgresConnectionManager,
        akv_service=akv_service,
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
    return _container


def get_container() -> Container:
    """Return the configured container, lazily configuring it if needed."""
    if _container is None:
        return configure_runtime_container()
    return _container


def get_configured_container() -> Container | None:
    """Return the configured container without creating one."""
    return _container

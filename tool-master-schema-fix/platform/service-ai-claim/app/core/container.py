"""Runtime dependency container for service-ai-claim."""

from __future__ import annotations

from typing import Any

from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_relational_data_client import RelationalDataServiceClient

from app.core.config import settings
from app.managers.claims import ClaimsManager
from app.managers.organizations import OrganizationsManager

_container: ClaimContainer | None = None


class ClaimContainer:
    """Small DI container for claim service external dependencies."""

    def __init__(self, config: dict[str, Any]) -> None:
        """Initialize with runtime configuration."""
        self.config = config
        self._data_client: DataServiceClient | None = None
        self._relational_data_client: RelationalDataServiceClient | None = None
        self._organizations_manager: OrganizationsManager | None = None

    def data_client(self) -> DataServiceClient:
        """Return the process-level Elasticsearch data service client."""
        if self._data_client is None:
            self._data_client = DataServiceClient()
        return self._data_client

    def relational_data_client(self) -> RelationalDataServiceClient:
        """Return the process-level relational data service client."""
        if self._relational_data_client is None:
            self._relational_data_client = RelationalDataServiceClient(
                base_url=self.config["RELATIONAL_DATA_SERVICE_URL"]
            )
        return self._relational_data_client

    def claims_manager(self) -> ClaimsManager:
        """Return a ClaimsManager with container-owned external clients."""
        return ClaimsManager(
            data_client=self.data_client(),
            relational_data_client=self.relational_data_client(),
        )

    def organizations_manager(self) -> OrganizationsManager:
        """Return a OrganizationsManager with container-owned external clients."""
        if self._organizations_manager is None:
            self._organizations_manager = OrganizationsManager(
                data_client=self.data_client(),
                relational_data_client=self.relational_data_client(),
            )
        return self._organizations_manager

    async def close(self) -> None:
        """Close long-lived clients owned by this container."""
        if self._data_client is not None:
            await self._data_client.close()
        if self._relational_data_client is not None:
            await self._relational_data_client.close()


def build_container(config_overrides: dict[str, Any] | None = None) -> ClaimContainer:
    """Build a claim container from process settings."""
    config = settings.model_dump()
    if config_overrides:
        config.update(config_overrides)
    return ClaimContainer(config)


def configure_runtime_container(
    container: ClaimContainer | None = None,
) -> ClaimContainer:
    """Configure the process-level claim service container."""
    global _container

    if container is not None:
        _container = container
    elif _container is None:
        _container = build_container()

    if _container is None:
        raise RuntimeError("Failed to configure runtime container")

    return _container


def get_container() -> ClaimContainer:
    """Return the configured container, lazily configuring it if needed."""
    if _container is None:
        return configure_runtime_container()
    return _container


def get_configured_container() -> ClaimContainer | None:
    """Return the configured container without creating one."""
    return _container

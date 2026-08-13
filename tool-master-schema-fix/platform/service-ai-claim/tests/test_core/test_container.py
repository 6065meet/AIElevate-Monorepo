"""Tests for the claim service runtime container."""

from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.core.container import (
    ClaimContainer,
    build_container,
    configure_runtime_container,
    get_configured_container,
    get_container,
)


@pytest.fixture(autouse=True)
def reset_container():
    """Ensure each test starts with a clean process-level container."""
    import app.core.container as container_module

    container_module._container = None
    yield
    container_module._container = None


def test_build_container_uses_settings_defaults():
    """Container config is seeded from application settings."""
    container = build_container()

    assert container.config["SERVICE_NAME"] == "service-ai-claim"
    assert container.config["RELATIONAL_DATA_SERVICE_URL"] == "http://localhost:8002"


def test_build_container_applies_overrides():
    """Runtime overrides replace selected config values."""
    container = build_container(
        {
            "RELATIONAL_DATA_SERVICE_URL": "http://relational:9000",
            "FEATURE_FLAGS_MODE": "stub",
            "FEATURE_FLAGS_STUB_FLAGS": {"release-ai-9530-relational-db": True},
        }
    )

    assert container.config["RELATIONAL_DATA_SERVICE_URL"] == "http://relational:9000"
    assert container.config["FEATURE_FLAGS_MODE"] == "stub"


@patch("app.core.container.DataServiceClient")
@patch("app.core.container.RelationalDataServiceClient")
def test_claims_manager_reuses_singleton_clients(
    mock_relational_client,
    mock_data_client,
):
    """ClaimsManager instances share container-owned clients."""
    container = build_container({})
    data_instance = MagicMock()
    relational_instance = MagicMock()
    mock_data_client.return_value = data_instance
    mock_relational_client.return_value = relational_instance

    manager_one = container.claims_manager()
    manager_two = container.claims_manager()

    assert manager_one.data is data_instance
    assert manager_two.data is data_instance
    assert manager_one.relational_data is relational_instance
    assert manager_two.relational_data is relational_instance
    mock_data_client.assert_called_once()
    mock_relational_client.assert_called_once_with(
        base_url=container.config["RELATIONAL_DATA_SERVICE_URL"]
    )


@pytest.mark.asyncio
@patch("app.core.container.DataServiceClient")
@patch("app.core.container.RelationalDataServiceClient")
async def test_container_close_shuts_down_owned_clients(
    mock_relational_client,
    mock_data_client,
):
    """Container shutdown closes all long-lived clients."""
    data_instance = AsyncMock()
    relational_instance = AsyncMock()
    mock_data_client.return_value = data_instance
    mock_relational_client.return_value = relational_instance

    container = build_container({"FEATURE_FLAGS_MODE": "stub"})
    container.data_client()
    container.relational_data_client()

    await container.close()

    data_instance.close.assert_awaited_once()
    relational_instance.close.assert_awaited_once()


def test_configure_runtime_container_registers_process_singleton():
    """Configured container is returned by get_container helpers."""
    container = configure_runtime_container(
        ClaimContainer({"SERVICE_NAME": "service-ai-claim"})
    )

    assert get_container() is container
    assert get_configured_container() is container

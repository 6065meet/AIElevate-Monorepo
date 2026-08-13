"""Tests for PostgreSQL product setup endpoints."""

from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from httpx import ASGITransport, AsyncClient

from app.main import app
from app.models.postgres_setup import PostgresConfigInput


def _payload() -> dict:
    return {
        "config": {
            "host": "localhost",
            "port": 5432,
            "user": "relational_user",
            "password": "relational_password",
            "database": "postgres",
        }
    }


@pytest.mark.asyncio
async def test_product_setup_status_is_allowlisted_when_postgres_down():
    """Product setup status remains available while normal APIs are gated."""
    pcm = MagicMock()
    pcm.is_ready.return_value = False
    pcm.last_error = "connection refused"
    pcm.config = None

    state = SimpleNamespace(
        postgres_connected=False,
        postgres_error="connection refused",
        bootstrap_ready=False,
        bootstrap_status="not_started",
        bootstrap_error=None,
    )

    with (
        patch(
            "app.api.v1.endpoints.product_setup.get_container",
            return_value=MagicMock(postgres_connection_manager=lambda: pcm),
        ),
        patch(
            "app.api.v1.endpoints.product_setup.setup_coordinator.read_setup_state",
            new=AsyncMock(return_value=state),
        ),
    ):
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://test"
        ) as client:
            response = await client.get("/api/v1/product-setup/status")

    assert response.status_code == 200
    assert response.json()["postgres_connected"] is False
    assert response.json()["bootstrap_status"] == "not_started"


@pytest.mark.asyncio
async def test_product_setup_config_test_returns_ok():
    """Connection test delegates to the PostgreSQL manager without persisting."""
    pcm = MagicMock()
    pcm.test_connection = AsyncMock(return_value=True)

    with patch(
        "app.api.v1.endpoints.product_setup.get_container",
        return_value=MagicMock(postgres_connection_manager=lambda: pcm),
    ):
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://test"
        ) as client:
            response = await client.post(
                "/api/v1/product-setup/config/test", json=_payload()
            )

    assert response.status_code == 200
    assert response.json() == {"ok": True}
    pcm.test_connection.assert_awaited_once()


@pytest.mark.asyncio
async def test_product_setup_config_get_returns_sanitized_stored_config():
    """Stored PostgreSQL config readback omits the password."""
    pcm = MagicMock()
    pcm.load_config_from_akv.return_value = PostgresConfigInput(
        host="localhost",
        port=5432,
        user="relational_user",
        password="relational_password",
        database="postgres",
    )

    with patch(
        "app.api.v1.endpoints.product_setup.get_container",
        return_value=MagicMock(postgres_connection_manager=lambda: pcm),
    ):
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://test"
        ) as client:
            response = await client.get("/api/v1/product-setup/config")

    assert response.status_code == 200
    assert response.json() == {
        "source": "akv",
        "config": {
            "host": "localhost",
            "port": 5432,
            "user": "relational_user",
            "database": "postgres",
        },
    }


@pytest.mark.asyncio
async def test_product_setup_config_test_returns_400_on_failed_ping():
    """Connection test failures are reported as client-correctable config errors."""
    pcm = MagicMock()
    pcm.test_connection = AsyncMock(return_value=False)

    with patch(
        "app.api.v1.endpoints.product_setup.get_container",
        return_value=MagicMock(postgres_connection_manager=lambda: pcm),
    ):
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://test"
        ) as client:
            response = await client.post(
                "/api/v1/product-setup/config/test", json=_payload()
            )

    assert response.status_code == 400


@pytest.mark.asyncio
async def test_product_setup_config_apply_triggers_coordinator():
    """Config apply delegates persistence and bootstrap orchestration."""
    coordinator = AsyncMock()
    coordinator.apply_config_and_run_bootstrap.return_value = True

    with patch(
        "app.api.v1.endpoints.product_setup.setup_coordinator",
        coordinator,
    ):
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://test"
        ) as client:
            response = await client.post(
                "/api/v1/product-setup/config/apply", json=_payload()
            )

    assert response.status_code == 200
    assert response.json() == {"ok": True, "bootstrap_triggered": True}
    coordinator.apply_config_and_run_bootstrap.assert_awaited_once()

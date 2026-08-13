""""Test fixtures and configuration."""

from unittest.mock import AsyncMock, patch

import pytest
from fastapi.testclient import TestClient

from app.main import app


@pytest.fixture
def client():
    """Create test client."""
    return TestClient(app)



@pytest.fixture
def api_key_headers():
    """Return valid API key headers for testing."""
    return {"X-API-Key": "dev-key-1"}



@pytest.fixture
def super_admin_headers():
    """Return super admin API key headers for testing."""
    return {"X-API-Key": "super-admin-dev-key"}



@pytest.fixture(autouse=True, scope="session")
def global_mock_virgo_data_client():
    """Globally mock all VirgoDataClient methods to prevent.

    real HTTP calls in any test.
    """
    patchers = [
        patch(
            "app.clients.virgo_data_client.VirgoDataClient.create_entity",
            new_callable=AsyncMock,
        ),
        patch(
            "app.clients.virgo_data_client.VirgoDataClient.get_entity",
            new_callable=AsyncMock,
        ),
        patch(
            "app.clients.virgo_data_client.VirgoDataClient.list_entities",
            new_callable=AsyncMock,
        ),
        patch(
            "app.clients.virgo_data_client.VirgoDataClient.update_entity",
            new_callable=AsyncMock,
        ),
        patch(
            "app.clients.virgo_data_client.VirgoDataClient.delete_entity",
            new_callable=AsyncMock,
        ),
    ]
    mocks = [p.start() for p in patchers]
    try:
        yield mocks
    finally:
        for p in patchers:
            p.stop()

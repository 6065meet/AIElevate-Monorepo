"""Test fixtures and configuration."""

from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi.testclient import TestClient

from app.auth.permissions import get_current_user_teams, require_admin_role
from app.main import app
from app.services.slack_service import get_slack_service


def _mock_admin_role() -> dict:
    """Mock admin role dependency for tests — returns a dummy user_teams dict."""
    return {
        "user_id": "test-user",
        "email": "admin@test.com",
        "teams": [
            {
                "team_id": "t1",
                "team_name": "Test Team",
                "is_manager": True,
                "roles": ["Administrator"],
            }
        ],
    }


@pytest.fixture
def client():
    """Create test client with admin role dependency overridden."""
    app.dependency_overrides[require_admin_role] = _mock_admin_role
    app.dependency_overrides[get_current_user_teams] = _mock_admin_role
    yield TestClient(app)
    app.dependency_overrides.pop(require_admin_role, None)
    app.dependency_overrides.pop(get_current_user_teams, None)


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


@pytest.fixture(autouse=True, scope="session")
def global_mock_slack_service():
    """Globally mock SlackService to prevent real Slack API calls in any test."""
    mock_slack = MagicMock()
    mock_slack.send_btg_submitted = AsyncMock(return_value=True)
    mock_slack.send_btg_approved = AsyncMock(return_value=True)
    mock_slack.send_btg_declined = AsyncMock(return_value=True)
    mock_slack.send_btg_expired = AsyncMock(return_value=True)
    mock_slack.send_btg_auto_expired = AsyncMock(return_value=True)
    mock_slack.send_btg_sre_failure = AsyncMock(return_value=True)
    mock_slack.send_tenant_creation_notification = AsyncMock(return_value=True)

    patcher = patch(
        "app.services.slack_service.slack_service",
        new=mock_slack,
    )
    patcher.start()
    app.dependency_overrides[get_slack_service] = lambda: mock_slack
    try:
        yield mock_slack
    finally:
        patcher.stop()
        app.dependency_overrides.pop(get_slack_service, None)

"""Tests for user endpoints."""

from unittest.mock import AsyncMock, Mock
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient


@pytest.fixture
def mock_user_data():
    """Sample user data for testing."""
    return {
        "id": str(uuid4()),
        "name": "Test User",
        "email": "test@example.com",
        "status": "Active",
        "last_sign_in_at": None,
        "created_at": "2024-01-01T00:00:00Z",
        "updated_at": "2024-01-01T00:00:00Z",
    }


@pytest.fixture
def mock_virgo_client():
    """Mock VirgoDataClient."""
    return Mock()


def test_create_user(client: TestClient, mock_user_data, mock_virgo_client):
    """Test creating a new user."""
    from app.clients.virgo_data_client import get_virgo_data_client
    from app.main import app

    mock_virgo_client.create_entity = AsyncMock(return_value=mock_user_data)
    app.dependency_overrides[get_virgo_data_client] = lambda: mock_virgo_client

    try:
        response = client.post("/api/v1/users", json=mock_user_data)
        assert response.status_code == 201
        assert response.json()["email"] == mock_user_data["email"]
        assert response.json()["name"] == mock_user_data["name"]
    finally:
        app.dependency_overrides.clear()


def test_get_user(client: TestClient, mock_user_data, mock_virgo_client):
    """Test retrieving a user by ID."""
    from app.clients.virgo_data_client import get_virgo_data_client
    from app.main import app

    mock_virgo_client.get_entity = AsyncMock(return_value=mock_user_data)
    app.dependency_overrides[get_virgo_data_client] = lambda: mock_virgo_client

    try:
        response = client.get(f"/api/v1/users/{mock_user_data['id']}")
        assert response.status_code == 200
        assert response.json()["id"] == mock_user_data["id"]
        assert response.json()["email"] == mock_user_data["email"]
    finally:
        app.dependency_overrides.clear()


def test_get_user_not_found(client: TestClient, mock_virgo_client):
    """Test retrieving a non-existent user."""
    from app.clients.virgo_data_client import get_virgo_data_client
    from app.main import app

    user_id = str(uuid4())
    mock_virgo_client.get_entity = AsyncMock(return_value=None)
    app.dependency_overrides[get_virgo_data_client] = lambda: mock_virgo_client

    try:
        response = client.get(f"/api/v1/users/{user_id}")
        assert response.status_code == 404
        assert "not found" in response.json()["detail"].lower()
    finally:
        app.dependency_overrides.clear()


def test_list_users(client: TestClient, mock_user_data, mock_virgo_client):
    """Test listing users."""
    from app.clients.virgo_data_client import get_virgo_data_client
    from app.main import app

    mock_virgo_client.list_entities = AsyncMock(
        return_value={"items": [mock_user_data], "total": 1}
    )
    app.dependency_overrides[get_virgo_data_client] = lambda: mock_virgo_client

    try:
        response = client.get("/api/v1/users")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, dict)
        assert "items" in data
        assert len(data["items"]) > 0
    finally:
        app.dependency_overrides.clear()


def test_list_users_with_filter(client: TestClient, mock_user_data, mock_virgo_client):
    """Test listing users with status filter."""
    from app.clients.virgo_data_client import get_virgo_data_client
    from app.main import app

    mock_virgo_client.list_entities = AsyncMock(
        return_value={"items": [mock_user_data], "total": 1}
    )
    app.dependency_overrides[get_virgo_data_client] = lambda: mock_virgo_client

    try:
        response = client.get("/api/v1/users?status=Active&page=1&page_size=10")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, dict)
        assert "items" in data
    finally:
        app.dependency_overrides.clear()


def test_update_user(client: TestClient, mock_user_data, mock_virgo_client):
    """Test updating a user."""
    from app.clients.virgo_data_client import get_virgo_data_client
    from app.main import app

    updated_data = mock_user_data.copy()
    updated_data["name"] = "Updated Name"
    mock_virgo_client.update_entity = AsyncMock(return_value=updated_data)
    app.dependency_overrides[get_virgo_data_client] = lambda: mock_virgo_client

    try:
        response = client.put(
            f"/api/v1/users/{mock_user_data['id']}", json=updated_data
        )
        assert response.status_code == 200
        assert response.json()["name"] == "Updated Name"
    finally:
        app.dependency_overrides.clear()


def test_update_user_not_found(client: TestClient, mock_user_data, mock_virgo_client):
    """Test updating a non-existent user."""
    from app.clients.virgo_data_client import get_virgo_data_client
    from app.main import app

    user_id = str(uuid4())
    mock_virgo_client.update_entity = AsyncMock(return_value=None)
    app.dependency_overrides[get_virgo_data_client] = lambda: mock_virgo_client

    try:
        response = client.put(f"/api/v1/users/{user_id}", json=mock_user_data)
        assert response.status_code == 404
    finally:
        app.dependency_overrides.clear()


def test_delete_user(client: TestClient, mock_user_data, mock_virgo_client):
    """Test deleting a user."""
    from app.clients.virgo_data_client import get_virgo_data_client
    from app.main import app

    mock_virgo_client.delete_entity = AsyncMock(return_value=True)
    app.dependency_overrides[get_virgo_data_client] = lambda: mock_virgo_client

    try:
        response = client.delete(f"/api/v1/users/{mock_user_data['id']}")
        assert response.status_code == 204
    finally:
        app.dependency_overrides.clear()


def test_delete_user_not_found(client: TestClient, mock_virgo_client):
    """Test deleting a non-existent user."""
    from app.clients.virgo_data_client import get_virgo_data_client
    from app.main import app

    user_id = str(uuid4())
    mock_virgo_client.delete_entity = AsyncMock(return_value=False)
    app.dependency_overrides[get_virgo_data_client] = lambda: mock_virgo_client

    try:
        response = client.delete(f"/api/v1/users/{user_id}")
        assert response.status_code == 404
    finally:
        app.dependency_overrides.clear()


# ---------------------------------------------------------------------------
# Team sync endpoint tests
# ---------------------------------------------------------------------------


@pytest.fixture
def mock_team_membership_data():
    """Sample team membership data."""
    return {
        "team_id": str(uuid4()),
        "user_id": str(uuid4()),
        "is_manager": False,
        "created_at": "2024-01-01T00:00:00Z",
        "updated_at": "2024-01-01T00:00:00Z",
    }


def test_sync_user_teams_adds_new(client: TestClient, mock_virgo_client):
    """Test that syncing teams adds new memberships."""
    from app.clients.virgo_data_client import get_virgo_data_client
    from app.main import app

    user_id = str(uuid4())
    team_id = str(uuid4())

    # No current memberships, add one team
    mock_virgo_client.list_entities = AsyncMock(
        side_effect=[
            {"items": [], "total": 0},  # current memberships
            {
                "items": [
                    {
                        "team_id": team_id,
                        "user_id": user_id,
                        "is_manager": False,
                        "created_at": "2024-01-01T00:00:00Z",
                        "updated_at": "2024-01-01T00:00:00Z",
                    }
                ],
                "total": 1,
            },  # after sync
        ]
    )
    mock_virgo_client.create_entity = AsyncMock(
        return_value={"team_id": team_id, "user_id": user_id}
    )
    mock_virgo_client.delete_team_membership = AsyncMock(return_value=True)

    app.dependency_overrides[get_virgo_data_client] = lambda: mock_virgo_client

    try:
        response = client.put(
            f"/api/v1/users/{user_id}/teams",
            json={"team_ids": [team_id]},
        )
        assert response.status_code == 200
        result = response.json()
        assert len(result) == 1
        assert result[0]["team_id"] == team_id
        mock_virgo_client.create_entity.assert_called_once()
        mock_virgo_client.delete_team_membership.assert_not_called()
    finally:
        app.dependency_overrides.clear()


def test_sync_user_teams_removes_old(client: TestClient, mock_virgo_client):
    """Test that syncing teams removes stale memberships."""
    from app.clients.virgo_data_client import get_virgo_data_client
    from app.main import app

    user_id = str(uuid4())
    old_team_id = str(uuid4())

    # One current membership, target list is empty
    mock_virgo_client.list_entities = AsyncMock(
        side_effect=[
            {
                "items": [
                    {
                        "team_id": old_team_id,
                        "user_id": user_id,
                        "is_manager": False,
                        "created_at": "2024-01-01T00:00:00Z",
                        "updated_at": "2024-01-01T00:00:00Z",
                    }
                ],
                "total": 1,
            },
            # admin-team guard check (no Administrators team returned)
            {"items": [], "total": 0},
            # updated memberships after deletion
            {"items": [], "total": 0},
        ]
    )
    mock_virgo_client.create_entity = AsyncMock()
    mock_virgo_client.delete_team_membership = AsyncMock(return_value=True)

    app.dependency_overrides[get_virgo_data_client] = lambda: mock_virgo_client

    try:
        response = client.put(
            f"/api/v1/users/{user_id}/teams",
            json={"team_ids": []},
        )
        assert response.status_code == 200
        assert response.json() == []
        mock_virgo_client.delete_team_membership.assert_called_once()
        mock_virgo_client.create_entity.assert_not_called()
    finally:
        app.dependency_overrides.clear()


def test_sync_user_teams_noop_when_unchanged(client: TestClient, mock_virgo_client):
    """Test that syncing teams is a no-op when memberships already match."""
    from app.clients.virgo_data_client import get_virgo_data_client
    from app.main import app

    user_id = str(uuid4())
    team_id = str(uuid4())

    membership = {
        "team_id": team_id,
        "user_id": user_id,
        "is_manager": False,
        "created_at": "2024-01-01T00:00:00Z",
        "updated_at": "2024-01-01T00:00:00Z",
    }
    mock_virgo_client.list_entities = AsyncMock(
        return_value={"items": [membership], "total": 1}
    )
    mock_virgo_client.create_entity = AsyncMock()
    mock_virgo_client.delete_team_membership = AsyncMock()

    app.dependency_overrides[get_virgo_data_client] = lambda: mock_virgo_client

    try:
        response = client.put(
            f"/api/v1/users/{user_id}/teams",
            json={"team_ids": [team_id]},
        )
        assert response.status_code == 200
        mock_virgo_client.create_entity.assert_not_called()
        mock_virgo_client.delete_team_membership.assert_not_called()
    finally:
        app.dependency_overrides.clear()


def test_sync_user_teams_clears_all(client: TestClient, mock_virgo_client):
    """Test clearing all team memberships for a user."""
    from app.clients.virgo_data_client import get_virgo_data_client
    from app.main import app

    user_id = str(uuid4())
    team_id_1 = str(uuid4())
    team_id_2 = str(uuid4())

    mock_virgo_client.list_entities = AsyncMock(
        side_effect=[
            {
                "items": [
                    {
                        "team_id": team_id_1,
                        "user_id": user_id,
                        "is_manager": False,
                        "created_at": "2024-01-01T00:00:00Z",
                        "updated_at": "2024-01-01T00:00:00Z",
                    },
                    {
                        "team_id": team_id_2,
                        "user_id": user_id,
                        "is_manager": False,
                        "created_at": "2024-01-01T00:00:00Z",
                        "updated_at": "2024-01-01T00:00:00Z",
                    },
                ],
                "total": 2,
            },
            # admin-team guard check (no Administrators team returned)
            {"items": [], "total": 0},
            # updated memberships after deletion
            {"items": [], "total": 0},
        ]
    )
    mock_virgo_client.create_entity = AsyncMock()
    mock_virgo_client.delete_team_membership = AsyncMock(return_value=True)

    app.dependency_overrides[get_virgo_data_client] = lambda: mock_virgo_client

    try:
        response = client.put(
            f"/api/v1/users/{user_id}/teams",
            json={"team_ids": []},
        )
        assert response.status_code == 200
        assert response.json() == []
        assert mock_virgo_client.delete_team_membership.call_count == 2
        mock_virgo_client.create_entity.assert_not_called()
    finally:
        app.dependency_overrides.clear()

"""Tests for Role endpoints."""

import uuid
from unittest.mock import AsyncMock, patch

import pytest
from fastapi import status


@pytest.fixture
def role_data() -> dict:
    """Sample role data for testing."""
    from datetime import datetime, timezone
    
    return {
        "id": str(uuid.uuid4()),
        "name": "Administrator",
        "description": "Full system access",
        "created_at": datetime.now(timezone.utc).isoformat(),
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }


@pytest.mark.asyncio
async def test_create_role_success(client, role_data):
    """Test successful role creation."""
    with patch(
        "app.clients.virgo_data_client.VirgoDataClient.create_entity",
        new_callable=AsyncMock,
    ) as mock_create:
        mock_create.return_value = role_data

        response = client.post("/api/v1/roles", json=role_data)

        assert response.status_code == status.HTTP_201_CREATED
        assert response.json()["name"] == role_data["name"]
        # Check that create_entity was called
        # (not checking exact args due to Pydantic conversion)
        mock_create.assert_called_once()
        call_args = mock_create.call_args[0]
        assert call_args[0] == "role"
        assert call_args[1]["name"] == role_data["name"]


@pytest.mark.asyncio
async def test_create_role_failure(client, role_data):
    """Test role creation failure."""
    with patch(
        "app.clients.virgo_data_client.VirgoDataClient.create_entity",
        new_callable=AsyncMock,
    ) as mock_create:
        mock_create.side_effect = Exception("Database error")

        response = client.post("/api/v1/roles", json=role_data)

        assert response.status_code == status.HTTP_500_INTERNAL_SERVER_ERROR
        assert "Failed to create role" in response.json()["detail"]


@pytest.mark.asyncio
async def test_get_role_success(client, role_data):
    """Test successful retrieval of a specific role."""
    role_id = role_data["id"]

    with patch(
        "app.clients.virgo_data_client.VirgoDataClient.get_entity",
        new_callable=AsyncMock,
    ) as mock_get:
        mock_get.return_value = role_data

        response = client.get(f"/api/v1/roles/{role_id}")

        assert response.status_code == status.HTTP_200_OK
        assert response.json()["id"] == role_id
        mock_get.assert_called_once_with("role", uuid.UUID(role_id))


@pytest.mark.asyncio
async def test_get_role_not_found(client):
    """Test retrieval of non-existent role."""
    role_id = str(uuid.uuid4())

    with patch(
        "app.clients.virgo_data_client.VirgoDataClient.get_entity",
        new_callable=AsyncMock,
    ) as mock_get:
        mock_get.return_value = None

        response = client.get(f"/api/v1/roles/{role_id}")

        assert response.status_code == status.HTTP_404_NOT_FOUND
        assert "not found" in response.json()["detail"]


@pytest.mark.asyncio
async def test_list_roles_success(client, role_data):
    """Test successful listing of roles."""
    with patch(
        "app.clients.virgo_data_client.VirgoDataClient.list_entities",
        new_callable=AsyncMock,
    ) as mock_list:
        mock_list.return_value = {"items": [role_data], "total": 1}

        response = client.get("/api/v1/roles")

        assert response.status_code == status.HTTP_200_OK
        data = response.json()
        assert len(data["items"]) == 1
        assert data["items"][0]["name"] == role_data["name"]


@pytest.mark.asyncio
async def test_list_roles_with_pagination(client, role_data):
    """Test listing roles with pagination."""
    with patch(
        "app.clients.virgo_data_client.VirgoDataClient.list_entities",
        new_callable=AsyncMock,
    ) as mock_list:
        mock_list.return_value = {"items": [role_data], "total": 1}

        response = client.get("/api/v1/roles?page=2&page_size=20")

        assert response.status_code == status.HTTP_200_OK
        mock_list.assert_called_once()
        call_args = mock_list.call_args
        assert call_args[0][1] == 2  # page
        assert call_args[0][2] == 20  # page_size


@pytest.mark.asyncio
async def test_update_role_success(client, role_data):
    """Test successful role update."""
    role_id = role_data["id"]
    updated_data = {**role_data, "name": "Collaborator"}

    with patch(
        "app.clients.virgo_data_client.VirgoDataClient.update_entity",
        new_callable=AsyncMock,
    ) as mock_update:
        mock_update.return_value = updated_data

        response = client.put(f"/api/v1/roles/{role_id}", json=updated_data)

        assert response.status_code == status.HTTP_200_OK
        assert response.json()["name"] == "Collaborator"


@pytest.mark.asyncio
async def test_update_role_not_found(client, role_data):
    """Test updating non-existent role."""
    role_id = str(uuid.uuid4())

    with patch(
        "app.clients.virgo_data_client.VirgoDataClient.update_entity",
        new_callable=AsyncMock,
    ) as mock_update:
        mock_update.return_value = None

        response = client.put(f"/api/v1/roles/{role_id}", json=role_data)

        assert response.status_code == status.HTTP_404_NOT_FOUND


@pytest.mark.asyncio
async def test_delete_role_success(client, role_data):
    """Test successful role deletion."""
    role_id = role_data["id"]

    with patch(
        "app.clients.virgo_data_client.VirgoDataClient.delete_entity",
        new_callable=AsyncMock,
    ) as mock_delete:
        mock_delete.return_value = True

        response = client.delete(f"/api/v1/roles/{role_id}")

        assert response.status_code == status.HTTP_204_NO_CONTENT


@pytest.mark.asyncio
async def test_delete_role_not_found(client):
    """Test deletion of non-existent role."""
    role_id = str(uuid.uuid4())

    with patch(
        "app.clients.virgo_data_client.VirgoDataClient.delete_entity",
        new_callable=AsyncMock,
    ) as mock_delete:
        mock_delete.return_value = False

        response = client.delete(f"/api/v1/roles/{role_id}")

        assert response.status_code == status.HTTP_404_NOT_FOUND

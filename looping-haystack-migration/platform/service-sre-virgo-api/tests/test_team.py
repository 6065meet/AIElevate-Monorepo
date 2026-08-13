"""Tests for Team endpoints."""

import uuid
from unittest.mock import AsyncMock, patch

import pytest
from fastapi import status


@pytest.fixture
def team_data() -> dict:
    """Sample team data for testing."""
    from datetime import datetime, timezone
    
    return {
        "id": str(uuid.uuid4()),
        "name": "DevOps Team",
        "description": "Infrastructure and operations team",
        "created_at": datetime.now(timezone.utc).isoformat(),
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }


@pytest.mark.asyncio
async def test_create_team_success(client, team_data):
    """Test successful team creation."""
    with patch(
        "app.clients.virgo_data_client.VirgoDataClient.create_entity",
        new_callable=AsyncMock,
    ) as mock_create:
        mock_create.return_value = team_data

        response = client.post("/api/v1/teams", json=team_data)

        assert response.status_code == status.HTTP_201_CREATED
        assert response.json()["name"] == team_data["name"]
        # Check that create_entity was called with parsed Pydantic model
        mock_create.assert_called_once()
        call_args = mock_create.call_args[0]
        assert call_args[0] == "team"
        # The second arg will be the model_dump() output with proper types
        assert call_args[1]["name"] == team_data["name"]


@pytest.mark.asyncio
async def test_create_team_failure(client, team_data):
    """Test team creation failure."""
    with patch(
        "app.clients.virgo_data_client.VirgoDataClient.create_entity",
        new_callable=AsyncMock,
    ) as mock_create:
        mock_create.side_effect = Exception("Database error")

        response = client.post("/api/v1/teams", json=team_data)

        assert response.status_code == status.HTTP_500_INTERNAL_SERVER_ERROR
        assert "Failed to create team" in response.json()["detail"]


@pytest.mark.asyncio
async def test_get_team_success(client, team_data):
    """Test successful retrieval of a specific team."""
    team_id = team_data["id"]

    with patch(
        "app.clients.virgo_data_client.VirgoDataClient.get_entity",
        new_callable=AsyncMock,
    ) as mock_get:
        mock_get.return_value = team_data

        response = client.get(f"/api/v1/teams/{team_id}")

        assert response.status_code == status.HTTP_200_OK
        assert response.json()["id"] == team_id
        mock_get.assert_called_once_with("team", uuid.UUID(team_id))


@pytest.mark.asyncio
async def test_get_team_not_found(client):
    """Test retrieval of non-existent team."""
    team_id = str(uuid.uuid4())

    with patch(
        "app.clients.virgo_data_client.VirgoDataClient.get_entity",
        new_callable=AsyncMock,
    ) as mock_get:
        mock_get.return_value = None

        response = client.get(f"/api/v1/teams/{team_id}")

        assert response.status_code == status.HTTP_404_NOT_FOUND
        assert "not found" in response.json()["detail"]


@pytest.mark.asyncio
async def test_list_teams_success(client, team_data):
    """Test successful listing of teams."""
    with patch(
        "app.clients.virgo_data_client.VirgoDataClient.list_entities",
        new_callable=AsyncMock,
    ) as mock_list:
        mock_list.return_value = {"items": [team_data], "total": 1}

        response = client.get("/api/v1/teams")

        assert response.status_code == status.HTTP_200_OK
        data = response.json()
        assert len(data["items"]) == 1
        assert data["items"][0]["name"] == team_data["name"]


@pytest.mark.asyncio
async def test_list_teams_with_tenant_filter(client, team_data):
    """Test listing teams filtered by tenant_id."""
    tenant_id = str(uuid.uuid4())

    with patch(
        "app.clients.virgo_data_client.VirgoDataClient.list_entities",
        new_callable=AsyncMock,
    ) as mock_list:
        mock_list.return_value = {"items": [team_data], "total": 1}

        response = client.get(f"/api/v1/teams?tenant_id={tenant_id}")

        assert response.status_code == status.HTTP_200_OK
        mock_list.assert_called_once()
        call_args = mock_list.call_args
        # Filters is now at index [5] after entity_type, page, page_size,
        # sort_by, sort_order
        assert call_args[0][5]["tenant_id"] == tenant_id


@pytest.mark.asyncio
async def test_update_team_success(client, team_data):
    """Test successful team update."""
    team_id = team_data["id"]
    updated_data = {**team_data, "name": "Updated Team"}

    with patch(
        "app.clients.virgo_data_client.VirgoDataClient.update_entity",
        new_callable=AsyncMock,
    ) as mock_update:
        mock_update.return_value = updated_data

        response = client.put(f"/api/v1/teams/{team_id}", json=updated_data)

        assert response.status_code == status.HTTP_200_OK
        assert response.json()["name"] == "Updated Team"


@pytest.mark.asyncio
async def test_update_team_not_found(client, team_data):
    """Test updating non-existent team."""
    team_id = str(uuid.uuid4())

    with patch(
        "app.clients.virgo_data_client.VirgoDataClient.update_entity",
        new_callable=AsyncMock,
    ) as mock_update:
        mock_update.return_value = None

        response = client.put(f"/api/v1/teams/{team_id}", json=team_data)

        assert response.status_code == status.HTTP_404_NOT_FOUND


@pytest.mark.asyncio
async def test_delete_team_success(client, team_data):
    """Test successful team deletion."""
    team_id = team_data["id"]

    with patch(
        "app.clients.virgo_data_client.VirgoDataClient.delete_entity",
        new_callable=AsyncMock,
    ) as mock_delete:
        mock_delete.return_value = True

        response = client.delete(f"/api/v1/teams/{team_id}")

        assert response.status_code == status.HTTP_204_NO_CONTENT


@pytest.mark.asyncio
async def test_delete_team_not_found(client):
    """Test deletion of non-existent team."""
    team_id = str(uuid.uuid4())

    with patch(
        "app.clients.virgo_data_client.VirgoDataClient.delete_entity",
        new_callable=AsyncMock,
    ) as mock_delete:
        mock_delete.return_value = False

        response = client.delete(f"/api/v1/teams/{team_id}")

        assert response.status_code == status.HTTP_404_NOT_FOUND

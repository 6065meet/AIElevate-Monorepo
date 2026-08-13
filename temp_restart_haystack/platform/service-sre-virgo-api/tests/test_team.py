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

    with (
        patch(
            "app.clients.virgo_data_client.VirgoDataClient.get_entity",
            new_callable=AsyncMock,
            return_value=team_data,
        ),
        patch(
            "app.clients.virgo_data_client.VirgoDataClient.delete_entity",
            new_callable=AsyncMock,
        ) as mock_delete,
    ):
        mock_delete.return_value = True

        response = client.delete(f"/api/v1/teams/{team_id}")

        assert response.status_code == status.HTTP_204_NO_CONTENT


@pytest.mark.asyncio
async def test_delete_team_not_found(client):
    """Test deletion of non-existent team."""
    team_id = str(uuid.uuid4())

    with (
        patch(
            "app.clients.virgo_data_client.VirgoDataClient.get_entity",
            new_callable=AsyncMock,
            return_value={"id": team_id, "name": "SomeTeam"},
        ),
        patch(
            "app.clients.virgo_data_client.VirgoDataClient.delete_entity",
            new_callable=AsyncMock,
        ) as mock_delete,
    ):
        mock_delete.return_value = False

        response = client.delete(f"/api/v1/teams/{team_id}")

        assert response.status_code == status.HTTP_404_NOT_FOUND


# ---------------------------------------------------------------------------
# sync_team_users  (PUT /teams/{team_id}/users)
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_sync_team_users_success(client, team_data):
    """Test syncing user memberships for a team — add new, remove stale."""
    team_id = team_data["id"]
    user_id_keep = str(uuid.uuid4())
    user_id_add = str(uuid.uuid4())
    user_id_remove = str(uuid.uuid4())

    existing_memberships = {
        "items": [
            {"team_id": team_id, "user_id": user_id_keep, "is_manager": False},
            {"team_id": team_id, "user_id": user_id_remove, "is_manager": False},
        ],
        "total": 2,
    }
    updated_memberships = {
        "items": [
            {"team_id": team_id, "user_id": user_id_keep, "is_manager": False},
            {"team_id": team_id, "user_id": user_id_add, "is_manager": True},
        ],
        "total": 2,
    }

    with (
        patch(
            "app.clients.virgo_data_client.VirgoDataClient.get_entity",
            new_callable=AsyncMock,
            return_value=team_data,
        ),
        patch(
            "app.clients.virgo_data_client.VirgoDataClient.list_entities",
            new_callable=AsyncMock,
        ) as mock_list,
        patch(
            "app.clients.virgo_data_client.VirgoDataClient.create_entity",
            new_callable=AsyncMock,
        ) as mock_create,
        patch(
            "app.clients.virgo_data_client.VirgoDataClient.delete_team_membership",
            new_callable=AsyncMock,
        ) as mock_delete_membership,
    ):
        mock_list.side_effect = [existing_memberships, updated_memberships]
        mock_create.return_value = {
            "team_id": team_id,
            "user_id": user_id_add,
            "is_manager": True,
        }
        mock_delete_membership.return_value = True

        payload = {
            "user_memberships": [
                {"user_id": user_id_keep, "is_manager": False},
                {"user_id": user_id_add, "is_manager": True},
            ]
        }
        response = client.put(f"/api/v1/teams/{team_id}/users", json=payload)

        assert response.status_code == status.HTTP_200_OK
        assert len(response.json()) == 2
        mock_create.assert_called_once()
        create_args = mock_create.call_args[0]
        assert create_args[0] == "team_has_user"
        assert create_args[1]["is_manager"] is True
        mock_delete_membership.assert_called_once_with(
            uuid.UUID(team_id), uuid.UUID(user_id_remove)
        )


@pytest.mark.asyncio
async def test_sync_team_users_empty_clears_all(client, team_data):
    """Test that sending an empty list removes all memberships."""
    team_id = team_data["id"]
    user_id = str(uuid.uuid4())

    existing = {"items": [{"team_id": team_id, "user_id": user_id}], "total": 1}
    updated = {"items": [], "total": 0}

    with (
        patch(
            "app.clients.virgo_data_client.VirgoDataClient.get_entity",
            new_callable=AsyncMock,
            return_value=team_data,
        ),
        patch(
            "app.clients.virgo_data_client.VirgoDataClient.list_entities",
            new_callable=AsyncMock,
            side_effect=[existing, updated],
        ),
        patch(
            "app.clients.virgo_data_client.VirgoDataClient.delete_team_membership",
            new_callable=AsyncMock,
            return_value=True,
        ) as mock_delete,
    ):
        response = client.put(
            f"/api/v1/teams/{team_id}/users", json={"user_memberships": []}
        )

        assert response.status_code == status.HTTP_200_OK
        assert response.json() == []
        mock_delete.assert_called_once()


@pytest.mark.asyncio
async def test_sync_team_users_error(client, team_data):
    """Test that an unexpected error returns 500."""
    team_id = team_data["id"]

    with patch(
        "app.clients.virgo_data_client.VirgoDataClient.list_entities",
        new_callable=AsyncMock,
        side_effect=Exception("DB error"),
    ):
        response = client.put(
            f"/api/v1/teams/{team_id}/users", json={"user_memberships": []}
        )

        assert response.status_code == status.HTTP_500_INTERNAL_SERVER_ERROR
        assert "Failed to sync team users" in response.json()["detail"]


# ---------------------------------------------------------------------------
# sync_team_roles  (PUT /teams/{team_id}/roles)
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_sync_team_roles_success(client, team_data):
    """Test syncing role assignments for a team — add new, remove stale."""
    team_id = team_data["id"]
    role_id_keep = str(uuid.uuid4())
    role_id_add = str(uuid.uuid4())
    role_id_remove = str(uuid.uuid4())

    existing = {
        "items": [
            {"team_id": team_id, "role_id": role_id_keep},
            {"team_id": team_id, "role_id": role_id_remove},
        ],
        "total": 2,
    }
    updated = {
        "items": [
            {"team_id": team_id, "role_id": role_id_keep},
            {"team_id": team_id, "role_id": role_id_add},
        ],
        "total": 2,
    }

    with (
        patch(
            "app.clients.virgo_data_client.VirgoDataClient.list_entities",
            new_callable=AsyncMock,
        ) as mock_list,
        patch(
            "app.clients.virgo_data_client.VirgoDataClient.create_entity",
            new_callable=AsyncMock,
        ) as mock_create,
        patch(
            "app.clients.virgo_data_client.VirgoDataClient.delete_team_role_assignment",
            new_callable=AsyncMock,
        ) as mock_delete_role,
    ):
        mock_list.side_effect = [existing, updated]
        mock_create.return_value = {"team_id": team_id, "role_id": role_id_add}
        mock_delete_role.return_value = True

        payload = {"role_ids": [role_id_keep, role_id_add]}
        response = client.put(f"/api/v1/teams/{team_id}/roles", json=payload)

        assert response.status_code == status.HTTP_200_OK
        assert len(response.json()) == 2
        mock_create.assert_called_once()
        create_args = mock_create.call_args[0]
        assert create_args[0] == "team_has_role"
        mock_delete_role.assert_called_once_with(
            uuid.UUID(team_id), uuid.UUID(role_id_remove)
        )


@pytest.mark.asyncio
async def test_sync_team_roles_empty_clears_all(client, team_data):
    """Test that sending an empty role list removes all assignments."""
    team_id = team_data["id"]
    role_id = str(uuid.uuid4())

    existing = {"items": [{"team_id": team_id, "role_id": role_id}], "total": 1}
    updated = {"items": [], "total": 0}

    with (
        patch(
            "app.clients.virgo_data_client.VirgoDataClient.list_entities",
            new_callable=AsyncMock,
            side_effect=[existing, updated],
        ),
        patch(
            "app.clients.virgo_data_client.VirgoDataClient.delete_team_role_assignment",
            new_callable=AsyncMock,
            return_value=True,
        ) as mock_delete,
    ):
        response = client.put(f"/api/v1/teams/{team_id}/roles", json={"role_ids": []})

        assert response.status_code == status.HTTP_200_OK
        assert response.json() == []
        mock_delete.assert_called_once()


@pytest.mark.asyncio
async def test_sync_team_roles_error(client, team_data):
    """Test that an unexpected error returns 500."""
    team_id = team_data["id"]

    with patch(
        "app.clients.virgo_data_client.VirgoDataClient.list_entities",
        new_callable=AsyncMock,
        side_effect=Exception("DB error"),
    ):
        response = client.put(f"/api/v1/teams/{team_id}/roles", json={"role_ids": []})

        assert response.status_code == status.HTTP_500_INTERNAL_SERVER_ERROR
        assert "Failed to sync team roles" in response.json()["detail"]

"""Tests for Customer endpoints (contacts and enterprises)."""

import uuid
from unittest.mock import AsyncMock, patch

import pytest
from fastapi import status


@pytest.fixture
def contact_data() -> dict:
    """Sample customer contact data for testing."""
    from datetime import datetime, timezone
    
    return {
        "id": str(uuid.uuid4()),
        "customer_enterprise_id": str(uuid.uuid4()),
        "first_name": "John",
        "middle_name": None,
        "last_name": "Doe",
        "email": "john.doe@example.com",
        "created_at": datetime.now(timezone.utc).isoformat(),
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }


@pytest.fixture
def enterprise_data() -> dict:
    """Sample customer enterprise data for testing."""
    from datetime import datetime, timezone
    
    return {
        "id": str(uuid.uuid4()),
        "name": "Acme Corporation",
        "crm_external_ref": "SF-12345",
        "created_at": datetime.now(timezone.utc).isoformat(),
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }


# Customer Contact Tests


@pytest.mark.asyncio
async def test_create_contact_success(client, contact_data):
    """Test successful customer contact creation."""
    with patch(
        "app.clients.virgo_data_client.VirgoDataClient.list_entities",
        new_callable=AsyncMock,
    ) as mock_list, patch(
        "app.clients.virgo_data_client.VirgoDataClient.create_entity",
        new_callable=AsyncMock,
    ) as mock_create:
        mock_list.return_value = {"items": []}
        mock_create.return_value = contact_data

        response = client.post("/api/v1/customers/contacts", json=contact_data)

        assert response.status_code == status.HTTP_201_CREATED
        assert response.json()["email"] == contact_data["email"]
        # Check that create_entity was called with customer_contact
        mock_create.assert_called_once()
        call_args = mock_create.call_args[0]
        assert call_args[0] == "customer_contact"
        assert call_args[1]["email"] == contact_data["email"]


@pytest.mark.asyncio
async def test_create_contact_failure(client, contact_data):
    """Test customer contact creation failure."""
    with patch(
        "app.clients.virgo_data_client.VirgoDataClient.list_entities",
        new_callable=AsyncMock,
    ) as mock_list, patch(
        "app.clients.virgo_data_client.VirgoDataClient.create_entity",
        new_callable=AsyncMock,
    ) as mock_create:
        mock_list.return_value = {"items": []}
        mock_create.side_effect = Exception("Database error")

        response = client.post("/api/v1/customers/contacts", json=contact_data)

        assert response.status_code == status.HTTP_500_INTERNAL_SERVER_ERROR
        assert "Failed to create customer contact" in response.json()["detail"]


@pytest.mark.asyncio
async def test_get_contact_success(client, contact_data):
    """Test successful retrieval of a customer contact."""
    contact_id = contact_data["id"]

    with patch(
        "app.clients.virgo_data_client.VirgoDataClient.get_entity",
        new_callable=AsyncMock,
    ) as mock_get:
        mock_get.return_value = contact_data

        response = client.get(f"/api/v1/customers/contacts/{contact_id}")

        assert response.status_code == status.HTTP_200_OK
        assert response.json()["id"] == contact_id
        mock_get.assert_called_once_with(
            "customer_contact", uuid.UUID(contact_id)
        )


@pytest.mark.asyncio
async def test_get_contact_not_found(client):
    """Test retrieval of non-existent customer contact."""
    contact_id = str(uuid.uuid4())

    with patch(
        "app.clients.virgo_data_client.VirgoDataClient.get_entity",
        new_callable=AsyncMock,
    ) as mock_get:
        mock_get.return_value = None

        response = client.get(f"/api/v1/customers/contacts/{contact_id}")

        assert response.status_code == status.HTTP_404_NOT_FOUND
        assert "not found" in response.json()["detail"]


@pytest.mark.asyncio
async def test_list_contacts_success(client, contact_data):
    """Test successful listing of customer contacts."""
    with patch(
        "app.clients.virgo_data_client.VirgoDataClient.list_entities",
        new_callable=AsyncMock,
    ) as mock_list:
        mock_list.return_value = {"items": [contact_data], "total": 1}

        response = client.get("/api/v1/customers/contacts")

        assert response.status_code == status.HTTP_200_OK
        data = response.json()
        assert len(data["items"]) == 1
        assert data["items"][0]["email"] == contact_data["email"]


@pytest.mark.asyncio
async def test_list_contacts_with_pagination(client, contact_data):
    """Test listing contacts with pagination."""
    with patch(
        "app.clients.virgo_data_client.VirgoDataClient.list_entities",
        new_callable=AsyncMock,
    ) as mock_list:
        mock_list.return_value = {"items": [contact_data], "total": 1}

        response = client.get("/api/v1/customers/contacts?page=2&page_size=20")

        assert response.status_code == status.HTTP_200_OK
        call_args = mock_list.call_args
        assert call_args[0][1] == 2  # page
        assert call_args[0][2] == 20  # page_size


@pytest.mark.asyncio
async def test_update_contact_success(client, contact_data):
    """Test successful customer contact update."""
    contact_id = contact_data["id"]
    updated_data = {**contact_data, "email": "updated@example.com"}

    with patch(
        "app.clients.virgo_data_client.VirgoDataClient.update_entity",
        new_callable=AsyncMock,
    ) as mock_update:
        mock_update.return_value = updated_data

        response = client.put(
            f"/api/v1/customers/contacts/{contact_id}", json=updated_data
        )

        assert response.status_code == status.HTTP_200_OK
        assert response.json()["email"] == "updated@example.com"


@pytest.mark.asyncio
async def test_update_contact_not_found(client, contact_data):
    """Test updating non-existent customer contact."""
    contact_id = str(uuid.uuid4())

    with patch(
        "app.clients.virgo_data_client.VirgoDataClient.update_entity",
        new_callable=AsyncMock,
    ) as mock_update:
        mock_update.return_value = None

        response = client.put(
            f"/api/v1/customers/contacts/{contact_id}", json=contact_data
        )

        assert response.status_code == status.HTTP_404_NOT_FOUND


@pytest.mark.asyncio
async def test_delete_contact_success(client, contact_data):
    """Test successful customer contact deletion."""
    contact_id = contact_data["id"]

    with patch(
        "app.clients.virgo_data_client.VirgoDataClient.delete_entity",
        new_callable=AsyncMock,
    ) as mock_delete:
        mock_delete.return_value = True

        response = client.delete(f"/api/v1/customers/contacts/{contact_id}")

        assert response.status_code == status.HTTP_204_NO_CONTENT


@pytest.mark.asyncio
async def test_delete_contact_not_found(client):
    """Test deletion of non-existent customer contact."""
    contact_id = str(uuid.uuid4())

    with patch(
        "app.clients.virgo_data_client.VirgoDataClient.delete_entity",
        new_callable=AsyncMock,
    ) as mock_delete:
        mock_delete.return_value = False

        response = client.delete(f"/api/v1/customers/contacts/{contact_id}")

        assert response.status_code == status.HTTP_404_NOT_FOUND


# Customer Enterprise Tests


@pytest.mark.asyncio
async def test_create_enterprise_success(client, enterprise_data):
    """Test successful customer enterprise creation."""
    with patch(
        "app.clients.virgo_data_client.VirgoDataClient.list_entities",
        new_callable=AsyncMock,
    ) as mock_list, patch(
        "app.clients.virgo_data_client.VirgoDataClient.create_entity",
        new_callable=AsyncMock,
    ) as mock_create:
        mock_list.return_value = {"items": []}
        mock_create.return_value = enterprise_data

        response = client.post(
            "/api/v1/customers/enterprises", json=enterprise_data
        )

        assert response.status_code == status.HTTP_201_CREATED
        assert response.json()["name"] == enterprise_data["name"]
        # Check that create_entity was called with customer_enterprise
        mock_create.assert_called_once()
        call_args = mock_create.call_args[0]
        assert call_args[0] == "customer_enterprise"
        assert call_args[1]["name"] == enterprise_data["name"]


@pytest.mark.asyncio
async def test_create_enterprise_failure(client, enterprise_data):
    """Test customer enterprise creation failure."""
    with patch(
        "app.clients.virgo_data_client.VirgoDataClient.list_entities",
        new_callable=AsyncMock,
    ) as mock_list, patch(
        "app.clients.virgo_data_client.VirgoDataClient.create_entity",
        new_callable=AsyncMock,
    ) as mock_create:
        mock_list.return_value = {"items": []}
        mock_create.side_effect = Exception("Database error")

        response = client.post(
            "/api/v1/customers/enterprises", json=enterprise_data
        )

        assert response.status_code == status.HTTP_500_INTERNAL_SERVER_ERROR
        assert "Failed to create customer enterprise" in response.json()[
            "detail"
        ]


@pytest.mark.asyncio
async def test_get_enterprise_success(client, enterprise_data):
    """Test successful retrieval of a customer enterprise."""
    enterprise_id = enterprise_data["id"]

    with patch(
        "app.clients.virgo_data_client.VirgoDataClient.get_entity",
        new_callable=AsyncMock,
    ) as mock_get:
        mock_get.return_value = enterprise_data

        response = client.get(f"/api/v1/customers/enterprises/{enterprise_id}")

        assert response.status_code == status.HTTP_200_OK
        assert response.json()["id"] == enterprise_id
        mock_get.assert_called_once_with(
            "customer_enterprise", uuid.UUID(enterprise_id)
        )


@pytest.mark.asyncio
async def test_get_enterprise_not_found(client):
    """Test retrieval of non-existent customer enterprise."""
    enterprise_id = str(uuid.uuid4())

    with patch(
        "app.clients.virgo_data_client.VirgoDataClient.get_entity",
        new_callable=AsyncMock,
    ) as mock_get:
        mock_get.return_value = None

        response = client.get(f"/api/v1/customers/enterprises/{enterprise_id}")

        assert response.status_code == status.HTTP_404_NOT_FOUND
        assert "not found" in response.json()["detail"]


@pytest.mark.asyncio
async def test_list_enterprises_success(client, enterprise_data):
    """Test successful listing of customer enterprises."""
    with patch(
        "app.clients.virgo_data_client.VirgoDataClient.list_entities",
        new_callable=AsyncMock,
    ) as mock_list:
        mock_list.return_value = {"items": [enterprise_data], "total": 1}

        response = client.get("/api/v1/customers/enterprises")

        assert response.status_code == status.HTTP_200_OK
        data = response.json()
        assert len(data["items"]) == 1
        assert data["items"][0]["name"] == enterprise_data["name"]


@pytest.mark.asyncio
async def test_list_enterprises_with_pagination(client, enterprise_data):
    """Test listing enterprises with pagination."""
    with patch(
        "app.clients.virgo_data_client.VirgoDataClient.list_entities",
        new_callable=AsyncMock,
    ) as mock_list:
        mock_list.return_value = {"items": [enterprise_data], "total": 1}

        response = client.get("/api/v1/customers/enterprises?page=1&page_size=10")

        assert response.status_code == status.HTTP_200_OK
        call_args = mock_list.call_args
        assert call_args[0][1] == 1  # page
        assert call_args[0][2] == 10  # page_size


@pytest.mark.asyncio
async def test_update_enterprise_success(client, enterprise_data):
    """Test successful customer enterprise update."""
    enterprise_id = enterprise_data["id"]
    updated_data = {**enterprise_data, "name": "Updated Corp"}

    with patch(
        "app.clients.virgo_data_client.VirgoDataClient.update_entity",
        new_callable=AsyncMock,
    ) as mock_update:
        mock_update.return_value = updated_data

        response = client.put(
            f"/api/v1/customers/enterprises/{enterprise_id}",
            json=updated_data,
        )

        assert response.status_code == status.HTTP_200_OK
        assert response.json()["name"] == "Updated Corp"


@pytest.mark.asyncio
async def test_update_enterprise_not_found(client, enterprise_data):
    """Test updating non-existent customer enterprise."""
    enterprise_id = str(uuid.uuid4())

    with patch(
        "app.clients.virgo_data_client.VirgoDataClient.update_entity",
        new_callable=AsyncMock,
    ) as mock_update:
        mock_update.return_value = None

        response = client.put(
            f"/api/v1/customers/enterprises/{enterprise_id}",
            json=enterprise_data,
        )

        assert response.status_code == status.HTTP_404_NOT_FOUND


@pytest.mark.asyncio
async def test_delete_enterprise_success(client, enterprise_data):
    """Test successful customer enterprise deletion."""
    enterprise_id = enterprise_data["id"]

    with patch(
        "app.clients.virgo_data_client.VirgoDataClient.delete_entity",
        new_callable=AsyncMock,
    ) as mock_delete:
        mock_delete.return_value = True

        response = client.delete(
            f"/api/v1/customers/enterprises/{enterprise_id}"
        )

        assert response.status_code == status.HTTP_204_NO_CONTENT


@pytest.mark.asyncio
async def test_delete_enterprise_not_found(client):
    """Test deletion of non-existent customer enterprise."""
    enterprise_id = str(uuid.uuid4())

    with patch(
        "app.clients.virgo_data_client.VirgoDataClient.delete_entity",
        new_callable=AsyncMock,
    ) as mock_delete:
        mock_delete.return_value = False

        response = client.delete(
            f"/api/v1/customers/enterprises/{enterprise_id}"
        )

        assert response.status_code == status.HTTP_404_NOT_FOUND

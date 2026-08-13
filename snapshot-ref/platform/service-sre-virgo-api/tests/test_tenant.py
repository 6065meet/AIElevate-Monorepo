"""Tests for Tenant endpoints with workflow."""

import uuid
from unittest.mock import AsyncMock, patch

import pytest
from fastapi import status


@pytest.fixture
def tenant_data() -> dict:
    """Sample tenant data for testing."""
    from datetime import datetime, timezone
    
    return {
        "id": str(uuid.uuid4()),
        "name": "Test Tenant",
        "platform_id": "test-platform-001",
        "environment": "Development",
        "description": "Test tenant description",
        "tenant_type": "Customer",
        "status": "Under Construction",
        "expiration_date": None,
        "salesforce_opportunity": None,
        "enterprise_id": str(uuid.uuid4()),
        "virgo_user_owner_user_id": None,
        "customer_contact_tenant_admin_contact_id": None,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }


@pytest.mark.asyncio
async def test_create_tenant_success(client, tenant_data):
    """Test successful tenant creation with email notification."""
    with (
        patch(
            "app.clients.virgo_data_client.VirgoDataClient.create_entity",
            new_callable=AsyncMock,
        ) as mock_create,
        patch(
            "app.services.email_service.EmailService.send_tenant_creation_notification",
            new_callable=AsyncMock,
        ),
    ):
        mock_create.return_value = tenant_data

        response = client.post("/api/v1/tenants", json=tenant_data)

        assert response.status_code == status.HTTP_201_CREATED
        assert response.json()["name"] == tenant_data["name"]
        assert response.json()["status"] == "Under Construction"
        mock_create.assert_called_once()


@pytest.mark.asyncio
async def test_create_tenant_failure(client, tenant_data):
    """Test tenant creation failure."""
    with patch(
        "app.clients.virgo_data_client.VirgoDataClient.create_entity",
        new_callable=AsyncMock,
    ) as mock_create:
        mock_create.side_effect = Exception("Database error")

        response = client.post("/api/v1/tenants", json=tenant_data)

        assert response.status_code == status.HTTP_500_INTERNAL_SERVER_ERROR
        assert "Failed to create tenant" in response.json()["detail"]


@pytest.mark.asyncio
async def test_get_tenant_success(client, tenant_data):
    """Test successful retrieval of a specific tenant."""
    tenant_id = tenant_data["id"]

    with patch(
        "app.clients.virgo_data_client.VirgoDataClient.get_entity",
        new_callable=AsyncMock,
    ) as mock_get:
        mock_get.return_value = tenant_data

        response = client.get(f"/api/v1/tenants/{tenant_id}")

        assert response.status_code == status.HTTP_200_OK
        assert response.json()["id"] == tenant_id
        mock_get.assert_called_once_with("tenant", uuid.UUID(tenant_id))


@pytest.mark.asyncio
async def test_get_tenant_not_found(client):
    """Test retrieval of non-existent tenant."""
    tenant_id = str(uuid.uuid4())

    with patch(
        "app.clients.virgo_data_client.VirgoDataClient.get_entity",
        new_callable=AsyncMock,
    ) as mock_get:
        mock_get.return_value = None

        response = client.get(f"/api/v1/tenants/{tenant_id}")

        assert response.status_code == status.HTTP_404_NOT_FOUND
        assert "not found" in response.json()["detail"]


@pytest.mark.asyncio
async def test_list_tenants_success(client, tenant_data):
    """Test successful listing of tenants."""
    with patch(
        "app.clients.virgo_data_client.VirgoDataClient.list_entities",
        new_callable=AsyncMock,
    ) as mock_list:
        mock_list.return_value = {"items": [tenant_data], "total": 1}

        response = client.get("/api/v1/tenants")

        assert response.status_code == status.HTTP_200_OK
        data = response.json()
        assert len(data["items"]) == 1
        assert data["items"][0]["name"] == tenant_data["name"]


@pytest.mark.asyncio
async def test_list_tenants_with_status_filter(client, tenant_data):
    """Test listing tenants filtered by status."""
    with patch(
        "app.clients.virgo_data_client.VirgoDataClient.list_entities",
        new_callable=AsyncMock,
    ) as mock_list:
        mock_list.return_value = {"items": [tenant_data], "total": 1}

        response = client.get("/api/v1/tenants?status=Active")

        assert response.status_code == status.HTTP_200_OK
        call_args = mock_list.call_args
        # Filters is now at index [5] after entity_type, page, page_size,
        # sort_by, sort_order
        assert call_args[0][5]["status"] == "Active"


@pytest.mark.asyncio
async def test_list_tenants_with_environment_filter(client, tenant_data):
    """Test listing tenants filtered by environment."""
    with patch(
        "app.clients.virgo_data_client.VirgoDataClient.list_entities",
        new_callable=AsyncMock,
    ) as mock_list:
        mock_list.return_value = {"items": [tenant_data], "total": 1}

        response = client.get("/api/v1/tenants?environment=Production")

        assert response.status_code == status.HTTP_200_OK
        call_args = mock_list.call_args
        # Filters is now at index [5] after entity_type, page, page_size,
        # sort_by, sort_order
        assert call_args[0][5]["environment"] == "Production"


@pytest.mark.asyncio
async def test_update_tenant_success(client, tenant_data):
    """Test successful tenant update."""
    tenant_id = tenant_data["id"]
    updated_data = {**tenant_data, "name": "Updated Tenant"}

    with (
        patch(
            "app.clients.virgo_data_client.VirgoDataClient.get_entity",
            new_callable=AsyncMock,
        ) as mock_get,
        patch(
            "app.clients.virgo_data_client.VirgoDataClient.update_entity",
            new_callable=AsyncMock,
        ) as mock_update,
    ):
        mock_get.return_value = tenant_data
        mock_update.return_value = updated_data

        response = client.put(f"/api/v1/tenants/{tenant_id}", json=updated_data)

        assert response.status_code == status.HTTP_200_OK
        assert response.json()["name"] == "Updated Tenant"


@pytest.mark.asyncio
async def test_update_tenant_not_found(client, tenant_data):
    """Test updating non-existent tenant."""
    tenant_id = str(uuid.uuid4())

    with (
        patch(
            "app.clients.virgo_data_client.VirgoDataClient.get_entity",
            new_callable=AsyncMock,
        ) as mock_get,
        patch(
            "app.clients.virgo_data_client.VirgoDataClient.update_entity",
            new_callable=AsyncMock,
        ) as mock_update,
    ):
        mock_get.return_value = tenant_data
        mock_update.return_value = None

        response = client.put(f"/api/v1/tenants/{tenant_id}", json=tenant_data)

        assert response.status_code == status.HTTP_404_NOT_FOUND


@pytest.mark.asyncio
async def test_delete_tenant_success(client, tenant_data):
    """Test successful tenant deletion."""
    tenant_id = tenant_data["id"]

    with patch(
        "app.clients.virgo_data_client.VirgoDataClient.delete_entity",
        new_callable=AsyncMock,
    ) as mock_delete:
        mock_delete.return_value = True

        response = client.delete(f"/api/v1/tenants/{tenant_id}")

        assert response.status_code == status.HTTP_204_NO_CONTENT


@pytest.mark.asyncio
async def test_delete_tenant_not_found(client):
    """Test deletion of non-existent tenant."""
    tenant_id = str(uuid.uuid4())

    with patch(
        "app.clients.virgo_data_client.VirgoDataClient.delete_entity",
        new_callable=AsyncMock,
    ) as mock_delete:
        mock_delete.return_value = False

        response = client.delete(f"/api/v1/tenants/{tenant_id}")

        assert response.status_code == status.HTTP_404_NOT_FOUND


# ---------------------------------------------------------------------------
# Wizard-complete endpoint tests
# ---------------------------------------------------------------------------

def _make_wizard_payload(**overrides) -> dict:
    """Return a minimal valid wizard-complete payload."""
    product_uuid = str(uuid.uuid4())
    payload = {
        "name": "Acme Platform",
        "platform_id": "acme-platform-rr",
        "platform_dns": "acme-platform",
        "description": "Created via wizard",
        "environment": "Development",
        "tenant_type": "Customer",
        "enterprise_id": None,
        "virgo_user_owner_user_id": None,
        "customer_contact_tenant_admin_contact_id": None,
        "license": {
            "product_id": product_uuid,
            "volume": 10,
            "start_date": "2026-01-01",
            "end_date": "2026-12-31",
        },
    }
    payload.update(overrides)
    return payload


def _mock_create_side_effect(tenant_result: dict, license_result: dict):
    """Return a side_effect list for two sequential create_entity calls."""
    return [tenant_result, license_result]


@pytest.mark.asyncio
async def test_wizard_complete_forwards_owner_and_contact(client):
    """Wizard-complete passes owner and contact UUIDs to create_entity."""
    owner_id = str(uuid.uuid4())
    contact_id = str(uuid.uuid4())
    enterprise_id = str(uuid.uuid4())
    tenant_id = str(uuid.uuid4())
    license_id = str(uuid.uuid4())

    tenant_result = {"id": tenant_id, "name": "Acme Platform", "status": "Requested"}
    license_result = {"id": license_id}

    payload = _make_wizard_payload(
        enterprise_id=enterprise_id,
        virgo_user_owner_user_id=owner_id,
        customer_contact_tenant_admin_contact_id=contact_id,
    )

    with (
        patch(
            "app.clients.virgo_data_client.VirgoDataClient.create_entity",
            new_callable=AsyncMock,
        ) as mock_create,
        patch(
            "app.services.email_service.EmailService.send_tenant_creation_notification",
            new_callable=AsyncMock,
        ),
    ):
        mock_create.side_effect = _mock_create_side_effect(
            tenant_result, license_result
        )

        response = client.post("/api/v1/tenants/wizard-complete", json=payload)

        assert response.status_code == status.HTTP_201_CREATED
        assert response.json()["tenant_id"] == tenant_id
        assert response.json()["tenant_created"] is True

        # First call must be the tenant creation — verify both fields are forwarded
        first_call_args = mock_create.call_args_list[0]
        tenant_dict_sent = first_call_args[0][1]  # positional arg index 1
        assert tenant_dict_sent["virgo_user_owner_user_id"] == owner_id
        assert (
            tenant_dict_sent["customer_contact_tenant_admin_contact_id"] == contact_id
        )
        assert tenant_dict_sent["enterprise_id"] == enterprise_id


@pytest.mark.asyncio
async def test_wizard_complete_with_null_owner_and_contact(client):
    """Wizard-complete succeeds when owner and contact are omitted (None)."""
    tenant_id = str(uuid.uuid4())
    license_id = str(uuid.uuid4())

    tenant_result = {"id": tenant_id, "name": "Acme Platform", "status": "Requested"}
    license_result = {"id": license_id}

    payload = _make_wizard_payload()  # virgo_user_owner_user_id/contact default None

    with (
        patch(
            "app.clients.virgo_data_client.VirgoDataClient.create_entity",
            new_callable=AsyncMock,
        ) as mock_create,
        patch(
            "app.services.email_service.EmailService.send_tenant_creation_notification",
            new_callable=AsyncMock,
        ),
    ):
        mock_create.side_effect = _mock_create_side_effect(
            tenant_result, license_result
        )

        response = client.post("/api/v1/tenants/wizard-complete", json=payload)

        assert response.status_code == status.HTTP_201_CREATED

        first_call_args = mock_create.call_args_list[0]
        tenant_dict_sent = first_call_args[0][1]
        assert tenant_dict_sent["virgo_user_owner_user_id"] is None
        assert tenant_dict_sent["customer_contact_tenant_admin_contact_id"] is None


@pytest.mark.asyncio
async def test_wizard_complete_fields_absent_from_payload_default_to_null(client):
    """Fields not present in the JSON request default to None in tenant_dict."""
    tenant_id = str(uuid.uuid4())
    license_id = str(uuid.uuid4())

    tenant_result = {"id": tenant_id, "name": "Acme Platform", "status": "Requested"}
    license_result = {"id": license_id}

    # Build a payload that omits the two optional fields entirely
    payload = _make_wizard_payload()
    del payload["virgo_user_owner_user_id"]
    del payload["customer_contact_tenant_admin_contact_id"]

    with (
        patch(
            "app.clients.virgo_data_client.VirgoDataClient.create_entity",
            new_callable=AsyncMock,
        ) as mock_create,
        patch(
            "app.services.email_service.EmailService.send_tenant_creation_notification",
            new_callable=AsyncMock,
        ),
    ):
        mock_create.side_effect = _mock_create_side_effect(
            tenant_result, license_result
        )

        response = client.post("/api/v1/tenants/wizard-complete", json=payload)

        assert response.status_code == status.HTTP_201_CREATED

        first_call_args = mock_create.call_args_list[0]
        tenant_dict_sent = first_call_args[0][1]
        assert tenant_dict_sent["virgo_user_owner_user_id"] is None
        assert tenant_dict_sent["customer_contact_tenant_admin_contact_id"] is None

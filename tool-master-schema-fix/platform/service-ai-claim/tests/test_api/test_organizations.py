"""Tests for the organizations API endpoints."""

from unittest.mock import AsyncMock, patch

import pytest
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


@pytest.mark.asyncio
async def test_delete_organization_endpoint_success():
    """Test successful organization data deletion via API."""
    with patch(
        "app.api.v1.endpoints.organizations.organizations_manager.delete_organization_data",
        new_callable=AsyncMock,
    ) as mock_delete:
        mock_delete.return_value = {
            "claims": {"success": True, "deleted": 1},
            "claim_processing": {"success": True, "deleted": 2},
            "master_schema": {"success": True, "deleted": 3},
            "executions": {"success": True, "deleted": 4},
            "execution_steps": {"success": True, "deleted": 5},
        }

        response = client.delete("/api/v1/organizations/org-123")

        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "success"
        assert data["org_id"] == "org-123"
        assert data["results"]["claims"]["deleted"] == 1
        assert "Successfully cleaned up" in data["message"]


@pytest.mark.asyncio
async def test_delete_organization_endpoint_failure():
    """Test API response when cleanup fails."""
    with patch(
        "app.api.v1.endpoints.organizations.organizations_manager.delete_organization_data",
        new_callable=AsyncMock,
    ) as mock_delete:
        mock_delete.side_effect = Exception("Internal Error")

        response = client.delete("/api/v1/organizations/org-123")

        assert response.status_code == 500
        data = response.json()
        assert "unexpected error occurred" in data["detail"]


@pytest.mark.asyncio
async def test_delete_organization_endpoint_unexpected_error():
    """Test API response when an unexpected error occurs."""
    with patch(
        "app.api.v1.endpoints.organizations.organizations_manager.delete_organization_data",
        new_callable=AsyncMock,
    ) as mock_delete:
        mock_delete.side_effect = Exception("Unexpected failure")

        response = client.delete("/api/v1/organizations/org-123")

        assert response.status_code == 500
        data = response.json()
        assert "unexpected error occurred" in data["detail"]


@pytest.mark.asyncio
async def test_delete_organization_endpoint_no_data():
    """Test API response when organization has no data to delete (200)."""
    with patch(
        "app.api.v1.endpoints.organizations.organizations_manager.delete_organization_data",
        new_callable=AsyncMock,
    ) as mock_delete:
        mock_delete.return_value = {
            "claims": {"success": True, "deleted": 0},
            "claim_processing": {"success": True, "deleted": 0},
            "master_schema": {"success": True, "deleted": 0},
            "executions": {"success": True, "deleted": 0},
            "execution_steps": {"success": True, "deleted": 0},
        }

        response = client.delete("/api/v1/organizations/org-123")

        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "success"
        assert "Successfully cleaned up" in data["message"]

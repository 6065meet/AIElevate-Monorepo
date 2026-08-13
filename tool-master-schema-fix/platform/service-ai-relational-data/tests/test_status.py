"""Test health check endpoints."""

import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_health_check(async_client: AsyncClient):
    """Test health check endpoint is accessible without auth."""
    response = await async_client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert "status" in data
    assert data["service"] == "service-ai-relational-data"


@pytest.mark.asyncio
async def test_root_endpoint(async_client: AsyncClient):
    """Test root endpoint."""
    response = await async_client.get("/")
    assert response.status_code == 200
    data = response.json()
    assert data["service"] == "Relational Data Service"
    assert "docs" in data


@pytest.mark.asyncio
async def test_detailed_status(async_client: AsyncClient):
    """Detailed status is gated when PostgreSQL is not connected."""
    response = await async_client.get("/api/v1/status")
    assert response.status_code == 503
    data = response.json()
    assert data["status"] == "setup"
    assert "PostgreSQL not configured" in data["detail"]

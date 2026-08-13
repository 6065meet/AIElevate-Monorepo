"""Test API key authentication."""

import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_api_requires_key(async_client: AsyncClient):
    """Test that API endpoints require authentication."""
    # This will return 503 during bootstrap, or 401 if bootstrap complete
    response = await async_client.get("/api/v1/status")
    assert response.status_code in [401, 503]


@pytest.mark.asyncio
async def test_valid_api_key(async_client: AsyncClient, api_key: str):
    """Test that valid API key grants access."""
    response = await async_client.get(
        "/api/v1/status", headers={"X-API-Key": api_key}
    )
    # Either 200 or 503 (if bootstrap not complete)
    assert response.status_code in [200, 503]


@pytest.mark.asyncio
async def test_invalid_api_key(async_client: AsyncClient):
    """Test that invalid API key is rejected."""
    response = await async_client.get(
        "/api/v1/status", headers={"X-API-Key": "invalid-key"}
    )
    # Either 403 or 503 (if bootstrap not complete)
    assert response.status_code in [403, 503]


@pytest.mark.asyncio
async def test_health_no_auth_required(async_client: AsyncClient):
    """Test that health endpoint doesn't require auth."""
    response = await async_client.get("/health")
    assert response.status_code == 200


@pytest.mark.asyncio
async def test_docs_no_auth_required(async_client: AsyncClient):
    """Test that docs endpoint doesn't require auth."""
    response = await async_client.get("/docs")
    assert response.status_code == 200

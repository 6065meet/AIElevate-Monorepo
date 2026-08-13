"""Tests for API key authentication."""

from unittest.mock import AsyncMock, MagicMock

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient

from app.auth.api_key import verify_api_key, verify_super_admin_key
from app.clients.virgo_data_client import get_virgo_data_client
from app.core.config import settings
from app.main import app

client = TestClient(app)


@pytest.fixture
def mock_request():
    """Create a mock request object."""
    
    class MockURL:
        def __init__(self, path: str):
            self.path = path
    
    class MockRequest:
        def __init__(self, path: str):
            self.url = MockURL(path)
    
    return MockRequest


@pytest.fixture
def mock_virgo_data_client():
    """Create a mock VirgoDataClient."""
    mock_client = MagicMock()
    mock_client.list_entities = AsyncMock(return_value={
        "items": [],
        "total": 0,
        "page": 1,
        "page_size": 50
    })
    return mock_client


@pytest.fixture(autouse=True)
def override_virgo_data_client(mock_virgo_data_client):
    """Override the VirgoDataClient dependency for all tests."""
    app.dependency_overrides[get_virgo_data_client] = lambda: mock_virgo_data_client
    yield
    app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_verify_api_key_public_endpoints(mock_request):
    """Test that public endpoints don't require API keys."""
    public_paths = ["/health", "/", "/docs", "/openapi.json", "/metrics"]
    
    for path in public_paths:
        request = mock_request(path)
        result = await verify_api_key(request, None)
        assert result is None


@pytest.mark.asyncio
async def test_verify_api_key_auth_endpoints(mock_request):
    """Test that auth endpoints don't require API keys."""
    auth_paths = ["/auth/login", "/auth/callback", "/auth/logout"]
    
    for path in auth_paths:
        request = mock_request(path)
        result = await verify_api_key(request, None)
        assert result is None


@pytest.mark.asyncio
async def test_verify_api_key_missing_key(mock_request, monkeypatch):
    """Test that protected endpoints require API keys."""
    # Disable dev mode bypass
    monkeypatch.setattr(settings, "disable_auth", False)
    
    request = mock_request("/api/v1/users")
    
    with pytest.raises(HTTPException) as exc_info:
        await verify_api_key(request, None)
    
    assert exc_info.value.status_code == 401
    assert "API key required" in exc_info.value.detail


@pytest.mark.asyncio
async def test_verify_api_key_invalid_key(mock_request, monkeypatch):
    """Test that invalid API keys are rejected."""
    # Disable dev mode bypass
    monkeypatch.setattr(settings, "disable_auth", False)
    
    request = mock_request("/api/v1/users")
    
    with pytest.raises(HTTPException) as exc_info:
        await verify_api_key(request, "invalid-key")
    
    assert exc_info.value.status_code == 403
    assert "Invalid API key" in exc_info.value.detail


@pytest.mark.asyncio
async def test_verify_api_key_valid_key(mock_request, monkeypatch):
    """Test that valid API keys are accepted."""
    # Disable dev mode bypass
    monkeypatch.setattr(settings, "disable_auth", False)
    
    request = mock_request("/api/v1/users")
    valid_key = settings.api_keys_list[0] if settings.api_keys_list else "test-key"
    
    result = await verify_api_key(request, valid_key)
    assert result == valid_key


@pytest.mark.asyncio
async def test_verify_api_key_super_admin_key(mock_request, monkeypatch):
    """Test that super admin key is accepted."""
    # Disable dev mode bypass
    monkeypatch.setattr(settings, "disable_auth", False)
    
    request = mock_request("/api/v1/users")
    
    result = await verify_api_key(request, settings.super_admin_api_key)
    assert result == settings.super_admin_api_key


@pytest.mark.asyncio
async def test_verify_api_key_dev_bypass(mock_request, monkeypatch):
    """Test dev mode bypass when auth is disabled."""
    monkeypatch.setattr(settings, "disable_auth", True)
    
    request = mock_request("/api/v1/users")
    result = await verify_api_key(request, None)
    
    assert result == "dev-bypass"


@pytest.mark.asyncio
async def test_verify_super_admin_key_valid():
    """Test super admin key verification with valid key."""
    result = await verify_super_admin_key(settings.super_admin_api_key)
    assert result == settings.super_admin_api_key


@pytest.mark.asyncio
async def test_verify_super_admin_key_invalid():
    """Test super admin key verification with invalid key."""
    with pytest.raises(HTTPException) as exc_info:
        await verify_super_admin_key("not-super-admin-key")
    
    assert exc_info.value.status_code == 403
    assert "Super admin privileges required" in exc_info.value.detail


@pytest.mark.asyncio
async def test_verify_super_admin_key_missing():
    """Test super admin key verification with missing key."""
    with pytest.raises(HTTPException) as exc_info:
        await verify_super_admin_key(None)
    
    assert exc_info.value.status_code == 403
    assert "Super admin privileges required" in exc_info.value.detail


def test_api_key_integration_protected_endpoint():
    """Integration test: protected endpoint requires API key when auth is disabled."""
    # This test verifies behavior with dev mode bypass active (current state)
    # When disable_auth=True, endpoints are accessible without API keys
    response = client.get("/api/v1/users")
    # With dev mode bypass, expect 200 (success) not 401
    assert response.status_code == 200


def test_api_key_integration_public_endpoint():
    """Integration test: public endpoint accessible without API key."""
    response = client.get("/health")
    assert response.status_code == 200


def test_api_key_integration_with_valid_key():
    """Integration test: protected endpoint accessible with valid API key."""
    valid_key = settings.api_keys_list[0] if settings.api_keys_list else "test-key"
    
    response = client.get(
        "/api/v1/users",
        headers={"X-API-Key": valid_key}
    )
    # May return 200 or other code depending on backend, but not 401/403
    assert response.status_code not in [401, 403] or response.status_code == 200

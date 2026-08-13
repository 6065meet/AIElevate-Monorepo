# tests/test_api/test_akv.py
"""Unit tests for the Azure Key Vault API endpoints."""

from unittest.mock import AsyncMock, MagicMock

import pytest
from fastapi.testclient import TestClient

from app.api.dependencies import get_akv_manager
from app.main import app
from app.managers.akv_manager import AKVManager


@pytest.fixture
def mock_akv_manager():
    """Per-test AKVManager mock injected via FastAPI dependency override."""
    akv_mgr = MagicMock(spec=AKVManager)
    app.dependency_overrides[get_akv_manager] = lambda: akv_mgr
    try:
        yield akv_mgr
    finally:
        app.dependency_overrides.pop(get_akv_manager, None)


@pytest.fixture
def client():
    """FastAPI test client."""
    return TestClient(app)


class TestGetKeyValue:
    """Tests for GET /api/v1/akv/{key}."""

    def test_get_existing_key(self, client, mock_akv_manager):
        """Test getting an existing key."""
        mock_akv_manager.get_value_async = AsyncMock(return_value="test-value")

        response = client.get("/api/v1/akv/test-key")

        assert response.status_code == 200
        data = response.json()
        assert data["key"] == "test-key"
        assert data["value"] == "test-value"

        mock_akv_manager.get_value_async.assert_called_once_with(
            "test-key", use_cache=True
        )

    def test_get_existing_key_no_cache(self, client, mock_akv_manager):
        """Test getting an existing key without cache."""
        mock_akv_manager.get_value_async = AsyncMock(return_value="test-value")

        response = client.get("/api/v1/akv/test-key?use_cache=false")

        assert response.status_code == 200
        mock_akv_manager.get_value_async.assert_called_once_with(
            "test-key", use_cache=False
        )

    def test_get_nonexistent_key(self, client, mock_akv_manager):
        """Test getting a key that doesn't exist."""
        mock_akv_manager.get_value_async = AsyncMock(return_value=None)

        response = client.get("/api/v1/akv/nonexistent-key")

        assert response.status_code == 404
        data = response.json()
        assert "Key 'nonexistent-key' not found" in data["detail"]

    def test_get_key_internal_error(self, client, mock_akv_manager):
        """Test handling of internal errors during get."""
        mock_akv_manager.get_value_async = AsyncMock(side_effect=Exception("AKV error"))

        response = client.get("/api/v1/akv/test-key")

        assert response.status_code == 500
        data = response.json()
        assert "Internal error retrieving key 'test-key'" in data["detail"]


class TestSetKeyValue:
    """Tests for POST /api/v1/akv."""

    def test_set_key_success(self, client, mock_akv_manager):
        """Test successfully setting a key-value pair."""
        mock_akv_manager.set_value_async = AsyncMock(return_value=True)

        response = client.post(
            "/api/v1/akv", json={"key": "test-key", "value": "test-value"}
        )

        assert response.status_code == 200
        data = response.json()
        assert "stored successfully" in data["message"]

        mock_akv_manager.set_value_async.assert_called_once_with(
            "test-key", "test-value"
        )

    def test_set_key_failure(self, client, mock_akv_manager):
        """Test failure when setting a key-value pair."""
        mock_akv_manager.set_value_async = AsyncMock(return_value=False)

        response = client.post(
            "/api/v1/akv", json={"key": "test-key", "value": "test-value"}
        )

        assert response.status_code == 500
        data = response.json()
        assert "Failed to store key 'test-key'" in data["detail"]

    def test_set_key_internal_error(self, client, mock_akv_manager):
        """Test handling of internal errors during set."""
        mock_akv_manager.set_value_async = AsyncMock(side_effect=Exception("AKV error"))

        response = client.post(
            "/api/v1/akv", json={"key": "test-key", "value": "test-value"}
        )

        assert response.status_code == 500
        data = response.json()
        assert "Internal error storing key 'test-key'" in data["detail"]

    def test_set_key_invalid_payload(self, client, mock_akv_manager):
        """Test with invalid request payload."""
        response = client.post("/api/v1/akv", json={"invalid": "payload"})

        assert response.status_code == 422


class TestDeleteKeyValue:
    """Tests for DELETE /api/v1/akv/{key}."""

    def test_delete_existing_key(self, client, mock_akv_manager):
        """Test deleting an existing key."""
        mock_akv_manager.get_value_async = AsyncMock(return_value="some-value")
        mock_akv_manager.delete_value_async = AsyncMock(return_value=True)

        response = client.delete("/api/v1/akv/test-key")

        assert response.status_code == 200
        data = response.json()
        assert "deleted successfully" in data["message"]

        mock_akv_manager.get_value_async.assert_called_once_with(
            "test-key", use_cache=True
        )
        mock_akv_manager.delete_value_async.assert_called_once_with("test-key")

    def test_delete_nonexistent_key(self, client, mock_akv_manager):
        """Test deleting a key that doesn't exist returns 404."""
        mock_akv_manager.get_value_async = AsyncMock(return_value=None)

        response = client.delete("/api/v1/akv/nonexistent-key")

        assert response.status_code == 404
        data = response.json()
        assert "Key 'nonexistent-key' not found" in data["detail"]

        # Verify get_value was called to check existence
        mock_akv_manager.get_value_async.assert_called_once_with(
            "nonexistent-key", use_cache=True
        )

        # Verify delete_value was NOT called since key doesn't exist
        mock_akv_manager.delete_value_async.assert_not_called()

    def test_delete_key_failure(self, client, mock_akv_manager):
        """Test failure when deleting a key."""
        mock_akv_manager.get_value_async = AsyncMock(return_value="some-value")
        mock_akv_manager.delete_value_async = AsyncMock(return_value=False)

        response = client.delete("/api/v1/akv/test-key")

        assert response.status_code == 500
        data = response.json()
        assert "Failed to delete key 'test-key'" in data["detail"]

    def test_delete_key_internal_error(self, client, mock_akv_manager):
        """Test handling of internal errors during delete."""
        mock_akv_manager.get_value_async = AsyncMock(return_value="some-value")
        mock_akv_manager.delete_value_async = AsyncMock(
            side_effect=Exception("AKV error")
        )

        response = client.delete("/api/v1/akv/test-key")

        assert response.status_code == 500
        data = response.json()
        assert "Internal error deleting key 'test-key'" in data["detail"]

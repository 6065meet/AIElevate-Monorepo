# tests/test_managers/test_akv_manager.py
"""Unit tests for the AKV Manager."""

from unittest.mock import MagicMock

import pytest

from library_ai_akv_client.akv_manager import AKVManager
from library_ai_akv_client.akv_service_client import LoadedSecret


@pytest.fixture
def mock_akv_service():
    """Mock AKV service."""
    return MagicMock()


@pytest.fixture
def akv_manager(mock_akv_service):
    """AKV manager with mocked service."""
    # AKVManager now creates its own AKVService internally and accepts a
    # service_name for logging. Create the manager then inject the mock
    # service into the protected `_akv` attribute so the tests can control
    # service behavior.
    manager = AKVManager(service_name="test-service")
    manager._akv = mock_akv_service
    return manager


class TestGetValue:
    """Tests for get_value method."""

    def test_get_existing_value(self, akv_manager, mock_akv_service):
        """Test getting an existing value."""
        mock_secret = LoadedSecret(
            name="test-key", value="test-value", version="1", content_type=None
        )
        mock_akv_service.get_secret.return_value = mock_secret

        result = akv_manager.get_value("test-key")

        assert result == "test-value"
        mock_akv_service.get_secret.assert_called_once_with("test-key", use_cache=True)

    def test_get_nonexistent_value(self, akv_manager, mock_akv_service):
        """Test getting a value that doesn't exist."""
        mock_akv_service.get_secret.return_value = None

        result = akv_manager.get_value("nonexistent-key")

        assert result is None
        mock_akv_service.get_secret.assert_called_once_with(
            "nonexistent-key", use_cache=True
        )

    def test_get_value_no_cache(self, akv_manager, mock_akv_service):
        """Test getting value without cache."""
        mock_secret = LoadedSecret(
            name="test-key", value="test-value", version="1", content_type=None
        )
        mock_akv_service.get_secret.return_value = mock_secret

        result = akv_manager.get_value("test-key", use_cache=False)

        assert result == "test-value"
        mock_akv_service.get_secret.assert_called_once_with("test-key", use_cache=False)

    def test_get_value_exception(self, akv_manager, mock_akv_service):
        """Test handling exception during get."""
        mock_akv_service.get_secret.side_effect = Exception("AKV error")

        result = akv_manager.get_value("test-key")

        assert result is None


class TestSetValue:
    """Tests for set_value method."""

    def test_set_value_success(self, akv_manager, mock_akv_service):
        """Test successfully setting a value."""
        mock_akv_service.set_secret.return_value = "version-1"

        result = akv_manager.set_value("test-key", "test-value")

        assert result is True
        mock_akv_service.set_secret.assert_called_once_with("test-key", "test-value")

    def test_set_value_exception(self, akv_manager, mock_akv_service):
        """Test handling exception during set."""
        mock_akv_service.set_secret.side_effect = Exception("AKV error")

        result = akv_manager.set_value("test-key", "test-value")

        assert result is False


class TestDeleteValue:
    """Tests for delete_value method."""

    def test_delete_value_success(self, akv_manager, mock_akv_service):
        """Test successfully deleting a value."""
        result = akv_manager.delete_value("test-key")

        assert result is True
        mock_akv_service.delete_secret.assert_called_once_with("test-key")

    def test_delete_value_exception(self, akv_manager, mock_akv_service):
        """Test handling exception during delete."""
        mock_akv_service.delete_secret.side_effect = Exception("AKV error")

        result = akv_manager.delete_value("test-key")

        assert result is False

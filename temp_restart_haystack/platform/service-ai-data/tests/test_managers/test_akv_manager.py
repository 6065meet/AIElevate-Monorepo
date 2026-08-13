# tests/test_managers/test_akv_manager.py
"""Unit tests for the AKV Manager."""

from unittest.mock import AsyncMock, MagicMock

import pytest

import app.managers.akv_manager as akv_manager_mod
from app.managers.akv_manager import AKVManager
from app.services.akv_service import LoadedSecret


@pytest.fixture
def mock_akv_service():
    """Mock AKV service."""
    return MagicMock()


@pytest.fixture
def akv_manager(mock_akv_service):
    """AKV manager with mocked service."""
    return AKVManager(mock_akv_service)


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


class TestAsyncMethods:
    """Tests for async AKV manager wrappers."""

    @pytest.mark.asyncio
    async def test_get_value_async_success(self, akv_manager, mock_akv_service):
        """Async get should return secret value when async service succeeds."""
        mock_secret = LoadedSecret(
            name="test-key", value="test-value", version="1", content_type=None
        )
        mock_akv_service.get_secret_async = AsyncMock(return_value=mock_secret)
        result = await akv_manager.get_value_async("test-key")
        assert result == "test-value"

    @pytest.mark.asyncio
    async def test_get_value_async_not_found(self, akv_manager, mock_akv_service):
        """Async get should return None when AKV returns no secret."""
        mock_akv_service.get_secret_async = AsyncMock(return_value=None)
        result = await akv_manager.get_value_async("test-key")
        assert result is None

    @pytest.mark.asyncio
    async def test_get_value_async_exception(self, akv_manager, mock_akv_service):
        """Async get should return None for non-attribute exceptions."""
        mock_akv_service.get_secret_async = AsyncMock(side_effect=RuntimeError("boom"))
        result = await akv_manager.get_value_async("test-key")
        assert result is None

    @pytest.mark.asyncio
    async def test_get_value_async_falls_back_to_thread(
        self, akv_manager, mock_akv_service, monkeypatch
    ):
        """Async get should fallback to thread wrapper on missing async method."""
        mock_akv_service.get_secret_async = AsyncMock(side_effect=AttributeError())
        thread_call = AsyncMock(return_value="thread-value")
        monkeypatch.setattr(akv_manager_mod.asyncio, "to_thread", thread_call)
        result = await akv_manager.get_value_async("test-key")
        assert result == "thread-value"
        thread_call.assert_awaited_once()

    @pytest.mark.asyncio
    async def test_set_value_async_success(self, akv_manager, mock_akv_service):
        """Async set should report success when async service succeeds."""
        mock_akv_service.set_secret_async = AsyncMock(return_value="version-1")
        result = await akv_manager.set_value_async("test-key", "v")
        assert result is True

    @pytest.mark.asyncio
    async def test_set_value_async_exception(self, akv_manager, mock_akv_service):
        """Async set should return False on non-attribute exceptions."""
        mock_akv_service.set_secret_async = AsyncMock(side_effect=RuntimeError("boom"))
        result = await akv_manager.set_value_async("test-key", "v")
        assert result is False

    @pytest.mark.asyncio
    async def test_set_value_async_falls_back_to_thread(
        self, akv_manager, mock_akv_service, monkeypatch
    ):
        """Async set should fallback to thread wrapper on missing async method."""
        mock_akv_service.set_secret_async = AsyncMock(side_effect=AttributeError())
        thread_call = AsyncMock(return_value=True)
        monkeypatch.setattr(akv_manager_mod.asyncio, "to_thread", thread_call)
        result = await akv_manager.set_value_async("test-key", "v")
        assert result is True
        thread_call.assert_awaited_once()

    @pytest.mark.asyncio
    async def test_delete_value_async_success(self, akv_manager, mock_akv_service):
        """Async delete should report success when async service succeeds."""
        mock_akv_service.delete_secret_async = AsyncMock(return_value=None)
        result = await akv_manager.delete_value_async("test-key")
        assert result is True

    @pytest.mark.asyncio
    async def test_delete_value_async_exception(self, akv_manager, mock_akv_service):
        """Async delete should return False on non-attribute exceptions."""
        mock_akv_service.delete_secret_async = AsyncMock(
            side_effect=RuntimeError("boom")
        )
        result = await akv_manager.delete_value_async("test-key")
        assert result is False

    @pytest.mark.asyncio
    async def test_delete_value_async_falls_back_to_thread(
        self, akv_manager, mock_akv_service, monkeypatch
    ):
        """Async delete should fallback to thread wrapper on missing async method."""
        mock_akv_service.delete_secret_async = AsyncMock(side_effect=AttributeError())
        thread_call = AsyncMock(return_value=True)
        monkeypatch.setattr(akv_manager_mod.asyncio, "to_thread", thread_call)
        result = await akv_manager.delete_value_async("test-key")
        assert result is True
        thread_call.assert_awaited_once()

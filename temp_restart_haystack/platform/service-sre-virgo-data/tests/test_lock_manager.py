"""Tests for AdvisoryLockManager."""

from unittest.mock import AsyncMock, patch

import pytest

from app.core.lock_manager import AdvisoryLockManager


@pytest.fixture
def manager():
    """Return a fresh AdvisoryLockManager instance."""
    return AdvisoryLockManager()


@pytest.fixture
def mock_conn():
    """Return a mock asyncpg connection."""
    conn = AsyncMock()
    conn.fetchval = AsyncMock()
    conn.close = AsyncMock()
    return conn


class TestTryAcquire:
    """Tests for AdvisoryLockManager.try_acquire."""

    @pytest.mark.asyncio
    async def test_acquire_success(self, manager, mock_conn):
        """Returns True and stores connection when lock is acquired."""
        mock_conn.fetchval.return_value = True

        with patch("app.core.lock_manager.asyncpg.connect", return_value=mock_conn):
            result = await manager.try_acquire(42)

        assert result is True
        assert 42 in manager._connections
        assert manager._connections[42] is mock_conn
        mock_conn.close.assert_not_called()

    @pytest.mark.asyncio
    async def test_acquire_failure_already_held(self, manager, mock_conn):
        """Returns False and closes connection when lock is already held."""
        mock_conn.fetchval.return_value = False

        with patch("app.core.lock_manager.asyncpg.connect", return_value=mock_conn):
            result = await manager.try_acquire(42)

        assert result is False
        assert 42 not in manager._connections
        mock_conn.close.assert_awaited_once()

    @pytest.mark.asyncio
    async def test_acquire_uses_correct_lock_id(self, manager, mock_conn):
        """Passes the correct lock_id to pg_try_advisory_lock."""
        mock_conn.fetchval.return_value = True

        with patch("app.core.lock_manager.asyncpg.connect", return_value=mock_conn):
            await manager.try_acquire(99)

        mock_conn.fetchval.assert_awaited_once_with(
            "SELECT pg_try_advisory_lock($1)", 99
        )


class TestRelease:
    """Tests for AdvisoryLockManager.release."""

    @pytest.mark.asyncio
    async def test_release_held_lock(self, manager, mock_conn):
        """Returns True and closes connection when releasing a held lock."""
        manager._connections[42] = mock_conn
        mock_conn.fetchval.return_value = True

        result = await manager.release(42)

        assert result is True
        assert 42 not in manager._connections
        mock_conn.fetchval.assert_awaited_once_with(
            "SELECT pg_advisory_unlock($1)", 42
        )
        mock_conn.close.assert_awaited_once()

    @pytest.mark.asyncio
    async def test_release_not_held_returns_false(self, manager):
        """Returns False when releasing a lock not held by this manager."""
        result = await manager.release(99)

        assert result is False

    @pytest.mark.asyncio
    async def test_release_closes_connection_even_on_unlock_error(
        self, manager, mock_conn
    ):
        """Connection is always closed even if pg_advisory_unlock raises."""
        manager._connections[42] = mock_conn
        mock_conn.fetchval.side_effect = Exception("DB error")

        with pytest.raises(Exception, match="DB error"):
            await manager.release(42)

        mock_conn.close.assert_awaited_once()


class TestCleanup:
    """Tests for AdvisoryLockManager.cleanup."""

    @pytest.mark.asyncio
    async def test_cleanup_releases_all_locks(self, manager):
        """Releases every held lock during cleanup."""
        conn1 = AsyncMock()
        conn1.fetchval = AsyncMock(return_value=True)
        conn1.close = AsyncMock()

        conn2 = AsyncMock()
        conn2.fetchval = AsyncMock(return_value=True)
        conn2.close = AsyncMock()

        manager._connections[1] = conn1
        manager._connections[2] = conn2

        await manager.cleanup()

        assert len(manager._connections) == 0
        conn1.close.assert_awaited_once()
        conn2.close.assert_awaited_once()

    @pytest.mark.asyncio
    async def test_cleanup_with_no_locks(self, manager):
        """Cleanup completes without error when no locks are held."""
        await manager.cleanup()
        assert len(manager._connections) == 0

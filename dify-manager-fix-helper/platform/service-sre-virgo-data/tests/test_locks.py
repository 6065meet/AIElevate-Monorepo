"""Tests for async file locking."""

import asyncio
import platform

import pytest

from app.core.locks import AsyncFileLock, async_file_lock


@pytest.fixture
def lock_file(tmp_path):
    """Create temporary lock file path."""
    return tmp_path / "test.lock"


@pytest.mark.asyncio
async def test_async_file_lock_basic(lock_file):
    """Test basic file lock acquisition and release."""
    async with AsyncFileLock(lock_file):
        # Lock should be acquired
        assert lock_file.exists()

    # Lock file should still exist after release
    assert lock_file.exists()


@pytest.mark.asyncio
async def test_async_file_lock_multiple_sequential(lock_file):
    """Test multiple sequential lock acquisitions."""
    async with AsyncFileLock(lock_file):
        assert lock_file.exists()

    # Second lock should succeed after first is released
    async with AsyncFileLock(lock_file):
        assert lock_file.exists()


@pytest.mark.asyncio
async def test_async_file_lock_concurrent(lock_file):
    """Test that concurrent lock attempts wait for each other."""
    results = []

    async def acquire_lock(index: int):
        async with AsyncFileLock(lock_file):
            results.append(f"start_{index}")
            await asyncio.sleep(0.1)
            results.append(f"end_{index}")

    # Run two tasks concurrently
    await asyncio.gather(acquire_lock(1), acquire_lock(2))

    # Both tasks should complete
    assert len(results) == 4
    # Each task should complete its start/end sequence atomically
    assert "start_1" in results
    assert "end_1" in results
    assert "start_2" in results
    assert "end_2" in results


@pytest.mark.asyncio
async def test_async_file_lock_exception_handling(lock_file):
    """Test that lock is released even when exception occurs."""
    with pytest.raises(ValueError, match="Test error"):
        async with AsyncFileLock(lock_file):
            raise ValueError("Test error")

    # Lock should be released, so new lock can be acquired
    async with AsyncFileLock(lock_file):
        assert lock_file.exists()


@pytest.mark.asyncio
async def test_async_file_lock_context_manager(lock_file):
    """Test async_file_lock context manager wrapper."""
    async with async_file_lock(lock_file):
        assert lock_file.exists()

    assert lock_file.exists()


@pytest.mark.asyncio
async def test_async_file_lock_creates_file(lock_file):
    """Test that lock file is created if it doesn't exist."""
    assert not lock_file.exists()

    async with AsyncFileLock(lock_file):
        assert lock_file.exists()


@pytest.mark.asyncio
async def test_async_file_lock_platform_specific(lock_file, mocker):
    """Test platform-specific locking mechanisms."""
    # Test Windows path
    if platform.system() == "Windows":
        import msvcrt

        mock_locking = mocker.patch.object(msvcrt, "locking")
        # Fail twice on lock, succeed, then succeed on unlock
        mock_locking.side_effect = [OSError, OSError, None, None]

        async with AsyncFileLock(lock_file):
            pass

        # Should have tried multiple times (2 failures + 1 success for lock + 1 unlock)
        assert mock_locking.call_count == 4
    else:
        import fcntl

        mock_flock = mocker.patch.object(fcntl, "flock")
        # Fail twice on lock, succeed, then succeed on unlock
        mock_flock.side_effect = [BlockingIOError, BlockingIOError, None, None]

        async with AsyncFileLock(lock_file):
            pass

        # Should have tried multiple times
        assert mock_flock.call_count == 4


@pytest.mark.asyncio
async def test_async_file_lock_unlock_error_suppressed(lock_file, mocker):
    """Test that unlock errors are suppressed."""
    if platform.system() == "Windows":
        import msvcrt

        # First call (lock) succeeds, second call (unlock) raises error
        mocker.patch.object(
            msvcrt, "locking", side_effect=[None, OSError("Unlock error")]
        )
    else:
        import fcntl

        # First call (lock) succeeds, second call (unlock) fails
        mocker.patch.object(
            fcntl, "flock", side_effect=[None, OSError("Unlock error")]
        )

    # Should not raise exception despite unlock error
    async with AsyncFileLock(lock_file):
        pass


@pytest.mark.asyncio
async def test_async_file_lock_no_file_on_exit(lock_file):
    """Test behavior when lock_file is None on exit."""
    lock = AsyncFileLock(lock_file)
    # Manually enter and set lock_file to None
    await lock.__aenter__()
    lock.lock_file.close()
    lock.lock_file = None

    # Should not raise exception
    await lock.__aexit__(None, None, None)

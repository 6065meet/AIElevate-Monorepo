"""Cross-platform async file locking."""

import asyncio
import platform
from contextlib import asynccontextmanager, suppress
from pathlib import Path

if platform.system() == "Windows":
    import msvcrt
else:
    import fcntl


class AsyncFileLock:
    """Async context manager for file-based locking."""

    def __init__(self, lock_path: Path):
        """Initialize file lock.

        Args:
            lock_path: Path to lock file

        """
        self.lock_path = lock_path
        self.lock_file = None

    async def __aenter__(self):
        """Acquire the lock."""
        self.lock_file = open(self.lock_path, "w")  # noqa: SIM115

        # Platform-specific locking
        if platform.system() == "Windows":
            while True:
                try:
                    msvcrt.locking(
                        self.lock_file.fileno(), msvcrt.LK_NBLCK, 1  # noqa: F821
                    )
                    break
                except OSError:
                    await asyncio.sleep(0.1)
        else:
            while True:
                try:
                    fcntl.flock(self.lock_file.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
                    break
                except BlockingIOError:
                    await asyncio.sleep(0.1)

        return self

    async def __aexit__(self, exc_type, exc_val, exc_tb):
        """Release the lock."""
        if self.lock_file:
            # Platform-specific unlocking
            if platform.system() == "Windows":
                with suppress(OSError):
                    msvcrt.locking(
                        self.lock_file.fileno(), msvcrt.LK_UNLCK, 1  # noqa: F821
                    )
            else:
                with suppress(OSError):
                    fcntl.flock(self.lock_file.fileno(), fcntl.LOCK_UN)

            self.lock_file.close()


@asynccontextmanager
async def async_file_lock(lock_path: Path):
    """Async context manager wrapper for file locking."""
    lock = AsyncFileLock(lock_path)
    async with lock:
        yield

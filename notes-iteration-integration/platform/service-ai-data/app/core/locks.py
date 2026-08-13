"""Asynchronous file lock implementation."""

import asyncio
import os
import platform

if platform.system() == "Windows":
    import msvcrt  # pragma: no cover
else:
    import fcntl  # pragma: no cover


class AsyncFileLock:
    """Asynchronous file lock for cross-platform use."""

    def __init__(self, path: str) -> None:
        """Initialize the file lock."""
        self._path = path
        self._loop = asyncio.get_event_loop()
        self._fd: int | None = None

    async def __aenter__(self):
        """Enter the async context, acquiring the lock."""
        self._fd = await self._loop.run_in_executor(
            None, os.open, self._path, os.O_CREAT | os.O_RDWR
        )
        if platform.system() == "Windows":  # pragma: no cover
            await self._loop.run_in_executor(
                None, msvcrt.locking, self._fd, msvcrt.LK_LOCK, 1
            )
        else:
            await self._loop.run_in_executor(
                None, fcntl.flock, self._fd, fcntl.LOCK_EX
            )  # pragma: no cover
        return self

    async def __aexit__(self, exc_type, exc, tb):
        """Exit the async context, releasing the lock."""
        if self._fd is None:
            return
        if platform.system() == "Windows":  # pragma: no cover
            await self._loop.run_in_executor(
                None, msvcrt.locking, self._fd, msvcrt.LK_UNLCK, 1
            )
        else:
            await self._loop.run_in_executor(
                None, fcntl.flock, self._fd, fcntl.LOCK_UN
            )  # pragma: no cover
        await self._loop.run_in_executor(None, os.close, self._fd)
        self._fd = None

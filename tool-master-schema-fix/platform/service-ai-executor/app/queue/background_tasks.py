"""Background task tracking for executor queue-service mode."""

from __future__ import annotations

import asyncio
from collections.abc import Awaitable
from typing import Any


class BackgroundTaskRegistry:
    """Track active background tasks for graceful shutdown and status reporting."""

    def __init__(self) -> None:
        """Initialize an empty registry that accepts new tasks."""
        self._tasks: dict[str, asyncio.Task[Any]] = {}
        self._accepting = True

    @property
    def accepting(self) -> bool:
        """Return whether the registry accepts new tasks."""
        return self._accepting

    def active_count(self) -> int:
        """Return the number of currently active tasks."""
        return len(self._tasks)

    def start(self) -> None:
        """Allow new tasks to be registered."""
        self._accepting = True

    def stop_accepting(self) -> None:
        """Stop accepting new tasks while allowing active tasks to finish."""
        self._accepting = False

    def create(self, task_id: str, coro: Awaitable[Any]) -> asyncio.Task[Any]:
        """Create and track one background task."""
        if not self._accepting:
            raise RuntimeError("Background task registry is not accepting new tasks")
        task = asyncio.create_task(coro)
        self._tasks[task_id] = task
        task.add_done_callback(lambda _: self._tasks.pop(task_id, None))
        return task

    async def drain(self, timeout_s: float) -> None:
        """Wait for active tasks to finish, then cancel any stragglers."""
        if not self._tasks:
            return
        pending = list(self._tasks.values())
        done, still_pending = await asyncio.wait(pending, timeout=timeout_s)
        del done
        for task in still_pending:
            task.cancel()
        if still_pending:
            await asyncio.gather(*still_pending, return_exceptions=True)

    def task_ids(self) -> list[str]:
        """Return sorted task identifiers for active tasks."""
        return sorted(self._tasks)

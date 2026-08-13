"""Module for defining and registering tasks."""

import asyncio
import functools
from collections.abc import Callable

from library_ai_logging.logging_config import setup_logging

_TASKS: dict[str, Callable[..., None]] = {}

logger = setup_logging("service-ai-data")


class TaskError(Exception):
    """Custom exception for task-related errors."""

    pass


def task(
    name: str | None = None, *, description: str = "", default_timeout_s: int = 1800
):
    """Define Decorator to register a callable as a task.

    Args:
        name: Optional name for the task. If not provided, the function's name is used.
        description: A brief description of the task.
        default_timeout_s: Default timeout in seconds for the task (default is 30 min).

    The callable can be sync or async (we await if needed).

    """

    def _decorator(fn: Callable[..., None]):
        task_name = name or fn.__name__
        if task_name in _TASKS:
            raise TaskError(f"Duplicate task name: {task_name}")

        @functools.wraps(fn)
        async def _wrapped(*args, **kwargs):
            logger.info(
                "task.start", extra={"task": task_name, "description": description}
            )

            result = fn(*args, **kwargs)

            if asyncio.iscoroutine(result):
                return await result

            return result


        _wrapped.__task_meta__ = {  # type: ignore[attr-defined]
            "name": task_name,
            "description": description,
            "default_timeout_s": default_timeout_s,
        }
        _TASKS[task_name] = _wrapped
        return _wrapped

    return _decorator


def get_all_tasks() -> dict[str, Callable[..., None]]:
    """Get all registered tasks."""
    return dict(_TASKS)

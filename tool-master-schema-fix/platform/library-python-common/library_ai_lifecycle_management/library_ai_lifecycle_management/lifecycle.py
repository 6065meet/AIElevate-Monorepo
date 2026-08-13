"""Lifecycle manager for ordered startup and graceful shutdown."""

from __future__ import annotations

import asyncio
import inspect
from contextlib import asynccontextmanager
from dataclasses import dataclass
from typing import Awaitable, Callable

from library_ai_logging.logging_config import setup_logging

StepFn = Callable[[], Awaitable[None] | None]


@dataclass
class _Step:
    name: str
    fn: StepFn
    timeout_s: float | None


class LifecycleManager:
    """Run startup/shutdown steps with timeout and error isolation."""

    def __init__(
        self, *, default_timeout_s: float | None = None, logger_name: str | None = None
    ):
        self._startup_steps: list[_Step] = []
        self._shutdown_steps: list[_Step] = []
        self._default_timeout_s = default_timeout_s
        self._logger = setup_logging(logger_name)

    def add_startup_step(
        self,
        name: str,
        fn: StepFn,
        *,
        timeout_s: float | None = None,
    ) -> None:
        self._startup_steps.append(_Step(name=name, fn=fn, timeout_s=timeout_s))

    def add_shutdown_step(
        self,
        name: str,
        fn: StepFn,
        *,
        timeout_s: float | None = None,
    ) -> None:
        self._shutdown_steps.append(_Step(name=name, fn=fn, timeout_s=timeout_s))

    async def _run_step(self, step: _Step) -> None:
        timeout_s = (
            step.timeout_s if step.timeout_s is not None else self._default_timeout_s
        )
        try:
            result = step.fn()
            if inspect.isawaitable(result):
                if timeout_s is None:
                    await result
                else:
                    await asyncio.wait_for(result, timeout=timeout_s)
        except asyncio.TimeoutError:
            self._logger.error(
                "Lifecycle step timed out",
                metadata={"step": step.name, "timeout_s": timeout_s},
            )
        except Exception as exc:  # pragma: no cover - defensive
            self._logger.error(
                f"Lifecycle step failed: {exc}",
                exc_info=True,
                metadata={"step": step.name},
            )

    async def startup(self) -> None:
        for step in self._startup_steps:
            await self._run_step(step)

    async def shutdown(self) -> None:
        # LIFO shutdown for dependency-safe cleanup.
        for step in reversed(self._shutdown_steps):
            await self._run_step(step)

    @asynccontextmanager
    async def lifespan(self, _app):
        await self.startup()
        try:
            yield
        finally:
            await self.shutdown()


class RedisLifecycleAdapter:
    """Adapter for existing runtime init/close redis helpers."""

    def __init__(self, init_fn: StepFn, close_fn: StepFn):
        self._init_fn = init_fn
        self._close_fn = close_fn

    def register(self, manager: LifecycleManager) -> None:
        manager.add_startup_step("redis.init", self._init_fn)
        manager.add_shutdown_step("redis.close", self._close_fn)

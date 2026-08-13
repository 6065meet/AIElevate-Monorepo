"""Adaptive throttle cap controller."""

import asyncio
import time
from collections.abc import Awaitable, Callable
from contextlib import suppress
from datetime import datetime, timezone

from app.api.v1.endpoints.metrics import (
    LLM_THROTTLE_ADAPTIVE_CAP,
    LLM_THROTTLE_UPSTREAM_429_TOTAL,
)


class AdaptiveCapController:
    """AIMD-style adaptive request cap controller."""

    def __init__(
        self,
        cap: int,
        floor: int,
        decrease_factor: float,
        increase_step: int,
        recovery_interval_sec: int,
        cooldown_sec: int,
        clock: Callable[[], float] | None = None,
        sleeper: Callable[[float], Awaitable[None]] | None = None,
    ):
        """Initialize controller tuning values, state, and async primitives."""
        self._cap = cap
        self._floor = floor
        self._decrease_factor = decrease_factor
        self._increase_step = increase_step
        self._recovery_interval_sec = recovery_interval_sec
        self._cooldown_sec = cooldown_sec
        self._clock = clock or time.monotonic
        self._sleeper = sleeper or asyncio.sleep

        self._current_cap = cap
        self._cooldown_until = 0.0
        self._last_429_at: str | None = None
        self._upstream_429_count = 0
        self._window_count = 0

        self._lock = asyncio.Lock()
        self._recovery_task: asyncio.Task | None = None
        LLM_THROTTLE_ADAPTIVE_CAP.set(self._current_cap)

    @property
    def current_cap(self) -> int:
        """Current dynamic cap."""
        return self._current_cap

    def status_snapshot(self) -> dict:
        """Status for observability/debugging endpoints."""
        now = self._clock()
        cooldown_remaining = max(0.0, self._cooldown_until - now)
        return {
            "current_cap": self._current_cap,
            "baseline_cap": self._cap,
            "floor": self._floor,
            "window_count": self._window_count,
            "cooldown_remaining_sec": cooldown_remaining,
            "last_429_at": self._last_429_at,
            "upstream_429_count": self._upstream_429_count,
        }

    def set_window_count(self, count: int) -> None:
        """Store latest window occupancy for status visibility."""
        self._window_count = count

    async def on_upstream_429(self, retry_after: int | None) -> None:
        """Handle upstream 429 by reducing cap and extending cooldown."""
        now = self._clock()
        cooldown_extension = max(retry_after or 0, self._cooldown_sec)
        observed_at = datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")

        async with self._lock:
            self._upstream_429_count += 1
            self._last_429_at = observed_at
            decreased = int(self._current_cap * self._decrease_factor)
            self._current_cap = max(self._floor, decreased)
            self._cooldown_until = max(self._cooldown_until, now + cooldown_extension)
            LLM_THROTTLE_UPSTREAM_429_TOTAL.inc()
            LLM_THROTTLE_ADAPTIVE_CAP.set(self._current_cap)

    async def start(self) -> None:
        """Start background recovery task."""
        if self._recovery_task and not self._recovery_task.done():
            return
        self._recovery_task = asyncio.create_task(self._recovery_loop())

    async def stop(self) -> None:
        """Stop background recovery task."""
        if not self._recovery_task:
            return
        self._recovery_task.cancel()
        with suppress(asyncio.CancelledError):
            await self._recovery_task
        self._recovery_task = None

    async def _recovery_loop(self) -> None:
        """Recover cap additively after cooldown."""
        while True:
            await self._sleeper(self._recovery_interval_sec)

            now = self._clock()
            async with self._lock:
                if now < self._cooldown_until:
                    continue
                if self._current_cap >= self._cap:
                    continue
                self._current_cap = min(
                    self._cap, self._current_cap + self._increase_step
                )
                LLM_THROTTLE_ADAPTIVE_CAP.set(self._current_cap)

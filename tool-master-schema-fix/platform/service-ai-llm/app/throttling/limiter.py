"""Sliding window request limiter."""

import asyncio
import time
from collections import deque
from collections.abc import Callable


class SlidingWindowLimiter:
    """In-memory sliding window limiter for requests-per-minute enforcement."""

    def __init__(
        self, window_sec: float = 60.0, clock: Callable[[], float] | None = None
    ):
        """Initialize limiter with window duration and an optional clock."""
        self.window_sec = window_sec
        self._clock = clock or time.monotonic
        self._timestamps: deque[float] = deque()
        self._lock = asyncio.Lock()

    def _trim_expired(self, now: float) -> None:
        """Drop timestamps that are strictly older than the active window."""
        cutoff = now - self.window_sec
        while self._timestamps and self._timestamps[0] < cutoff:
            self._timestamps.popleft()

    async def try_acquire(self, cap: int) -> tuple[bool, int, float]:
        """Try to reserve a slot under the current cap.

        Returns:
            (allowed, window_count, retry_after_seconds)

        """
        if cap < 1:
            raise ValueError("cap must be >= 1")

        async with self._lock:
            now = self._clock()
            self._trim_expired(now)

            window_count = len(self._timestamps)
            if window_count < cap:
                self._timestamps.append(now)
                return True, window_count + 1, 0.0

            oldest = self._timestamps[0]
            retry_after = max(0.0, (oldest + self.window_sec) - now)
            return False, window_count, retry_after

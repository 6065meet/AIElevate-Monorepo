"""Unit tests for sliding window limiter."""

import asyncio

import pytest

from app.throttling.limiter import SlidingWindowLimiter


class FakeClock:
    """Mutable clock for deterministic limiter tests."""

    def __init__(self, now: float = 0.0):
        """Initialize fake clock time."""
        self.now = now

    def __call__(self) -> float:
        """Return current fake time value."""
        return self.now


@pytest.mark.asyncio
async def test_try_acquire_allows_exactly_cap_requests():
    """Limiter should allow exactly cap requests in a 60-second window."""
    clock = FakeClock(0.0)
    limiter = SlidingWindowLimiter(clock=clock)

    for idx in range(3):
        allowed, window_count, retry_after = await limiter.try_acquire(3)
        assert allowed is True
        assert window_count == idx + 1
        assert retry_after == 0.0

    allowed, window_count, retry_after = await limiter.try_acquire(3)
    assert allowed is False
    assert window_count == 3
    assert retry_after > 0


@pytest.mark.asyncio
async def test_window_slides_and_trims_old_timestamps():
    """A request rejected at t=0 should become allowed again at t=61."""
    clock = FakeClock(0.0)
    limiter = SlidingWindowLimiter(clock=clock)

    allowed, _, _ = await limiter.try_acquire(1)
    assert allowed is True

    # Still within the same 60-second window.
    clock.now = 60.0
    allowed, _, retry_after = await limiter.try_acquire(1)
    assert allowed is False
    assert retry_after == 0.0

    # Past the strict 60-second trailing window.
    clock.now = 61.0
    allowed, window_count, retry_after = await limiter.try_acquire(1)
    assert allowed is True
    assert window_count == 1
    assert retry_after == 0.0


@pytest.mark.asyncio
async def test_retry_after_matches_oldest_slot_expiry():
    """Retry-after should be close to (oldest + window - now)."""
    clock = FakeClock(0.0)
    limiter = SlidingWindowLimiter(clock=clock)

    await limiter.try_acquire(1)
    clock.now = 10.2

    allowed, _, retry_after = await limiter.try_acquire(1)
    assert allowed is False
    assert abs(retry_after - 49.8) <= 0.05


@pytest.mark.asyncio
async def test_concurrent_calls_never_exceed_cap():
    """Concurrent try_acquire calls should never permit more than cap."""
    limiter = SlidingWindowLimiter()
    cap = 25

    async def one_attempt():
        return await limiter.try_acquire(cap)

    results = await asyncio.gather(*(one_attempt() for _ in range(200)))
    allowed_count = sum(1 for allowed, _count, _retry in results if allowed)
    assert allowed_count == cap


@pytest.mark.asyncio
async def test_invalid_cap_raises():
    """Cap lower than 1 should raise."""
    limiter = SlidingWindowLimiter()
    with pytest.raises(ValueError):
        await limiter.try_acquire(0)

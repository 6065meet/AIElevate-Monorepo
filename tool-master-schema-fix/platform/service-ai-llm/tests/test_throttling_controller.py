"""Unit tests for adaptive throttle cap controller."""

import asyncio

import pytest

from app.throttling.controller import AdaptiveCapController


class FakeClock:
    """Mutable clock for deterministic controller tests."""

    def __init__(self, now: float = 0.0):
        """Initialize fake clock time."""
        self.now = now

    def __call__(self) -> float:
        """Return current fake time value."""
        return self.now


class ManualSleeper:
    """Sleeper controlled by tests to advance recovery loop ticks."""

    def __init__(self):
        """Initialize tick queue for manual recovery-loop progression."""
        self._queue: asyncio.Queue[None] = asyncio.Queue()

    async def __call__(self, _seconds: float) -> None:
        """Block until the test triggers the next tick."""
        await self._queue.get()

    async def tick(self, count: int = 1) -> None:
        """Trigger one or more blocked sleeper calls."""
        for _ in range(count):
            await self._queue.put(None)


def _build_controller(
    clock: FakeClock, sleeper: ManualSleeper
) -> AdaptiveCapController:
    return AdaptiveCapController(
        cap=40,
        floor=5,
        decrease_factor=0.75,
        increase_step=2,
        recovery_interval_sec=30,
        cooldown_sec=60,
        clock=clock,
        sleeper=sleeper,
    )


@pytest.mark.asyncio
async def test_on_upstream_429_decreases_cap_with_floor():
    """Cap decrease should clamp at floor across repeated 429 calls."""
    clock = FakeClock(0.0)
    controller = _build_controller(clock, ManualSleeper())

    for _ in range(20):
        await controller.on_upstream_429(retry_after=1)

    assert controller.current_cap == 5


@pytest.mark.asyncio
async def test_on_upstream_429_respects_max_cooldown_with_retry_after():
    """Cooldown should use max(retry_after, configured cooldown)."""
    clock = FakeClock(10.0)
    controller = _build_controller(clock, ManualSleeper())

    await controller.on_upstream_429(retry_after=120)
    snapshot = controller.status_snapshot()
    assert snapshot["cooldown_remaining_sec"] == 120.0

    clock.now = 20.0
    await controller.on_upstream_429(retry_after=10)
    snapshot = controller.status_snapshot()
    assert snapshot["cooldown_remaining_sec"] == 110.0


@pytest.mark.asyncio
async def test_recovery_loop_does_not_increment_during_cooldown():
    """Recovery should not change cap while cooldown is active."""
    clock = FakeClock(0.0)
    sleeper = ManualSleeper()
    controller = _build_controller(clock, sleeper)

    await controller.start()
    await controller.on_upstream_429(retry_after=90)  # cap drops to 30
    assert controller.current_cap == 30

    clock.now = 30.0
    await sleeper.tick()
    await asyncio.sleep(0)
    assert controller.current_cap == 30

    await controller.stop()


@pytest.mark.asyncio
async def test_recovery_loop_increments_and_stops_at_baseline_cap():
    """Recovery should add increase_step per tick and cap at baseline."""
    clock = FakeClock(0.0)
    sleeper = ManualSleeper()
    controller = _build_controller(clock, sleeper)

    await controller.start()
    await controller.on_upstream_429(retry_after=5)  # cooldown becomes 60
    assert controller.current_cap == 30

    # Past cooldown; each tick should add +2
    clock.now = 61.0
    await sleeper.tick(3)
    await asyncio.sleep(0)
    await asyncio.sleep(0)
    assert controller.current_cap == 36

    await sleeper.tick(10)
    await asyncio.sleep(0)
    await asyncio.sleep(0)
    assert controller.current_cap == 40

    await controller.stop()


@pytest.mark.asyncio
async def test_start_and_stop_manage_recovery_task():
    """Start should spawn task and stop should cancel cleanly."""
    clock = FakeClock(0.0)
    sleeper = ManualSleeper()
    controller = _build_controller(clock, sleeper)

    await controller.start()
    assert controller._recovery_task is not None
    assert controller._recovery_task.done() is False

    await controller.stop()
    assert controller._recovery_task is None


@pytest.mark.asyncio
async def test_concurrent_on_upstream_429_calls_are_safe():
    """Concurrent 429 handling should not race below floor."""
    clock = FakeClock(0.0)
    controller = _build_controller(clock, ManualSleeper())

    await asyncio.gather(
        *(controller.on_upstream_429(retry_after=1) for _ in range(100))
    )
    assert controller.current_cap == 5

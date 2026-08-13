"""Unit tests for bootstrap runtime controller."""

from __future__ import annotations

import asyncio
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest

import app.runtime.bootstrap as bootstrap_mod


class _NoopLock:
    """Simple async context manager used to bypass distributed lock logic."""

    def __init__(self, *args, **kwargs):
        """Initialize no-op lock."""

    async def __aenter__(self):
        """Enter context."""
        return self

    async def __aexit__(self, exc_type, exc, tb):
        """Exit context."""
        return False


class _BusyLock:
    """Async context manager that simulates distributed lock contention."""

    def __init__(self, *args, **kwargs):
        """Initialize busy lock."""

    async def __aenter__(self):
        """Raise lock-not-acquired."""
        raise bootstrap_mod.BootstrapLockNotAcquired("busy")

    async def __aexit__(self, exc_type, exc, tb):
        """Exit context."""
        return False


@pytest.mark.asyncio
async def test_controller_basics() -> None:
    """Controller exposes stable default status properties."""
    controller = bootstrap_mod.BootstrapController()
    assert controller.is_complete() is False
    assert controller.is_running() is False
    assert controller.last_error is None
    await controller.wait_complete()


@pytest.mark.asyncio
async def test_trigger_runs_once_when_task_active(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Trigger should return False when an existing task is still running."""
    controller = bootstrap_mod.BootstrapController()

    async def _never() -> None:
        await asyncio.sleep(3600)

    controller._task = asyncio.create_task(_never())
    try:
        started = await controller.trigger(lambda: SimpleNamespace(run=AsyncMock()))
        assert started is False
    finally:
        controller._task.cancel()
        with pytest.raises(asyncio.CancelledError):
            await controller._task


@pytest.mark.asyncio
async def test_trigger_and_wait_complete(monkeypatch: pytest.MonkeyPatch) -> None:
    """Trigger should create task and wait_complete should await it."""
    monkeypatch.setattr(bootstrap_mod, "RedisBootstrapLock", _NoopLock)
    controller = bootstrap_mod.BootstrapController()
    sm = SimpleNamespace(run=AsyncMock(return_value=None))
    started = await controller.trigger(lambda: sm)
    assert started is True
    assert controller.is_running() is True
    await controller.wait_complete()
    sm.run.assert_awaited_once()
    assert controller.is_running() is False


@pytest.mark.asyncio
async def test_trigger_lock_confirmed_returns_true_when_lock_acquired(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Lock-confirmed trigger should report success when lock is acquired."""
    monkeypatch.setattr(bootstrap_mod, "RedisBootstrapLock", _NoopLock)
    controller = bootstrap_mod.BootstrapController()
    sm = SimpleNamespace(run=AsyncMock(return_value=None))
    started = await controller.trigger_lock_confirmed(lambda: sm)
    assert started is True
    await controller.wait_complete()
    sm.run.assert_awaited_once()


@pytest.mark.asyncio
async def test_trigger_lock_confirmed_returns_false_when_lock_busy(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Lock-confirmed trigger should return False when lock is already owned."""
    monkeypatch.setattr(bootstrap_mod, "RedisBootstrapLock", _BusyLock)
    controller = bootstrap_mod.BootstrapController()
    sm = SimpleNamespace(run=AsyncMock(return_value=None))
    started = await controller.trigger_lock_confirmed(lambda: sm)
    assert started is False
    await controller.wait_complete()
    sm.run.assert_not_awaited()


@pytest.mark.asyncio
async def test_run_executes_factory_under_lock(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Run should invoke factory then StartupManager.run inside lock context."""
    monkeypatch.setattr(bootstrap_mod, "RedisBootstrapLock", _NoopLock)
    controller = bootstrap_mod.BootstrapController()
    sm = SimpleNamespace(run=AsyncMock(return_value=None))
    await controller.run(lambda: sm)
    sm.run.assert_awaited_once()


@pytest.mark.asyncio
async def test_run_handles_lock_not_acquired(monkeypatch: pytest.MonkeyPatch) -> None:
    """_run should swallow lock-not-acquired and not set last_error."""
    controller = bootstrap_mod.BootstrapController()
    monkeypatch.setattr(
        controller,
        "_run_with_lock",
        AsyncMock(side_effect=bootstrap_mod.BootstrapLockNotAcquired()),
    )
    await controller._run(lambda: SimpleNamespace(run=AsyncMock()))
    assert controller.last_error is None
    assert controller._last_finished_at is not None


@pytest.mark.asyncio
async def test_run_handles_lock_ownership_lost(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """_run should set status error and re-raise ownership-lost exception."""
    controller = bootstrap_mod.BootstrapController()
    monkeypatch.setattr(
        controller,
        "_run_with_lock",
        AsyncMock(side_effect=bootstrap_mod.BootstrapLockOwnershipLost("lost")),
    )
    set_status_error = AsyncMock(return_value=None)
    monkeypatch.setattr(bootstrap_mod, "set_status_error", set_status_error)
    with pytest.raises(bootstrap_mod.BootstrapLockOwnershipLost):
        await controller._run(lambda: SimpleNamespace(run=AsyncMock()))
    assert controller.last_error is not None
    set_status_error.assert_awaited_once()


@pytest.mark.asyncio
async def test_run_handles_generic_exception(monkeypatch: pytest.MonkeyPatch) -> None:
    """_run should set status error and re-raise generic failures."""
    controller = bootstrap_mod.BootstrapController()
    monkeypatch.setattr(
        controller, "_run_with_lock", AsyncMock(side_effect=RuntimeError("boom"))
    )
    set_status_error = AsyncMock(return_value=None)
    monkeypatch.setattr(bootstrap_mod, "set_status_error", set_status_error)
    with pytest.raises(RuntimeError):
        await controller._run(lambda: SimpleNamespace(run=AsyncMock()))
    assert controller.last_error is not None
    set_status_error.assert_awaited_once()


@pytest.mark.asyncio
async def test_run_sets_exception_on_lock_confirmation_for_generic_error(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Generic failures should be reflected on lock confirmation future."""
    controller = bootstrap_mod.BootstrapController()
    monkeypatch.setattr(
        controller, "_run_with_lock", AsyncMock(side_effect=RuntimeError("boom"))
    )
    monkeypatch.setattr(bootstrap_mod, "set_status_error", AsyncMock(return_value=None))
    fut = asyncio.get_running_loop().create_future()

    with pytest.raises(RuntimeError):
        await controller._run(
            lambda: SimpleNamespace(run=AsyncMock()),
            lock_confirmation=fut,
        )

    assert fut.done() is True
    assert isinstance(fut.exception(), RuntimeError)


@pytest.mark.asyncio
async def test_run_sets_false_on_lock_confirmation_when_no_lock_callback_fired(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """If lock callback is never fired, finally should resolve future False."""
    controller = bootstrap_mod.BootstrapController()
    monkeypatch.setattr(controller, "_run_with_lock", AsyncMock(return_value=None))
    fut = asyncio.get_running_loop().create_future()

    await controller._run(
        lambda: SimpleNamespace(run=AsyncMock()),
        lock_confirmation=fut,
    )

    assert fut.done() is True
    assert fut.result() is False


def test_on_done_swallows_task_exception() -> None:
    """Done callback should consume task exceptions without propagating."""
    loop = asyncio.new_event_loop()
    try:
        fut = loop.create_future()
        fut.set_exception(RuntimeError("done boom"))
        bootstrap_mod.BootstrapController._on_done(fut)  # type: ignore[arg-type]
    finally:
        loop.close()

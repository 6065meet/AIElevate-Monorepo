from __future__ import annotations

import asyncio
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import pytest

from app.core.config import settings
from app.executor.denied_claims.control_service import DeniedClaimsControlService
from app.executor.denied_claims.runtime import ReadyQueueDispatcherRuntime
from app.executor.denied_claims.scheduler_runtime import (
    DeniedClaimsSchedulerRuntime,
)
from app.queue.background_tasks import BackgroundTaskRegistry
from app.queue.models import QueueExecutionItem
from app.runtime import app_runtime


@pytest.mark.asyncio
async def test_background_task_registry_drains_and_rejects_new_tasks() -> None:
    registry = BackgroundTaskRegistry()
    started = asyncio.Event()
    release = asyncio.Event()

    async def runner() -> None:
        started.set()
        await release.wait()

    task = registry.create("task-1", runner())
    await started.wait()

    assert registry.active_count() == 1
    assert registry.task_ids() == ["task-1"]

    registry.stop_accepting()
    with pytest.raises(RuntimeError, match="not accepting"):
        registry.create("task-2", runner())

    release.set()
    await registry.drain(timeout_s=0.1)
    await task
    assert registry.active_count() == 0


@pytest.mark.asyncio
async def test_worker_runtime_start_and_stop(monkeypatch) -> None:
    queue_service = SimpleNamespace()
    controls = SimpleNamespace(
        dispatch_enabled=AsyncMock(return_value=True),
        max_concurrent=AsyncMock(return_value=1),
    )
    runtime = ReadyQueueDispatcherRuntime(
        queue_service,
        controls=controls,
    )  # type: ignore[arg-type]
    drain = AsyncMock()
    monkeypatch.setattr(runtime.registry, "drain", drain)

    async def wait_forever() -> None:
        await asyncio.Event().wait()

    monkeypatch.setattr(runtime, "_poll_loop", wait_forever)

    await runtime.start()

    assert runtime.registry.accepting is True
    assert runtime._loop_task is not None  # noqa: SLF001
    assert runtime.is_running is True

    await runtime.stop()

    assert runtime.registry.accepting is False
    assert runtime._loop_task is None  # noqa: SLF001
    assert runtime.is_running is False
    drain.assert_awaited_once_with(timeout_s=10.0)


@pytest.mark.asyncio
async def test_worker_runtime_reports_not_running_when_start_is_disabled(
    monkeypatch,
) -> None:
    runtime = ReadyQueueDispatcherRuntime(
        SimpleNamespace(),
        controls=SimpleNamespace(),
    )  # type: ignore[arg-type]
    monkeypatch.setattr(settings, "EXECUTOR_WORKER_ENABLED", False)

    await runtime.start()

    assert runtime.is_running is False
    assert runtime._loop_task is None  # noqa: SLF001


def test_app_runtime_reports_dispatcher_poll_loop_state(monkeypatch) -> None:
    monkeypatch.setattr(
        app_runtime,
        "_dispatcher_runtime",
        SimpleNamespace(is_running=False),
    )
    assert app_runtime.is_denied_claims_dispatcher_running() is False

    monkeypatch.setattr(
        app_runtime,
        "_dispatcher_runtime",
        SimpleNamespace(is_running=True),
    )
    assert app_runtime.is_denied_claims_dispatcher_running() is True


def test_app_runtime_reports_scheduler_state(monkeypatch) -> None:
    monkeypatch.setattr(
        app_runtime,
        "_scheduler_runtime",
        SimpleNamespace(is_running=False),
    )
    assert app_runtime.is_denied_claims_scheduler_running() is False

    monkeypatch.setattr(
        app_runtime,
        "_scheduler_runtime",
        SimpleNamespace(is_running=True),
    )
    assert app_runtime.is_denied_claims_scheduler_running() is True


@pytest.mark.asyncio
async def test_worker_run_item_completes_successfully(monkeypatch) -> None:
    queue_service = SimpleNamespace(
        redis_manager=object(),
        dispatch_queue_item=AsyncMock(),
    )
    runtime = ReadyQueueDispatcherRuntime(
        queue_service,
        controls=SimpleNamespace(
            dispatch_enabled=AsyncMock(return_value=True),
            max_concurrent=AsyncMock(return_value=1),
        ),
    )  # type: ignore[arg-type]
    item = QueueExecutionItem(
        org_id="org-1",
        queue_class="fresh",
        owner_id="owner-1",
        payload={
            "connection_id": "conn-1",
            "is_notes": True,
            "frequency": "hourly",
            "last_processed_at": "2026-04-27T00:00:00Z",
        },
    )

    async def fake_heartbeat(_: QueueExecutionItem) -> None:
        return None

    monkeypatch.setattr(runtime, "_heartbeat", fake_heartbeat)

    await runtime._run_item(item)  # noqa: SLF001

    queue_service.dispatch_queue_item.assert_awaited_once_with(item)


@pytest.mark.asyncio
async def test_worker_run_item_marks_failure_on_exception(monkeypatch) -> None:
    queue_service = SimpleNamespace(
        dispatch_queue_item=AsyncMock(side_effect=RuntimeError("boom")),
    )
    runtime = ReadyQueueDispatcherRuntime(
        queue_service,
        controls=SimpleNamespace(
            dispatch_enabled=AsyncMock(return_value=True),
            max_concurrent=AsyncMock(return_value=1),
        ),
    )  # type: ignore[arg-type]
    item = QueueExecutionItem(
        org_id="org-2",
        queue_class="fresh",
        owner_id="owner-2",
        payload={"connection_id": "conn-2"},
    )

    async def fake_heartbeat(_: QueueExecutionItem) -> None:
        return None

    monkeypatch.setattr(runtime, "_heartbeat", fake_heartbeat)

    with pytest.raises(RuntimeError, match="boom"):
        await runtime._run_item(item)  # noqa: SLF001


@pytest.mark.asyncio
async def test_worker_heartbeat_renews_once(monkeypatch) -> None:
    queue_service = SimpleNamespace(renew_lease=AsyncMock(return_value=True))
    runtime = ReadyQueueDispatcherRuntime(
        queue_service,
        controls=SimpleNamespace(
            dispatch_enabled=AsyncMock(return_value=True),
            max_concurrent=AsyncMock(return_value=1),
        ),
    )  # type: ignore[arg-type]
    item = QueueExecutionItem(
        org_id="org-3",
        queue_class="fresh",
        owner_id="owner-3",
        payload={},
    )
    sleep_calls = {"count": 0}

    async def fake_sleep(_: float) -> None:
        sleep_calls["count"] += 1
        raise asyncio.CancelledError

    monkeypatch.setattr(
        "app.executor.denied_claims.runtime.asyncio.sleep",
        fake_sleep,
    )

    with pytest.raises(asyncio.CancelledError):
        await runtime._heartbeat(item)  # noqa: SLF001

    assert sleep_calls["count"] == 1
    queue_service.renew_lease.assert_not_awaited()


@pytest.mark.asyncio
async def test_scheduler_runtime_registers_enqueue_job() -> None:
    queue_service = AsyncMock()
    controls = SimpleNamespace(
        scheduler_enabled=AsyncMock(return_value=True),
        sweep_interval_minutes=AsyncMock(return_value=5),
    )
    runtime = DeniedClaimsSchedulerRuntime(queue_service, controls=controls)

    await runtime.start()

    assert runtime._scheduler is not None  # noqa: SLF001
    assert runtime.is_running is True
    jobs = runtime._scheduler.get_jobs()  # noqa: SLF001
    assert len(jobs) == 1
    assert jobs[0].id == "executor-enqueue-sweep"

    await runtime.stop()
    assert runtime.is_running is False


@pytest.mark.asyncio
async def test_scheduler_runtime_start_is_noop_when_globally_disabled(
    monkeypatch,
) -> None:
    queue_service = AsyncMock()
    controls = SimpleNamespace(
        scheduler_enabled=AsyncMock(return_value=True),
        sweep_interval_minutes=AsyncMock(return_value=5),
    )
    runtime = DeniedClaimsSchedulerRuntime(queue_service, controls=controls)
    monkeypatch.setattr(
        "app.executor.denied_claims.scheduler_runtime.settings.EXECUTOR_SCHEDULER_ENABLED",
        False,
    )

    await runtime.start()

    assert runtime._scheduler is None  # noqa: SLF001
    assert runtime.is_running is False


@pytest.mark.asyncio
async def test_scheduler_runtime_run_sweep_uses_scheduler_source() -> None:
    queue_service = AsyncMock()
    controls = SimpleNamespace(
        scheduler_enabled=AsyncMock(return_value=True),
        sweep_interval_minutes=AsyncMock(return_value=5),
    )
    runtime = DeniedClaimsSchedulerRuntime(queue_service, controls=controls)

    await runtime._run_sweep()  # noqa: SLF001

    queue_service.run_enqueue_sweep.assert_awaited_once_with(trigger_source="scheduler")


@pytest.mark.asyncio
async def test_scheduler_runtime_skips_when_disabled() -> None:
    queue_service = AsyncMock()
    controls = SimpleNamespace(
        scheduler_enabled=AsyncMock(return_value=False),
        sweep_interval_minutes=AsyncMock(return_value=5),
    )
    runtime = DeniedClaimsSchedulerRuntime(queue_service, controls=controls)

    await runtime._run_sweep()  # noqa: SLF001

    queue_service.run_enqueue_sweep.assert_not_awaited()


@pytest.mark.asyncio
async def test_scheduler_runtime_stop_is_noop_when_not_started() -> None:
    queue_service = AsyncMock()
    controls = SimpleNamespace(
        scheduler_enabled=AsyncMock(return_value=True),
        sweep_interval_minutes=AsyncMock(return_value=5),
    )
    runtime = DeniedClaimsSchedulerRuntime(queue_service, controls=controls)

    await runtime.stop()

    assert runtime._scheduler is None  # noqa: SLF001


@pytest.mark.asyncio
async def test_scheduler_runtime_refreshes_interval_from_controls() -> None:
    queue_service = AsyncMock()
    controls = SimpleNamespace(
        scheduler_enabled=AsyncMock(return_value=True),
        sweep_interval_minutes=AsyncMock(side_effect=[5, 10]),
    )
    runtime = DeniedClaimsSchedulerRuntime(queue_service, controls=controls)

    await runtime.start()
    await runtime.refresh_schedule()

    jobs = runtime._scheduler.get_jobs()  # noqa: SLF001
    assert len(jobs) == 1
    assert jobs[0].trigger.interval.total_seconds() == 600

    await runtime.stop()


@pytest.mark.asyncio
async def test_scheduler_runtime_refresh_is_noop_when_not_started() -> None:
    queue_service = AsyncMock()
    controls = SimpleNamespace(
        scheduler_enabled=AsyncMock(return_value=True),
        sweep_interval_minutes=AsyncMock(return_value=5),
    )
    runtime = DeniedClaimsSchedulerRuntime(queue_service, controls=controls)

    await runtime.refresh_schedule()

    assert runtime._scheduler is None  # noqa: SLF001


@pytest.mark.asyncio
async def test_control_service_initializes_defaults_and_accessors() -> None:
    service = DeniedClaimsControlService(
        redis_manager=SimpleNamespace(client=object()),  # type: ignore[arg-type]
    )
    service._state = SimpleNamespace(  # noqa: SLF001
        get_json=AsyncMock(return_value=None),
        set_json=AsyncMock(),
    )

    snapshot = await service.snapshot()

    assert snapshot["max_concurrent"] >= 0
    assert snapshot["scheduler_enabled"] is True
    assert snapshot["dispatch_enabled"] is True
    assert (
        snapshot["sweep_interval_minutes"] == settings.EXECUTOR_SWEEP_INTERVAL_MINUTES
    )
    assert await service.scheduler_enabled() is True
    assert await service.dispatch_enabled() is True
    assert (
        await service.sweep_interval_minutes()
        == settings.EXECUTOR_SWEEP_INTERVAL_MINUTES
    )
    service._state.set_json.assert_awaited()  # noqa: SLF001


@pytest.mark.asyncio
async def test_control_service_update_clamps_values() -> None:
    service = DeniedClaimsControlService(
        redis_manager=SimpleNamespace(client=object()),  # type: ignore[arg-type]
    )
    service._state = SimpleNamespace(  # noqa: SLF001
        get_json=AsyncMock(
            return_value={
                "max_concurrent": 3,
                "scheduler_enabled": True,
                "dispatch_enabled": True,
                "sweep_interval_minutes": 5,
            }
        ),
        set_json=AsyncMock(),
    )

    updated = await service.update(
        max_concurrent=-2,
        scheduler_enabled=False,
        dispatch_enabled=False,
        sweep_interval_minutes=0,
    )

    assert updated == {
        "max_concurrent": 0,
        "scheduler_enabled": False,
        "dispatch_enabled": False,
        "sweep_interval_minutes": 1,
    }
    service._state.set_json.assert_awaited_once()  # noqa: SLF001


@pytest.mark.asyncio
async def test_control_service_backfills_missing_new_fields() -> None:
    service = DeniedClaimsControlService(
        redis_manager=SimpleNamespace(client=object()),  # type: ignore[arg-type]
    )
    legacy_payload = {
        "max_concurrent": 3,
        "scheduler_enabled": True,
        "dispatch_paused": False,
    }
    service._state = SimpleNamespace(  # noqa: SLF001
        get_json=AsyncMock(return_value=legacy_payload),
        set_json=AsyncMock(),
    )

    snapshot = await service.snapshot()

    assert snapshot == {
        "max_concurrent": 3,
        "scheduler_enabled": True,
        "dispatch_enabled": True,
        "sweep_interval_minutes": settings.EXECUTOR_SWEEP_INTERVAL_MINUTES,
    }
    service._state.set_json.assert_awaited_once_with(  # noqa: SLF001
        service._key,  # noqa: SLF001
        snapshot,
    )


@pytest.mark.asyncio
async def test_app_runtime_queue_service_initializes_and_shuts_down(
    monkeypatch,
) -> None:
    queue_service = MagicMock()
    queue_service.run_enqueue_sweep = AsyncMock()
    worker_runtime = MagicMock()
    worker_runtime.start = AsyncMock()
    worker_runtime.stop = AsyncMock()
    scheduler_runtime = MagicMock()
    scheduler_runtime.start = AsyncMock()
    scheduler_runtime.stop = AsyncMock()
    manual_registry = MagicMock()
    manual_registry.drain = AsyncMock()

    def fake_create(task_id, coro):
        del task_id
        coro.close()
        return MagicMock()

    manual_registry.create = MagicMock(side_effect=fake_create)

    monkeypatch.setattr(app_runtime, "init_redis_runtime", AsyncMock())
    monkeypatch.setattr(app_runtime, "close_redis_runtime", AsyncMock())
    monkeypatch.setattr(app_runtime, "get_redis_manager", lambda: object())
    monkeypatch.setattr(app_runtime, "build_key_builder", lambda: object())
    monkeypatch.setattr(
        app_runtime,
        "configure_runtime_container",
        lambda redis_manager: SimpleNamespace(
            redis_manager=object(),
            workflow_manager=MagicMock(),
            runtime_coordinator=object(),
        ),
    )
    monkeypatch.setattr(app_runtime, "close_runtime_container", AsyncMock())
    monkeypatch.setattr(
        app_runtime,
        "get_denied_claims_runtime_coordinator",
        lambda: object(),
    )
    monkeypatch.setattr(
        app_runtime,
        "DeniedClaimsControlService",
        lambda *args, **kwargs: object(),
    )
    monkeypatch.setattr(
        app_runtime,
        "DeniedClaimsExecutorService",
        lambda *args, **kwargs: queue_service,
    )
    monkeypatch.setattr(
        app_runtime,
        "ReadyQueueDispatcherRuntime",
        lambda service, controls: worker_runtime,
    )
    monkeypatch.setattr(
        app_runtime,
        "DeniedClaimsSchedulerRuntime",
        lambda service, controls: scheduler_runtime,
    )
    monkeypatch.setattr(
        app_runtime,
        "BackgroundTaskRegistry",
        lambda: manual_registry,
    )

    await app_runtime.init_app_runtime()

    assert app_runtime.get_denied_claims_service() is queue_service
    assert app_runtime.get_denied_claims_dispatcher_runtime() is worker_runtime
    assert app_runtime.get_denied_claims_scheduler_runtime() is scheduler_runtime
    worker_runtime.start.assert_awaited_once()
    scheduler_runtime.start.assert_awaited_once()
    manual_registry.start.assert_called_once()

    await app_runtime.trigger_manual_sweep()
    queue_service.run_enqueue_sweep.assert_awaited_once_with(trigger_source="manual")
    app_runtime.start_manual_sweep()
    manual_registry.create.assert_called_once()

    await app_runtime.close_app_runtime()
    manual_registry.stop_accepting.assert_called_once()
    manual_registry.drain.assert_awaited_once_with(timeout_s=10.0)
    scheduler_runtime.stop.assert_awaited_once()
    worker_runtime.stop.assert_awaited_once()
    app_runtime.close_runtime_container.assert_awaited_once()
    app_runtime.close_redis_runtime.assert_awaited_once()


@pytest.mark.asyncio
async def test_dispatch_runtime_pauses_polling(monkeypatch) -> None:
    queue_service = SimpleNamespace(
        available_dispatch_slots=AsyncMock(return_value=1),
        dequeue_next_ready=AsyncMock(),
    )
    controls = SimpleNamespace(
        dispatch_enabled=AsyncMock(return_value=False),
        max_concurrent=AsyncMock(return_value=2),
    )
    runtime = ReadyQueueDispatcherRuntime(queue_service, controls=controls)  # type: ignore[arg-type]
    sleep_calls = {"count": 0}

    async def fake_sleep(_: float) -> None:
        sleep_calls["count"] += 1
        raise asyncio.CancelledError

    monkeypatch.setattr(
        "app.executor.denied_claims.runtime.asyncio.sleep",
        fake_sleep,
    )

    with pytest.raises(asyncio.CancelledError):
        await runtime._poll_loop()  # noqa: SLF001

    assert sleep_calls["count"] == 1
    queue_service.dequeue_next_ready.assert_not_awaited()

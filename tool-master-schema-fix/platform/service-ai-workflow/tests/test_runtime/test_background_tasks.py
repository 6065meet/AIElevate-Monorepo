"""Tests for background task shutdown coordination."""

import asyncio
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import pytest

from app.runtime import background_tasks as bt


@pytest.fixture(autouse=True)
def clear_registry():
    """Ensure task registry is clean between tests."""
    bt._TASKS.clear()
    bt._TASKS_BY_EXECUTION_ID.clear()
    yield
    bt._TASKS.clear()
    bt._TASKS_BY_EXECUTION_ID.clear()


@pytest.mark.asyncio
async def test_shutdown_persists_interrupt_requested(monkeypatch):
    """Shutdown should persist interrupt_requested when stop signal is set."""

    class _FakeController:
        def __init__(self, redis_client):
            self.redis_client = redis_client

        def request_stop(self, execution_id, reason):
            return True

    persisted = AsyncMock()
    monkeypatch.setattr(bt, "_persist_execution_status", persisted)

    import app.execution as execution_module

    monkeypatch.setattr(execution_module, "InterruptController", _FakeController)

    task = asyncio.create_task(asyncio.sleep(10))
    bt.register_background_task(
        task,
        pipeline_name="denied_claims_remediation",
        execution_id="exec-1",
        interruptible=True,
    )

    await bt.shutdown_background_tasks(
        redis_manager=SimpleNamespace(),
        interrupt_grace_seconds=0.0,
        cancel_wait_seconds=0.1,
    )

    statuses = [
        call.kwargs["status"].value
        for call in persisted.await_args_list
        if call.kwargs.get("execution_id") == "exec-1"
    ]
    assert "interrupt_requested" in statuses


@pytest.mark.asyncio
async def test_shutdown_persists_interrupted_for_cancelled_task(monkeypatch):
    """Shutdown should persist interrupted when task is cancelled."""
    persisted = AsyncMock()
    monkeypatch.setattr(bt, "_persist_execution_status", persisted)

    task = asyncio.create_task(asyncio.sleep(10))
    bt.register_background_task(
        task,
        pipeline_name="denied_claims_remediation",
        execution_id="exec-2",
        interruptible=True,
    )

    await bt.shutdown_background_tasks(
        redis_manager=None,
        interrupt_grace_seconds=0.0,
        cancel_wait_seconds=0.1,
    )

    statuses = [
        call.kwargs["status"].value
        for call in persisted.await_args_list
        if call.kwargs.get("execution_id") == "exec-2"
    ]
    assert "interrupted" in statuses


@pytest.mark.asyncio
async def test_cancel_background_task_by_execution_id():
    """Tracked tasks should be cancellable by execution ID."""
    task = asyncio.create_task(asyncio.sleep(10))
    bt.register_background_task(
        task,
        pipeline_name="denied_claims_remediation",
        execution_id="exec-cancel",
        interruptible=True,
    )

    assert bt.cancel_background_task("exec-cancel") is True

    with pytest.raises(asyncio.CancelledError):
        await task


@pytest.mark.asyncio
async def test_persist_execution_status_success(monkeypatch):
    """Test successful persistence of execution status."""
    mock_data_client = AsyncMock()
    mock_data_client.get_doc_properties.return_value = {
        "properties": {
            "organization_id": "org-1",
            "pipeline_name": "pipe-1",
        }
    }

    mock_recorder = MagicMock()
    mock_recorder.update_execution = AsyncMock()

    monkeypatch.setattr(
        "app.runtime.data_client_runtime.get_data_client_instance",
        lambda: mock_data_client,
    )
    monkeypatch.setattr(
        "app.runtime.data_client_runtime.get_relational_data_client_instance",
        lambda: AsyncMock(),
    )

    mock_create = AsyncMock(return_value=mock_recorder)
    monkeypatch.setattr(
        "app.runtime.execution_recording.create_execution_recorder",
        mock_create,
    )

    await bt._persist_execution_status(
        execution_id="exec-1",
        pipeline_name="pipe-1",
        status="running",
    )

    mock_recorder.update_execution.assert_awaited_once()


@pytest.mark.asyncio
async def test_persist_execution_status_relational_success(monkeypatch):
    """Relational mode loads execution properties from relational-data."""
    mock_data_client = AsyncMock()
    mock_relational_client = AsyncMock()
    mock_relational_client.get_row.return_value = {
        "id": "exec-1",
        "data": {
            "payload": {
                "organization_id": "org-1",
                "pipeline_name": "pipe-1",
                "last_step_id": "step-1",
                "last_step_name": "done",
                "nodes_passed": 2,
            }
        },
    }

    mock_recorder = MagicMock()
    mock_recorder.update_execution = AsyncMock()

    monkeypatch.setattr(
        "app.runtime.data_client_runtime.get_data_client_instance",
        lambda: mock_data_client,
    )
    monkeypatch.setattr(
        "app.runtime.data_client_runtime.get_relational_data_client_instance",
        lambda: mock_relational_client,
    )
    monkeypatch.setattr(
        "app.services.feature_flag_service.use_relational_db",
        AsyncMock(return_value=True),
    )
    mock_create = AsyncMock(return_value=mock_recorder)
    monkeypatch.setattr(
        "app.runtime.execution_recording.create_execution_recorder",
        mock_create,
    )

    await bt._persist_execution_status(
        execution_id="exec-1",
        pipeline_name="pipe-1",
        status="running",
    )

    mock_relational_client.get_row.assert_awaited_once_with("execution", "exec-1")
    mock_recorder.update_execution.assert_awaited_once()
    assert mock_recorder.update_execution.await_args.kwargs["nodes_passed"] == 2


@pytest.mark.asyncio
async def test_persist_execution_status_exception(monkeypatch):
    """Test exception handling in persist execution status."""
    mock_data_client = AsyncMock()
    mock_data_client.get_doc_properties.side_effect = Exception("DB error")

    monkeypatch.setattr(
        "app.runtime.data_client_runtime.get_data_client_instance",
        lambda: mock_data_client,
    )

    # Should not raise exception, but log warning
    await bt._persist_execution_status(
        execution_id="exec-1",
        pipeline_name="pipe-1",
        status="running",
    )


@pytest.mark.asyncio
async def test_cancel_background_task_not_found():
    """Cancel should return False if task not found."""
    assert bt.cancel_background_task("non-existent") is False


@pytest.mark.asyncio
async def test_shutdown_background_tasks_timeout(monkeypatch):
    """Test timeout in shutdown background tasks."""
    task = asyncio.create_task(asyncio.sleep(10))
    bt.register_background_task(
        task,
        pipeline_name="pipe-1",
        execution_id="exec-1",
        interruptible=True,
    )

    # Mock asyncio.wait_for to raise TimeoutError
    async def raise_timeout(*args, **kwargs):
        raise asyncio.TimeoutError()

    monkeypatch.setattr(asyncio, "wait_for", raise_timeout)

    await bt.shutdown_background_tasks(
        redis_manager=None,
        cancel_wait_seconds=0.1,
    )

    # Verify task was cancelled
    with pytest.raises(asyncio.CancelledError):
        await task

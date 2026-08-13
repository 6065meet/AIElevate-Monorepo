"""Unit tests for execution recorder behavior."""

import asyncio
from unittest.mock import AsyncMock

from library_ai_executions.execution_recorder import (
    ExecutionContext,
    ExecutionRecorder,
    ExecutionStatus,
    ExecutionStepStatus,
)


def _context(execution_id: str | None = None) -> ExecutionContext:
    return ExecutionContext(
        organization_id="org-1",
        pipeline_name="pipeline-1",
        execution_id=execution_id,
        claim_id="claim-1",
    )


def test_start_execution_creates_document_when_missing_id():
    data_client = AsyncMock()
    data_client.create_document.return_value = {"doc_id": "exec-123"}
    recorder = ExecutionRecorder(context=_context(), data_client=data_client)

    execution_id = asyncio.run(recorder.start_execution())

    assert execution_id == "exec-123"
    assert recorder.context.execution_id == "exec-123"
    data_client.create_document.assert_awaited_once()
    assert data_client.create_document.await_args.kwargs["refresh"] is False


def test_start_execution_marks_precreated_execution_running():
    data_client = AsyncMock()
    data_client.get_doc_properties.return_value = {"properties": {"id": "exec-123"}}
    recorder = ExecutionRecorder(context=_context("exec-123"), data_client=data_client)

    execution_id = asyncio.run(recorder.start_execution())

    assert execution_id == "exec-123"
    data_client.get_doc_properties.assert_awaited_once()
    data_client.update_document.assert_awaited_once()
    assert data_client.update_document.await_args.kwargs["refresh"] is False


def test_start_execution_default_status_is_started():
    """start_execution() with no args writes STARTED to the new document."""
    data_client = AsyncMock()
    data_client.create_document.return_value = {"doc_id": "exec-123"}
    recorder = ExecutionRecorder(context=_context(), data_client=data_client)

    asyncio.run(recorder.start_execution())

    call_args = data_client.create_document.await_args
    payload = call_args.args[1]
    assert payload["status"] == ExecutionStatus.STARTED.value


def test_start_execution_queued_initial_status():
    """start_execution(initial_status=QUEUED) writes queued to the new document."""
    data_client = AsyncMock()
    data_client.create_document.return_value = {"doc_id": "exec-456"}
    recorder = ExecutionRecorder(context=_context(), data_client=data_client)

    execution_id = asyncio.run(
        recorder.start_execution(initial_status=ExecutionStatus.QUEUED)
    )

    assert execution_id == "exec-456"
    call_args = data_client.create_document.await_args
    payload = call_args.args[1]
    assert payload["status"] == ExecutionStatus.QUEUED.value


def test_record_step_persists_single_terminal_step():
    data_client = AsyncMock()
    data_client.create_document.return_value = {"doc_id": "step-123"}
    recorder = ExecutionRecorder(context=_context("exec-123"), data_client=data_client)

    step_id = asyncio.run(
        recorder.record_step(
            step_uuid="step-uuid-1",
            step_name="formatter",
            status=ExecutionStepStatus.SUCCESS,
        )
    )

    assert step_id == "step-123"
    data_client.create_document.assert_awaited_once()
    assert data_client.create_document.await_args.kwargs["refresh"] is False


def test_record_steps_bulk_when_more_than_one():
    data_client = AsyncMock()
    recorder = ExecutionRecorder(context=_context("exec-123"), data_client=data_client)

    steps = [
        recorder._build_step_payload(
            step_uuid="step-1",
            step_name="one",
            status=ExecutionStepStatus.SUCCESS,
        ),
        recorder._build_step_payload(
            step_uuid="step-2",
            step_name="two",
            status=ExecutionStepStatus.FAILED,
            error={"type": "RuntimeError", "message": "boom"},
        ),
    ]

    step_ids = asyncio.run(recorder.record_steps(steps))

    assert step_ids == []
    data_client.bulk_create.assert_awaited_once()
    data_client.create_document.assert_not_called()
    assert data_client.bulk_create.await_args.kwargs["refresh"] is False


def test_record_steps_drops_non_terminal_status_payloads():
    data_client = AsyncMock()
    data_client.create_document.return_value = {"doc_id": "step-2"}
    recorder = ExecutionRecorder(context=_context("exec-123"), data_client=data_client)

    steps = [
        {
            "execution_id": "exec-123",
            "organization_id": "org-1",
            "pipeline_name": "pipeline-1",
            "claim_id": "claim-1",
            "step_uuid": "step-started",
            "step_name": "started-step",
            "component_name": None,
            "description": None,
            "status": "started",
            "timestamp": "2026-02-27T00:00:00+00:00",
            "error": None,
            "metadata": None,
        },
        recorder._build_step_payload(
            step_uuid="step-2",
            step_name="two",
            status=ExecutionStepStatus.SUCCESS,
        ),
    ]

    step_ids = asyncio.run(recorder.record_steps(steps))

    assert step_ids == ["step-2"]
    data_client.create_document.assert_awaited_once()
    data_client.bulk_create.assert_not_called()


def test_update_execution_sets_end_time_for_terminal_states():
    data_client = AsyncMock()
    recorder = ExecutionRecorder(context=_context("exec-123"), data_client=data_client)

    asyncio.run(
        recorder.update_execution(
            last_step_id="step-uuid-9",
            last_step_name="complete",
            nodes_passed=9,
            status=ExecutionStatus.SUCCESS,
        )
    )

    data_client.update_document.assert_awaited_once()
    call = data_client.update_document.await_args
    payload = call.args[2]
    assert payload["status"] == "success"
    assert "end_time" in payload
    assert call.kwargs["refresh"] is False


def test_end_execution_marks_status_and_end_time():
    data_client = AsyncMock()
    recorder = ExecutionRecorder(context=_context("exec-123"), data_client=data_client)

    asyncio.run(
        recorder.end_execution(
            status=ExecutionStatus.FAILED,
            errors={"count": 1, "errored_steps": ["step-1"]},
        )
    )

    data_client.update_document.assert_awaited_once()
    call = data_client.update_document.await_args
    payload = call.args[2]
    assert payload["status"] == "failed"
    assert payload["errors"]["count"] == 1
    assert "end_time" in payload
    assert call.kwargs["refresh"] is False

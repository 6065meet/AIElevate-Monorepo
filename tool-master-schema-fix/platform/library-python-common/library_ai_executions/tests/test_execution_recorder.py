"""Unit tests for execution recorder behavior."""

import asyncio
from unittest.mock import AsyncMock

from library_ai_executions.execution_recorder import (
    ExecutionContext,
    ExecutionRecorder,
    ExecutionStatus,
    ExecutionStepStatus,
)

RELATIONAL_UPDATE_CALL_COUNT = 2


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


def test_start_execution_creates_relational_row_when_client_supplied():
    relational_client = AsyncMock()

    async def create_row(_table, payload):
        return {"id": payload["id"]}

    relational_client.create_row.side_effect = create_row
    recorder = ExecutionRecorder(
        context=_context(),
        data_client=AsyncMock(),
        relational_client=relational_client,
    )

    execution_id = asyncio.run(recorder.start_execution())

    assert execution_id
    relational_client.create_row.assert_awaited_once()
    table, payload = relational_client.create_row.await_args.args
    assert table == "execution"
    assert payload["id"] == execution_id
    assert payload["organization_id"] == "org-1"
    assert payload["payload"]["id"] == execution_id
    assert payload["payload"]["organization_id"] == "org-1"


def test_start_execution_marks_relational_precreated_execution_running():
    relational_client = AsyncMock()
    relational_client.get_row.return_value = {
        "id": "exec-uuid",
        "data": {
            "organization_id": "org-1",
            "pipeline_name": "pipeline-1",
            "last_step_id": "",
            "nodes_passed": 0,
            "last_step_name": "",
            "status": "queued",
            "start_time": "2026-02-27T00:00:00+00:00",
            "payload": {
                "organization_id": "org-1",
                "pipeline_name": "pipeline-1",
                "last_step_id": "",
                "nodes_passed": 0,
                "last_step_name": "",
                "status": "queued",
                "start_time": "2026-02-27T00:00:00+00:00",
            },
        },
    }
    recorder = ExecutionRecorder(
        context=_context("exec-uuid"),
        data_client=AsyncMock(),
        relational_client=relational_client,
    )

    execution_id = asyncio.run(recorder.start_execution())

    assert execution_id == "exec-uuid"
    relational_client.update_row.assert_awaited_once()
    assert relational_client.update_row.await_args.args[0] == "execution"
    assert relational_client.update_row.await_args.args[2]["status"] == "running"


def test_record_step_persists_relational_step():
    relational_client = AsyncMock()
    relational_client.create_row.return_value = {"id": "step-uuid"}
    recorder = ExecutionRecorder(
        context=_context("exec-uuid"),
        data_client=AsyncMock(),
        relational_client=relational_client,
    )

    step_id = asyncio.run(
        recorder.record_step(
            step_uuid="step-uuid-1",
            step_name="formatter",
            status=ExecutionStepStatus.SUCCESS,
        )
    )

    assert step_id == "step-uuid"
    relational_client.create_row.assert_awaited_once()
    table, payload = relational_client.create_row.await_args.args
    assert table == "execution_step"
    assert payload["execution_id"] == "exec-uuid"
    assert payload["payload"]["step_name"] == "formatter"


def test_record_steps_bulk_persists_relational_steps():
    relational_client = AsyncMock()
    relational_client.bulk_create.return_value = {
        "rows_created": 2,
        "ids": ["row-1", "row-2"],
    }
    recorder = ExecutionRecorder(
        context=_context("exec-uuid"),
        data_client=AsyncMock(),
        relational_client=relational_client,
    )
    steps = [
        recorder._build_step_payload("step-1", "one", ExecutionStepStatus.SUCCESS),
        recorder._build_step_payload("step-2", "two", ExecutionStepStatus.FAILED),
    ]

    step_ids = asyncio.run(recorder.record_steps(steps))

    assert step_ids == ["row-1", "row-2"]
    relational_client.bulk_create.assert_awaited_once()
    assert relational_client.bulk_create.await_args.args[0] == "execution_step"


def test_update_and_end_execution_use_relational_update():
    relational_client = AsyncMock()
    relational_client.get_row.return_value = {
        "id": "exec-uuid",
        "data": {
            "organization_id": "org-1",
            "pipeline_name": "pipeline-1",
            "last_step_id": "",
            "nodes_passed": 0,
            "last_step_name": "",
            "status": "running",
            "start_time": "2026-02-27T00:00:00+00:00",
            "payload": {
                "organization_id": "org-1",
                "pipeline_name": "pipeline-1",
                "last_step_id": "",
                "nodes_passed": 0,
                "last_step_name": "",
                "status": "running",
                "start_time": "2026-02-27T00:00:00+00:00",
            },
        },
    }
    recorder = ExecutionRecorder(
        context=_context("exec-uuid"),
        data_client=AsyncMock(),
        relational_client=relational_client,
    )

    asyncio.run(
        recorder.update_execution(
            last_step_id="step-1",
            last_step_name="done",
            nodes_passed=1,
            status=ExecutionStatus.SUCCESS,
        )
    )
    asyncio.run(recorder.end_execution(status=ExecutionStatus.FAILED))

    assert relational_client.update_row.await_count == RELATIONAL_UPDATE_CALL_COUNT
    first_payload = relational_client.update_row.await_args_list[0].args[2]
    assert first_payload["last_step_id"] == "step-1"
    assert "end_time" in first_payload

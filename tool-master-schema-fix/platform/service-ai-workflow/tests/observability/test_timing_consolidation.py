"""Focused tests for consolidated timing persistence in execution steps."""

from __future__ import annotations

import asyncio
import json
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from library_ai_executions import ExecutionContext, ExecutionStatus, ExecutionStepStatus

from app.observability.component_timing_buffer import ComponentTimingBuffer
from app.observability.context import reset_llm_metrics, restore_llm_metrics
from app.observability.haystack_tracer import HaystackExecutionTracer
from app.observability.span import ExecutionSpan
from app.observability.span_recording import SpanRecordingCoordinator, SpanRecordingInfo


@pytest.fixture
def execution_context_obj() -> ExecutionContext:
    """Create a standard execution context for observability tests."""
    return ExecutionContext(
        execution_id="exec-123",
        organization_id="org-123",
        pipeline_name="denied_claims_remediation",
        claim_id="claim-123",
    )


@pytest.mark.asyncio
async def test_component_timing_buffer_writes_to_execution_steps() -> None:
    """Buffered timing docs should bulk-write into execution_steps by step UUID."""
    data_client = AsyncMock()
    buffer = ComponentTimingBuffer(
        redis_client=None,
        data_client=data_client,
        timing_buffer_namespace=MagicMock(),
    )

    await buffer._write_documents(
        [
            {
                "step_uuid": "step-1",
                "execution_id": "exec-123",
                "timing_scope": "service_line_subcomponent",
            }
        ]
    )

    data_client.bulk_update_documents.assert_awaited_once()
    call = data_client.bulk_update_documents.await_args
    assert call.kwargs["index"] == "execution_steps"
    assert call.kwargs["documents"] == [
        {
            "_id": "step-1",
            "body": {
                "step_uuid": "step-1",
                "execution_id": "exec-123",
                "timing_scope": "service_line_subcomponent",
            },
        }
    ]


@pytest.mark.asyncio
async def test_component_timing_buffer_writes_relational_steps(monkeypatch) -> None:
    """Relational mode sends timing payloads through ExecutionRecorder."""
    monkeypatch.setattr(
        "app.observability.component_timing_buffer.use_relational_db",
        AsyncMock(return_value=True),
    )
    recorder = AsyncMock()
    factory = AsyncMock(return_value=recorder)
    data_client = AsyncMock()
    buffer = ComponentTimingBuffer(
        redis_client=None,
        data_client=data_client,
        timing_buffer_namespace=MagicMock(),
        execution_recorder_factory=factory,
    )
    timing_payload = {
        "step_uuid": "step-1",
        "execution_id": "exec-123",
        "organization_id": "org-123",
        "pipeline_name": "pipe",
        "claim_id": "claim-123",
    }

    await buffer._write_documents([timing_payload])

    factory.assert_awaited_once()
    context = factory.call_args.args[0]
    assert context.execution_id == "exec-123"
    assert context.organization_id == "org-123"
    assert context.pipeline_name == "pipe"
    assert context.claim_id == "claim-123"
    recorder.record_steps.assert_awaited_once_with([timing_payload])
    data_client.bulk_update_documents.assert_not_called()


@pytest.mark.asyncio
async def test_component_timing_buffer_noop_paths() -> None:
    """No-op branches should leave state clean and avoid writes."""
    data_client = AsyncMock()
    buffer = ComponentTimingBuffer(
        redis_client=None,
        data_client=data_client,
        timing_buffer_namespace=MagicMock(),
    )
    buffer.last_timing_flush["exec-123"] = 1.0
    buffer.timing_counts["exec-123"] = 1
    buffer.flush_locks["exec-123"] = asyncio.Lock()

    buffer.clear_execution(None)
    assert "exec-123" in buffer.timing_counts

    buffer.clear_execution("exec-123")
    assert "exec-123" not in buffer.last_timing_flush
    assert "exec-123" not in buffer.timing_counts
    assert "exec-123" not in buffer.flush_locks

    await buffer._write_documents([])
    data_client.bulk_update_documents.assert_not_called()


@pytest.mark.asyncio
async def test_component_timing_buffer_buffer_timing_without_redis() -> None:
    """Without Redis, buffer_timing writes immediately."""
    buffer = ComponentTimingBuffer(
        redis_client=None,
        data_client=AsyncMock(),
        timing_buffer_namespace=MagicMock(),
    )
    buffer._write_documents = AsyncMock()
    payload = {"execution_id": "exec-123", "step_uuid": "step-1"}

    await buffer.buffer_timing("exec-123", payload)

    assert buffer.timing_counts["exec-123"] == 1
    buffer._write_documents.assert_awaited_once_with([payload])


@pytest.mark.asyncio
async def test_component_timing_buffer_buffer_timing_with_redis() -> None:
    """Buffered timing writes should enqueue Redis payloads and set expiry."""
    redis_client = AsyncMock()
    redis_client.client = AsyncMock()
    namespace = MagicMock(key=MagicMock(return_value="timing-key"))
    buffer = ComponentTimingBuffer(
        redis_client=redis_client,
        data_client=AsyncMock(),
        timing_buffer_namespace=namespace,
    )

    await buffer.buffer_timing("exec-123", {"step_uuid": "step-1"})

    redis_client.client.rpush.assert_awaited_once()
    redis_client.client.expire.assert_awaited_once()
    assert buffer.timing_counts["exec-123"] == 1


@pytest.mark.asyncio
async def test_component_timing_buffer_flush_filters_bad_payloads() -> None:
    """Flush should drop malformed and mismatched payloads before writing."""
    redis_client = AsyncMock()
    redis_client.client = AsyncMock()
    redis_client.client.lrange.return_value = [
        "not-json",
        json.dumps({"execution_id": "wrong-exec", "step_uuid": "wrong-step"}),
        json.dumps(
            {
                "execution_id": "exec-123",
                "step_uuid": "good-step",
                "timing_scope": "pipeline_component",
            }
        ),
    ]
    buffer = ComponentTimingBuffer(
        redis_client=redis_client,
        data_client=AsyncMock(),
        timing_buffer_namespace=MagicMock(key=MagicMock(return_value="timing-key")),
    )
    buffer._write_documents = AsyncMock()

    await buffer.flush_timing_buffer("exec-123")

    buffer._write_documents.assert_awaited_once_with(
        [
            {
                "execution_id": "exec-123",
                "step_uuid": "good-step",
                "timing_scope": "pipeline_component",
            }
        ]
    )
    redis_client.client.delete.assert_awaited_with("timing-key")


@pytest.mark.asyncio
async def test_component_timing_buffer_flush_deletes_when_all_payloads_drop() -> None:
    """Flush deletes the Redis key when every buffered payload is dropped."""
    redis_client = AsyncMock()
    redis_client.client = AsyncMock()
    redis_client.client.lrange.return_value = [
        "not-json",
        json.dumps({"execution_id": "wrong-exec", "step_uuid": "wrong-step"}),
    ]
    buffer = ComponentTimingBuffer(
        redis_client=redis_client,
        data_client=AsyncMock(),
        timing_buffer_namespace=MagicMock(key=MagicMock(return_value="timing-key")),
    )
    buffer._write_documents = AsyncMock()

    await buffer.flush_timing_buffer("exec-123")

    buffer._write_documents.assert_not_awaited()
    redis_client.client.delete.assert_awaited_once_with("timing-key")


@pytest.mark.asyncio
async def test_component_timing_buffer_flush_handles_non_redis_and_empty_cases() -> (
    None
):
    """Flush should no-op cleanly for missing IDs, no Redis, and empty lists."""
    buffer = ComponentTimingBuffer(
        redis_client=None,
        data_client=AsyncMock(),
        timing_buffer_namespace=MagicMock(),
    )

    await buffer.flush_timing_buffer(None)
    await buffer.flush_timing_buffer("exec-123")
    assert "exec-123" in buffer.last_timing_flush

    redis_client = AsyncMock()
    redis_client.client = AsyncMock()
    redis_client.client.lrange.return_value = []
    buffer = ComponentTimingBuffer(
        redis_client=redis_client,
        data_client=AsyncMock(),
        timing_buffer_namespace=MagicMock(key=MagicMock(return_value="timing-key")),
    )
    buffer._write_documents = AsyncMock()

    await buffer.flush_timing_buffer("exec-123")

    buffer._write_documents.assert_not_awaited()
    redis_client.client.delete.assert_not_awaited()


@pytest.mark.asyncio
async def test_component_timing_buffer_maybe_flush_and_write_failure() -> None:
    """Threshold flush and failed bulk responses should be handled correctly."""
    buffer = ComponentTimingBuffer(
        redis_client=AsyncMock(),
        data_client=AsyncMock(),
        timing_buffer_namespace=MagicMock(),
    )
    buffer.flush_timing_buffer = AsyncMock()

    await buffer.maybe_flush_timing_buffer(None)
    buffer.flush_timing_buffer.assert_not_awaited()

    buffer.timing_counts["exec-123"] = 1
    buffer.last_timing_flush["exec-123"] = 10_000_000.0
    with patch(
        "app.observability.component_timing_buffer.time.monotonic",
        return_value=10_000_000.0,
    ):
        await buffer.maybe_flush_timing_buffer("exec-123")
    buffer.flush_timing_buffer.assert_not_awaited()

    buffer.timing_counts["exec-123"] = 25
    with patch(
        "app.observability.component_timing_buffer.time.monotonic",
        return_value=10_000_000.0,
    ):
        await buffer.maybe_flush_timing_buffer("exec-123")
    buffer.flush_timing_buffer.assert_awaited_once_with("exec-123")

    failing_buffer = ComponentTimingBuffer(
        redis_client=None,
        data_client=AsyncMock(),
        timing_buffer_namespace=MagicMock(),
    )
    failing_buffer._data_client.bulk_update_documents.return_value = {"failed": 1}
    with pytest.raises(RuntimeError, match="failed timing document"):
        await failing_buffer._write_documents([{"step_uuid": "step-1"}])


@pytest.mark.asyncio
async def test_span_recording_success_includes_timing_fields(
    execution_context_obj: ExecutionContext,
) -> None:
    """Successful timed spans should enrich terminal step writes."""
    record_terminal_step = AsyncMock()
    coordinator = SpanRecordingCoordinator(
        context=execution_context_obj,
        track_recording_task=lambda *_args, **_kwargs: None,
        record_terminal_step=record_terminal_step,
        append_errored_step=lambda *_args, **_kwargs: {},
        set_final_status_hint=lambda *_args, **_kwargs: None,
        save_snapshot_from_exception=AsyncMock(),
    )
    token = reset_llm_metrics()
    try:
        info = SpanRecordingInfo(
            execution_id="exec-123",
            operation_name="haystack.component.run",
            step_uuid="step-123",
            component_name="coverage_analysis",
            component_description="Coverage analysis node",
            is_component_span=True,
            has_parent_span=False,
            current_count=1,
            started_at="2026-04-28T12:00:00+00:00",
            finished_at="2026-04-28T12:00:05+00:00",
            duration_ms=5000,
            parent_component_name="claim_formatter",
            parent_step_uuid="parent-step-1",
            should_record_timing=True,
        )

        await coordinator.record_success(info)
    finally:
        restore_llm_metrics(token)

    call = record_terminal_step.await_args
    assert call.kwargs["status"] == ExecutionStepStatus.SUCCESS
    assert call.kwargs["execution_status"] == ExecutionStatus.RUNNING
    assert call.kwargs["extra_fields"]["timing_scope"] == "pipeline_component"
    assert call.kwargs["extra_fields"]["duration_ms"] == 5000
    assert call.kwargs["extra_fields"]["parent_component"] == "claim_formatter"
    assert call.kwargs["extra_fields"]["parent_step_uuid"] == "parent-step-1"
    assert call.kwargs["extra_fields"]["environment"] is not None


@pytest.mark.asyncio
async def test_span_recording_failure_keeps_timing_fields_for_component(
    execution_context_obj: ExecutionContext,
) -> None:
    """Failed component spans should still emit timing metadata on the step."""
    record_terminal_step = AsyncMock()
    coordinator = SpanRecordingCoordinator(
        context=execution_context_obj,
        track_recording_task=lambda *_args, **_kwargs: None,
        record_terminal_step=record_terminal_step,
        append_errored_step=lambda *_args, **_kwargs: {
            "count": 1,
            "errored_steps": ["step-123"],
        },
        set_final_status_hint=lambda *_args, **_kwargs: None,
        save_snapshot_from_exception=AsyncMock(),
    )
    token = reset_llm_metrics()
    try:
        info = SpanRecordingInfo(
            execution_id="exec-123",
            operation_name="haystack.component.run",
            step_uuid="step-123",
            component_name="service_line_orchestrator",
            component_description=None,
            is_component_span=True,
            has_parent_span=False,
            current_count=1,
            started_at="2026-04-28T12:00:00+00:00",
            finished_at="2026-04-28T12:00:03+00:00",
            duration_ms=3000,
            parent_component_name=None,
            parent_step_uuid=None,
            should_record_timing=True,
        )

        await coordinator.record_failure(
            info,
            error_dict={"type": "RuntimeError", "message": "boom"},
            is_interrupt=False,
        )
    finally:
        restore_llm_metrics(token)

    call = record_terminal_step.await_args
    assert call.kwargs["status"] == ExecutionStepStatus.FAILED
    assert call.kwargs["execution_status"] == ExecutionStatus.RUNNING
    assert call.kwargs["extra_fields"]["timing_scope"] == "pipeline_component"
    assert call.kwargs["extra_fields"]["duration_ms"] == 3000


def test_span_recording_dispatch_recording_handles_loop_callbacks(
    execution_context_obj: ExecutionContext,
) -> None:
    """Dispatch should track tasks and tolerate task-result failures."""
    tracked: list[tuple[str, asyncio.Task]] = []
    coordinator = SpanRecordingCoordinator(
        context=execution_context_obj,
        track_recording_task=lambda execution_id, task: tracked.append(
            (execution_id, task)
        ),
        record_terminal_step=AsyncMock(),
        append_errored_step=lambda *_args, **_kwargs: {},
        set_final_status_hint=lambda *_args, **_kwargs: None,
        save_snapshot_from_exception=AsyncMock(),
    )

    task = MagicMock()
    callbacks: list = []
    task.add_done_callback.side_effect = callbacks.append
    task.result.side_effect = RuntimeError("boom")
    loop = MagicMock()
    loop.create_task.return_value = task
    coro = MagicMock()
    coro.close = MagicMock()

    with patch(
        "app.observability.span_recording.asyncio.get_running_loop",
        return_value=loop,
    ):
        coordinator.dispatch_recording(
            coro,
            action_label="step completion",
            operation_name="haystack.component.run",
        )

    assert tracked[0][0] == "exec-123"
    assert callbacks
    callbacks[0](task)


def test_span_recording_dispatch_recording_handles_create_task_failure(
    execution_context_obj: ExecutionContext,
) -> None:
    """Dispatch should close the coroutine when scheduling fails."""
    coordinator = SpanRecordingCoordinator(
        context=execution_context_obj,
        track_recording_task=lambda *_args, **_kwargs: None,
        record_terminal_step=AsyncMock(),
        append_errored_step=lambda *_args, **_kwargs: {},
        set_final_status_hint=lambda *_args, **_kwargs: None,
        save_snapshot_from_exception=AsyncMock(),
    )

    loop = MagicMock()
    loop.create_task.side_effect = RuntimeError("cannot schedule")
    coro = MagicMock()
    coro.close = MagicMock()

    with patch(
        "app.observability.span_recording.asyncio.get_running_loop",
        return_value=loop,
    ):
        coordinator.dispatch_recording(
            coro,
            action_label="step completion",
            operation_name="haystack.component.run",
        )

    coro.close.assert_called_once()


@pytest.mark.asyncio
async def test_record_component_timing_infers_parent_fields(
    execution_context_obj: ExecutionContext,
) -> None:
    """Nested timing records should infer parent component and active parent step."""
    tracer = HaystackExecutionTracer()
    tracer._component_timing_buffer.buffer_timing = AsyncMock()
    tracer._component_timing_buffer.maybe_flush_timing_buffer = AsyncMock()
    tracer.current_span = MagicMock()
    parent_span = ExecutionSpan("parent-step-123", "service_line_orchestrator")
    tracer.current_span.return_value = parent_span

    from datetime import UTC, datetime

    await tracer.record_component_timing(
        context=execution_context_obj,
        component_name="service_line_agent.tool_runner",
        timing_scope="service_line_subcomponent",
        started_at=datetime(2026, 4, 28, 12, 0, 0, tzinfo=UTC),
        finished_at=datetime(2026, 4, 28, 12, 0, 2, tzinfo=UTC),
        duration_ms=2000,
        status="success",
    )

    payload = tracer._component_timing_buffer.buffer_timing.await_args.args[1]
    assert payload["step_name"] == "service_line_agent.tool_runner"
    assert payload["timing_scope"] == "service_line_subcomponent"
    assert payload["parent_component"] == "service_line_agent"
    assert payload["parent_step_uuid"] == "parent-step-123"


@pytest.mark.asyncio
async def test_record_terminal_step_without_redis_uses_record_step_for_plain_steps(
    execution_context_obj: ExecutionContext,
) -> None:
    """Plain non-buffered steps should keep using record_step for compatibility."""
    tracer = HaystackExecutionTracer(redis_client=None)

    with pytest.MonkeyPatch.context() as mp:
        recorder_instance = MagicMock()
        recorder_instance._build_step_payload = MagicMock(
            return_value={
                "execution_id": "exec-123",
                "step_uuid": "step-123",
                "status": "success",
            }
        )
        recorder_instance.record_step = AsyncMock()
        recorder_instance.record_steps = AsyncMock()
        recorder_instance.update_execution = AsyncMock()
        recorder_cls = MagicMock(return_value=recorder_instance)
        mp.setattr("app.observability.haystack_tracer.ExecutionRecorder", recorder_cls)

        await tracer.record_terminal_step(
            execution_context_obj,
            step_uuid="step-123",
            step_name="haystack.component.run",
            status=ExecutionStepStatus.SUCCESS,
        )

    recorder_instance.record_step.assert_awaited_once()
    recorder_instance.record_steps.assert_not_called()


@pytest.mark.asyncio
async def test_record_terminal_step_without_redis_uses_record_steps_for_timed_steps(
    execution_context_obj: ExecutionContext,
) -> None:
    """Timed non-buffered steps should use record_steps to preserve extra fields."""
    tracer = HaystackExecutionTracer(redis_client=None)

    with pytest.MonkeyPatch.context() as mp:
        recorder_instance = MagicMock()
        recorder_instance._build_step_payload = MagicMock(
            return_value={
                "execution_id": "exec-123",
                "step_uuid": "step-123",
                "status": "success",
            }
        )
        recorder_instance.record_step = AsyncMock()
        recorder_instance.record_steps = AsyncMock()
        recorder_instance.update_execution = AsyncMock()
        recorder_cls = MagicMock(return_value=recorder_instance)
        mp.setattr("app.observability.haystack_tracer.ExecutionRecorder", recorder_cls)

        await tracer.record_terminal_step(
            execution_context_obj,
            step_uuid="step-123",
            step_name="coverage_analysis",
            status=ExecutionStepStatus.SUCCESS,
            component_name="coverage_analysis",
            extra_fields={"timing_scope": "pipeline_component", "duration_ms": 2000},
        )

    recorder_instance.record_steps.assert_awaited_once()
    recorder_instance.record_step.assert_not_called()

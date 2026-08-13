"""Tests for HaystackExecutionTracer global tracer pattern."""

import asyncio
import json
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from haystack import tracing
from haystack.tracing import Tracer
from library_ai_executions import (
    ExecutionContext,
    ExecutionRecorder,
    ExecutionStatus,
    ExecutionStepStatus,
)

from app.observability import ExecutionSpan, HaystackExecutionTracer
from app.observability.haystack_tracer import (
    MAX_ERRORED_STEPS_ENTRIES,
    execution_context,
)


@pytest.fixture
def mock_recorder():
    """Create a mock ExecutionRecorder."""
    recorder = AsyncMock(spec=ExecutionRecorder)
    recorder.initialize = AsyncMock()
    recorder.update_status = AsyncMock()
    recorder.add_step = AsyncMock()
    return recorder


@pytest.fixture
def execution_context_obj():
    """Create a test ExecutionContext."""
    return ExecutionContext(
        execution_id="test-exec-123",
        organization_id="test-org",
        pipeline_name="test-pipeline",
    )


@pytest.fixture
def setup_global_tracer():
    """Set up the global Haystack tracer for tests."""
    tracer = HaystackExecutionTracer()
    tracing.enable_tracing(tracer)
    yield tracer
    tracing.disable_tracing()


def test_global_tracer_is_instance_of_tracer():
    """Test that HaystackExecutionTracer can be instantiated and is a Tracer."""
    tracer = HaystackExecutionTracer()
    assert isinstance(tracer, Tracer)


def test_tracer_implements_haystack_tracer_interface():
    """Test that HaystackExecutionTracer implements Tracer interface."""
    tracer = HaystackExecutionTracer()
    assert isinstance(tracer, Tracer)
    assert hasattr(tracer, "trace")
    assert hasattr(tracer, "current_span")


def test_context_variables_initialized():
    """Test that context variable storage is initialized."""
    # Clear context
    HaystackExecutionTracer.reset_context(
        HaystackExecutionTracer.set_context(None) or None
    )
    assert HaystackExecutionTracer.get_context() is None


def test_set_and_get_context():
    """Test setting and getting execution context."""
    ctx = ExecutionContext(
        execution_id="exec-1",
        organization_id="org-1",
        pipeline_name="test-pipeline",
    )
    token = HaystackExecutionTracer.set_context(ctx)
    assert HaystackExecutionTracer.get_context() == ctx
    HaystackExecutionTracer.reset_context(token)


def test_reset_context_clears_value():
    """Test that reset_context clears the context."""
    ctx = ExecutionContext(
        execution_id="exec-1",
        organization_id="org-1",
        pipeline_name="test-pipeline",
    )
    token = HaystackExecutionTracer.set_context(ctx)
    HaystackExecutionTracer.reset_context(token)
    assert HaystackExecutionTracer.get_context() is None


def test_context_variable_isolation():
    """Test that context variables are properly isolated."""
    ctx1 = ExecutionContext(
        execution_id="exec-1",
        organization_id="org-1",
        pipeline_name="pipeline-1",
    )
    ctx2 = ExecutionContext(
        execution_id="exec-2",
        organization_id="org-2",
        pipeline_name="pipeline-2",
    )

    token1 = HaystackExecutionTracer.set_context(ctx1)
    token2 = HaystackExecutionTracer.set_context(ctx2)

    # ctx2 should be current
    assert HaystackExecutionTracer.get_context() == ctx2

    # Reset ctx2, ctx1 should be current
    HaystackExecutionTracer.reset_context(token2)
    assert HaystackExecutionTracer.get_context() == ctx1

    # Reset ctx1
    HaystackExecutionTracer.reset_context(token1)
    assert HaystackExecutionTracer.get_context() is None


def test_trace_context_manager():
    """Test that trace() works as a context manager."""
    tracer = HaystackExecutionTracer()

    # trace() should be a context manager (not async)
    with tracer.trace(operation_name="test_op") as span:
        assert span is not None


def test_current_span_returns_none():
    """Test that current_span() returns None (per Haystack 2.22 behavior)."""
    tracer = HaystackExecutionTracer()
    assert tracer.current_span() is None


def test_trace_without_context():
    """Test trace() yields no-op span when no context is set."""
    tracer = HaystackExecutionTracer()
    # Ensure no context is set
    HaystackExecutionTracer.reset_context(
        HaystackExecutionTracer.set_context(None) or None
    )

    with tracer.trace(operation_name="test_op") as span:
        assert isinstance(span, ExecutionSpan)
        assert span.step_name == "test_op"


def test_trace_without_execution_id():
    """Test trace() yields no-op span when execution_id not initialized."""
    tracer = HaystackExecutionTracer()
    ctx = ExecutionContext(
        execution_id=None,
        organization_id="org-1",
        pipeline_name="test-pipeline",
    )
    token = HaystackExecutionTracer.set_context(ctx)

    try:
        with tracer.trace(operation_name="test_op") as span:
            assert isinstance(span, ExecutionSpan)
            assert span.step_name == "test_op"
    finally:
        HaystackExecutionTracer.reset_context(token)


def test_trace_with_tags(setup_global_tracer):
    """Test trace() with tags set."""
    tracer = setup_global_tracer
    ctx = ExecutionContext(
        execution_id="exec-1",
        organization_id="org-1",
        pipeline_name="test-pipeline",
    )
    token = HaystackExecutionTracer.set_context(ctx)

    try:
        with patch(
            "app.observability.haystack_tracer.ExecutionRecorder"
        ) as mock_recorder_class:
            mock_recorder = AsyncMock()
            mock_recorder_class.return_value = mock_recorder

            tags = {"key1": "value1", "key2": "value2"}
            with tracer.trace(operation_name="test_op", tags=tags) as span:
                assert span.tags == tags
    finally:
        HaystackExecutionTracer.reset_context(token)


def test_trace_exception_handling(setup_global_tracer):
    """Test trace() handles exceptions during span recording."""
    tracer = setup_global_tracer
    ctx = ExecutionContext(
        execution_id="exec-1",
        organization_id="org-1",
        pipeline_name="test-pipeline",
    )
    token = HaystackExecutionTracer.set_context(ctx)

    try:
        with patch(
            "app.observability.haystack_tracer.ExecutionRecorder"
        ) as mock_recorder_class:
            mock_recorder = AsyncMock()
            mock_recorder.record_step.side_effect = RuntimeError("Recording failed")
            mock_recorder_class.return_value = mock_recorder

            # Should not raise, should yield span anyway
            with tracer.trace(operation_name="test_op") as span:
                assert isinstance(span, ExecutionSpan)
    finally:
        HaystackExecutionTracer.reset_context(token)


def test_trace_increments_step_counter(setup_global_tracer):
    """Test trace() increments per-execution step counter on completion."""
    tracer = setup_global_tracer
    ctx = ExecutionContext(
        execution_id="exec-1",
        organization_id="org-1",
        pipeline_name="test-pipeline",
    )
    token = HaystackExecutionTracer.set_context(ctx)

    try:
        with patch(
            "app.observability.haystack_tracer.ExecutionRecorder"
        ) as mock_recorder_class:
            mock_recorder = AsyncMock()
            mock_recorder_class.return_value = mock_recorder

            initial_counter = tracer._step_counters.get("exec-1", 0)
            with tracer.trace(operation_name="test_op"):
                pass
            assert tracer._step_counters["exec-1"] == initial_counter + 1
    finally:
        HaystackExecutionTracer.reset_context(token)


def test_trace_with_exception_in_create_task(setup_global_tracer):
    """Test trace() handles exception when creating tasks fails."""
    tracer = setup_global_tracer
    ctx = ExecutionContext(
        execution_id="exec-1",
        organization_id="org-1",
        pipeline_name="test-pipeline",
    )
    token = HaystackExecutionTracer.set_context(ctx)

    try:
        with patch(
            "app.observability.haystack_tracer.ExecutionRecorder"
        ) as mock_recorder_class:
            mock_recorder = AsyncMock()
            # Make create_task fail to trigger exception handler
            mock_recorder_class.return_value = mock_recorder

            with patch("asyncio.get_running_loop") as mock_get_loop:
                mock_loop = MagicMock()
                mock_loop.create_task.side_effect = RuntimeError("Create task failed")
                mock_get_loop.return_value = mock_loop

                # Should not raise, should yield span anyway
                with tracer.trace(operation_name="test_op") as span:
                    assert isinstance(span, ExecutionSpan)
    finally:
        HaystackExecutionTracer.reset_context(token)


@pytest.mark.asyncio
async def test_initialize_execution_with_existing_id(execution_context_obj):
    """Test initialize_execution returns existing execution_id."""
    tracer = HaystackExecutionTracer()
    execution_context_obj.execution_id = "existing-exec-123"

    result = await tracer.initialize_execution(execution_context_obj)

    assert result == "existing-exec-123"


@pytest.mark.asyncio
async def test_initialize_execution_creates_new_id(execution_context_obj):
    """Test initialize_execution creates new execution_id when None."""
    tracer = HaystackExecutionTracer()
    execution_context_obj.execution_id = None

    with patch(
        "app.observability.haystack_tracer.ExecutionRecorder"
    ) as mock_recorder_class:
        mock_recorder = AsyncMock()
        mock_recorder.start_execution.return_value = "new-exec-123"
        mock_recorder_class.return_value = mock_recorder

        result = await tracer.initialize_execution(execution_context_obj)

        assert result == "new-exec-123"
        assert execution_context_obj.execution_id == "new-exec-123"
        mock_recorder.start_execution.assert_called_once()


def test_trace_extracts_component_name_from_tags(setup_global_tracer):
    """Test trace() extracts component_name from tags and passes it to recorder."""
    tracer = setup_global_tracer
    ctx = ExecutionContext(
        execution_id="exec-1",
        organization_id="org-1",
        pipeline_name="test-pipeline",
    )
    token = HaystackExecutionTracer.set_context(ctx)

    try:
        with patch(
            "app.observability.haystack_tracer.ExecutionRecorder"
        ) as mock_recorder_class:
            mock_recorder = AsyncMock()
            mock_recorder_class.return_value = mock_recorder

            # Tags with component_name as Haystack provides it
            # See: haystack/core/pipeline/base.py _create_component_span()
            tags = {
                "haystack.component.name": "ClaimFormatterNode",
                "haystack.component.type": "custom",
                "other": "metadata",
            }

            with tracer.trace(
                operation_name="haystack.component.run", tags=tags
            ) as span:
                # Verify the span preserves existing tags (allow extra tags).
                for key, value in tags.items():
                    assert span.tags.get(key) == value

            mock_recorder.record_step.assert_called_once()
            call_args = mock_recorder.record_step.call_args
            assert call_args.kwargs["component_name"] == "ClaimFormatterNode"
            assert call_args.kwargs["step_name"] == "haystack.component.run"
            assert call_args.kwargs["status"] == ExecutionStepStatus.SUCCESS

    finally:
        HaystackExecutionTracer.reset_context(token)


def test_trace_handles_missing_component_name(setup_global_tracer):
    """Test trace() handles tags without component_name gracefully."""
    tracer = setup_global_tracer
    ctx = ExecutionContext(
        execution_id="exec-1",
        organization_id="org-1",
        pipeline_name="test-pipeline",
    )
    token = HaystackExecutionTracer.set_context(ctx)

    try:
        with patch(
            "app.observability.haystack_tracer.ExecutionRecorder"
        ) as mock_recorder_class:
            mock_recorder = AsyncMock()
            mock_recorder_class.return_value = mock_recorder

            # Tags without component_name
            tags = {"component_type": "retriever", "other": "metadata"}

            with tracer.trace(
                operation_name="haystack.async_pipeline.run", tags=tags
            ) as span:
                assert span.tags == tags

            mock_recorder.record_step.assert_called_once()
            call_args = mock_recorder.record_step.call_args
            assert call_args.kwargs["component_name"] is None
            assert call_args.kwargs["step_name"] == "haystack.async_pipeline.run"
            assert call_args.kwargs["status"] == ExecutionStepStatus.SUCCESS

    finally:
        HaystackExecutionTracer.reset_context(token)


def test_trace_records_failed_step_on_exception(setup_global_tracer):
    """Test trace() records failed step when component raises."""
    tracer = setup_global_tracer
    ctx = ExecutionContext(
        execution_id="exec-1",
        organization_id="org-1",
        pipeline_name="test-pipeline",
    )
    token = HaystackExecutionTracer.set_context(ctx)

    try:
        with patch(
            "app.observability.haystack_tracer.ExecutionRecorder"
        ) as mock_recorder_class:
            mock_recorder = AsyncMock()
            mock_recorder_class.return_value = mock_recorder

            with (
                pytest.raises(RuntimeError, match="boom"),
                tracer.trace(operation_name="test_op"),
            ):
                raise RuntimeError("boom")

            mock_recorder.record_step.assert_called_once()
            call_args = mock_recorder.record_step.call_args
            assert call_args.kwargs["status"] == ExecutionStepStatus.FAILED
            assert call_args.kwargs["step_name"] == "test_op"
            assert call_args.kwargs["error"] == {
                "type": "RuntimeError",
                "message": "boom",
            }

            mock_recorder.update_execution.assert_called_once()
            update_args = mock_recorder.update_execution.call_args
            assert update_args.kwargs["status"] == ExecutionStatus.RUNNING
            assert update_args.kwargs["last_step_name"] == "test_op"
            assert update_args.kwargs["errors"] == {
                "count": 1,
                "errored_steps": [call_args.kwargs["step_uuid"]],
            }
            assert tracer.get_final_status_hint("exec-1") == ExecutionStatus.FAILED
    finally:
        HaystackExecutionTracer.reset_context(token)


@pytest.mark.asyncio
async def test_failed_step_is_not_tracked_when_persistence_fails(setup_global_tracer):
    """A failed step UUID must not be exposed without a persisted step document."""
    tracer = setup_global_tracer
    context = ExecutionContext(
        execution_id="exec-persist-failure",
        organization_id="org-1",
        pipeline_name="test-pipeline",
    )
    recorder = AsyncMock()
    recorder.record_step.side_effect = RuntimeError("step storage unavailable")

    with patch(
        "app.observability.haystack_tracer.create_execution_recorder",
        new=AsyncMock(return_value=recorder),
    ), pytest.raises(RuntimeError, match="step storage unavailable"):
        await tracer.record_terminal_step(
            context,
            step_uuid="failed-step-uuid",
            step_name="failed_step",
            status=ExecutionStepStatus.FAILED,
            execution_status=ExecutionStatus.RUNNING,
        )

    assert tracer._errored_steps_by_execution.get("exec-persist-failure") is None


def test_trace_component_failure_keeps_execution_running(setup_global_tracer):
    """Component failures should not mark the whole execution failed mid-run."""
    tracer = setup_global_tracer
    ctx = ExecutionContext(
        execution_id="exec-component-failure",
        organization_id="org-1",
        pipeline_name="test-pipeline",
    )
    token = HaystackExecutionTracer.set_context(ctx)

    try:
        with patch(
            "app.observability.haystack_tracer.ExecutionRecorder"
        ) as mock_recorder_class:
            mock_recorder = AsyncMock()
            mock_recorder_class.return_value = mock_recorder

            with (
                pytest.raises(RuntimeError, match="boom"),
                tracer.trace(
                    operation_name="haystack.component.run",
                    tags={"haystack.component.name": "test_component"},
                ),
            ):
                raise RuntimeError("boom")

            mock_recorder.record_step.assert_called_once()
            call_args = mock_recorder.record_step.call_args
            assert call_args.kwargs["status"] == ExecutionStepStatus.FAILED

            mock_recorder.update_execution.assert_called_once()
            update_args = mock_recorder.update_execution.call_args
            assert update_args.kwargs["status"] == ExecutionStatus.RUNNING
            assert update_args.kwargs["last_component_name"] == "test_component"
            assert update_args.kwargs["errors"] == {
                "count": 1,
                "errored_steps": [call_args.kwargs["step_uuid"]],
            }
    finally:
        HaystackExecutionTracer.reset_context(token)


def test_trace_nested_pipeline_failure_keeps_execution_running(setup_global_tracer):
    """Nested sub-pipeline failures should not mark the whole execution failed."""
    tracer = setup_global_tracer
    ctx = ExecutionContext(
        execution_id="exec-nested-pipeline-failure",
        organization_id="org-1",
        pipeline_name="test-pipeline",
    )
    token = HaystackExecutionTracer.set_context(ctx)

    try:
        with patch(
            "app.observability.haystack_tracer.ExecutionRecorder"
        ) as mock_recorder_class:
            mock_recorder = AsyncMock()
            mock_recorder_class.return_value = mock_recorder

            with (
                tracer.trace(
                    operation_name="haystack.component.run",
                    tags={"haystack.component.name": "outer_component"},
                ),
                pytest.raises(RuntimeError, match="boom"),
                tracer.trace(operation_name="haystack.async_pipeline.run"),
            ):
                raise RuntimeError("boom")

            statuses = [
                call.kwargs["status"]
                for call in mock_recorder.update_execution.await_args_list
            ]
            assert ExecutionStatus.FAILED not in statuses
            assert ExecutionStatus.RUNNING in statuses
    finally:
        HaystackExecutionTracer.reset_context(token)


@pytest.mark.asyncio
async def test_running_state_set_and_clear_with_redis():
    """Set and clear running-state keys when Redis client is available."""
    redis_manager = AsyncMock()
    redis_manager.client = AsyncMock()
    tracer = HaystackExecutionTracer(redis_client=redis_manager)
    ctx = ExecutionContext(
        execution_id="exec-1",
        organization_id="org-1",
        pipeline_name="pipeline-1",
    )

    await tracer._set_running_state(ctx)
    await tracer._clear_running_state(ctx)

    redis_manager.client.set.assert_awaited_once()
    redis_manager.client.delete.assert_awaited_once_with(tracer._running_key("org-1"))


def test_tracer_redis_keys_use_service_prefix(monkeypatch):
    """Running and buffer keys should be namespaced under service name."""
    monkeypatch.setattr(
        "app.observability.haystack_tracer.settings.SERVICE_NAME",
        "service-ai-workflow",
    )
    tracer = HaystackExecutionTracer()

    assert (
        tracer._running_key("org-1") == "service-ai-workflow:pipeline-running:v1:org-1"
    )
    assert (
        tracer._step_buffer_key("exec-1")
        == "service-ai-workflow:execution-steps-buffer:v1:exec-1"
    )


@pytest.mark.asyncio
async def test_buffer_step_sets_ttl():
    """Buffered step lists should always refresh TTL."""
    redis_manager = AsyncMock()
    redis_manager.client = AsyncMock()
    tracer = HaystackExecutionTracer(redis_client=redis_manager)
    payload = {"step_uuid": "s1", "status": "success"}

    await tracer._buffer_step("exec-1", payload)

    key = tracer._step_buffer_key("exec-1")
    redis_manager.client.rpush.assert_awaited_once_with(key, json.dumps(payload))
    redis_manager.client.expire.assert_awaited_once()
    expire_args = redis_manager.client.expire.await_args.args
    assert expire_args[0] == key
    assert expire_args[1] > 0


@pytest.mark.asyncio
async def test_running_state_skip_without_execution_id():
    """Do not write running-state key when execution_id is missing."""
    redis_manager = AsyncMock()
    redis_manager.client = AsyncMock()
    tracer = HaystackExecutionTracer(redis_client=redis_manager)
    ctx = ExecutionContext(
        execution_id=None,
        organization_id="org-1",
        pipeline_name="pipeline-1",
    )

    await tracer._set_running_state(ctx)

    redis_manager.client.set.assert_not_called()


@pytest.mark.asyncio
async def test_flush_step_buffer_no_steps():
    """Skip flush write when Redis buffer has no serialized step payloads."""
    redis_manager = AsyncMock()
    redis_manager.client = AsyncMock()
    redis_manager.client.lrange = AsyncMock(return_value=[])
    tracer = HaystackExecutionTracer(redis_client=redis_manager)
    recorder = AsyncMock()

    await tracer._flush_step_buffer(recorder, "exec-1")

    redis_manager.client.delete.assert_not_called()
    recorder.record_steps.assert_not_called()


@pytest.mark.asyncio
async def test_flush_step_buffer_records_steps_and_evicts_error_cache():
    """Flushes buffered steps and caps errored-step cache size."""
    redis_manager = AsyncMock()
    redis_manager.client = AsyncMock()
    redis_manager.client.lrange = AsyncMock(
        return_value=[
            json.dumps(
                {
                    "execution_id": "exec-1",
                    "organization_id": "org-1",
                    "pipeline_name": "pipeline-1",
                    "step_uuid": "step-1",
                    "step_name": "node-1",
                    "status": "success",
                    "timestamp": "2025-01-01T00:00:00+00:00",
                }
            )
        ]
    )
    tracer = HaystackExecutionTracer(redis_client=redis_manager)
    recorder = AsyncMock()

    for idx in range(MAX_ERRORED_STEPS_ENTRIES + 2):
        tracer._errored_steps_by_execution[f"exec-{idx}"] = ["step"]

    await tracer._flush_step_buffer(recorder, "exec-1")

    recorder.record_steps.assert_awaited_once()
    recorder.update_execution.assert_awaited_once()
    update_kwargs = recorder.update_execution.await_args.kwargs
    assert update_kwargs["last_step_id"] == "step-1"
    assert update_kwargs["last_step_name"] == "node-1"
    assert update_kwargs["status"] == ExecutionStatus.RUNNING
    assert len(tracer._errored_steps_by_execution) <= MAX_ERRORED_STEPS_ENTRIES
    assert "exec-1" in tracer._last_step_flush


@pytest.mark.asyncio
async def test_buffered_step_added_during_flush_is_not_deleted():
    """An append waits for an active flush and is saved by the next flush."""

    class InMemoryRedisClient:
        def __init__(self) -> None:
            self.lists: dict[str, list[str]] = {}

        async def rpush(self, key: str, value: str) -> None:
            self.lists.setdefault(key, []).append(value)

        async def expire(self, key: str, seconds: int) -> None:
            return None

        async def lrange(self, key: str, start: int, end: int) -> list[str]:
            return list(self.lists.get(key, []))

        async def delete(self, key: str) -> None:
            self.lists.pop(key, None)

    redis_manager = MagicMock()
    redis_manager.client = InMemoryRedisClient()
    tracer = HaystackExecutionTracer(redis_client=redis_manager)
    recorder = AsyncMock()
    recorder.update_execution = AsyncMock()
    write_started = asyncio.Event()
    allow_write = asyncio.Event()
    persisted_step_uuids: list[str] = []

    async def record_steps(steps: list[dict]) -> None:
        persisted_step_uuids.extend(step["step_uuid"] for step in steps)
        write_started.set()
        await allow_write.wait()

    recorder.record_steps.side_effect = record_steps
    first_step = {
        "execution_id": "exec-1",
        "step_uuid": "first-step",
        "step_name": "first",
        "status": "failed",
    }
    second_step = {
        "execution_id": "exec-1",
        "step_uuid": "second-step",
        "step_name": "second",
        "status": "failed",
    }

    await tracer._buffer_step("exec-1", first_step)
    flush_task = asyncio.create_task(tracer._flush_step_buffer(recorder, "exec-1"))
    await write_started.wait()

    buffer_task = asyncio.create_task(tracer._buffer_step("exec-1", second_step))
    await asyncio.sleep(0)
    assert not buffer_task.done()

    allow_write.set()
    await flush_task
    await buffer_task

    await tracer._flush_step_buffer(recorder, "exec-1")

    assert persisted_step_uuids == ["first-step", "second-step"]


@pytest.mark.asyncio
async def test_flush_step_buffer_can_skip_execution_update():
    """Allow callers to flush buffered steps without emitting a running update."""
    redis_manager = AsyncMock()
    redis_manager.client = AsyncMock()
    redis_manager.client.lrange = AsyncMock(
        return_value=[
            json.dumps(
                {
                    "execution_id": "exec-1",
                    "organization_id": "org-1",
                    "pipeline_name": "pipeline-1",
                    "step_uuid": "step-1",
                    "step_name": "node-1",
                    "status": "failed",
                    "timestamp": "2025-01-01T00:00:00+00:00",
                }
            )
        ]
    )
    tracer = HaystackExecutionTracer(redis_client=redis_manager)
    recorder = AsyncMock()

    await tracer._flush_step_buffer(recorder, "exec-1", update_execution_doc=False)

    recorder.record_steps.assert_awaited_once()
    recorder.update_execution.assert_not_awaited()


@pytest.mark.asyncio
async def test_flush_step_buffer_drops_mismatched_and_started_steps():
    """Skip buffered rows that are for another execution or non-terminal status."""
    redis_manager = AsyncMock()
    redis_manager.client = AsyncMock()
    redis_manager.client.lrange = AsyncMock(
        return_value=[
            json.dumps(
                {
                    "execution_id": "exec-1",
                    "organization_id": "org-1",
                    "pipeline_name": "pipeline-1",
                    "step_uuid": "step-valid",
                    "step_name": "node-valid",
                    "status": "success",
                    "timestamp": "2025-01-01T00:00:00+00:00",
                }
            ),
            json.dumps(
                {
                    "execution_id": "exec-2",
                    "organization_id": "org-1",
                    "pipeline_name": "pipeline-1",
                    "step_uuid": "step-other-exec",
                    "step_name": "node-other",
                    "status": "success",
                    "timestamp": "2025-01-01T00:00:01+00:00",
                }
            ),
            json.dumps(
                {
                    "execution_id": "exec-1",
                    "organization_id": "org-1",
                    "pipeline_name": "pipeline-1",
                    "step_uuid": "step-started",
                    "step_name": "node-started",
                    "status": "started",
                    "timestamp": "2025-01-01T00:00:02+00:00",
                }
            ),
        ]
    )
    tracer = HaystackExecutionTracer(redis_client=redis_manager)
    recorder = AsyncMock()

    await tracer._flush_step_buffer(recorder, "exec-1")

    recorder.record_steps.assert_awaited_once()
    persisted_steps = recorder.record_steps.await_args.args[0]
    assert len(persisted_steps) == 1
    assert persisted_steps[0]["step_uuid"] == "step-valid"
    recorder.update_execution.assert_awaited_once()


@pytest.mark.asyncio
async def test_queue_execution_update_debounces_running_updates():
    """Keep intermediate running updates in memory until thresholds are met."""
    tracer = HaystackExecutionTracer()
    recorder = AsyncMock()

    flushed = await tracer._queue_execution_update(
        recorder,
        "exec-1",
        last_step_id="step-1",
        last_step_name="node-1",
        nodes_passed=1,
        status=ExecutionStatus.RUNNING,
    )
    assert flushed is True

    flushed = await tracer._queue_execution_update(
        recorder,
        "exec-1",
        last_step_id="step-2",
        last_step_name="node-2",
        nodes_passed=2,
        status=ExecutionStatus.RUNNING,
    )

    assert flushed is False
    recorder.update_execution.assert_awaited_once()
    pending = tracer._pending_execution_updates["exec-1"]
    assert pending["last_step_id"] == "step-2"


@pytest.mark.asyncio
async def test_queue_execution_update_never_regresses_nodes_passed():
    """Out-of-order recording tasks must not move execution progress backward."""
    tracer = HaystackExecutionTracer()
    recorder = AsyncMock()

    await tracer._queue_execution_update(
        recorder,
        "exec-1",
        nodes_passed=20,
        force=True,
    )
    await tracer._queue_execution_update(
        recorder,
        "exec-1",
        nodes_passed=5,
        force=True,
    )

    assert recorder.update_execution.await_args.kwargs["nodes_passed"] == 20


@pytest.mark.asyncio
async def test_queue_execution_update_never_regresses_error_count():
    """Out-of-order failure updates must retain the complete error aggregate."""
    tracer = HaystackExecutionTracer()
    recorder = AsyncMock()
    tracer._errored_steps_by_execution["exec-1"] = ["step-1", "step-2"]

    await tracer._queue_execution_update(
        recorder,
        "exec-1",
        errors={"count": 2, "errored_steps": ["step-1", "step-2"]},
        force=True,
    )
    await tracer._queue_execution_update(
        recorder,
        "exec-1",
        errors={"count": 1, "errored_steps": ["step-1"]},
        force=True,
    )

    assert recorder.update_execution.await_args.kwargs["errors"] == {
        "count": 2,
        "errored_steps": ["step-1", "step-2"],
    }


@pytest.mark.asyncio
async def test_queue_execution_update_flushes_terminal_status():
    """Terminal updates should bypass debounce thresholds."""
    tracer = HaystackExecutionTracer()
    recorder = AsyncMock()

    await tracer._queue_execution_update(
        recorder,
        "exec-1",
        last_step_id="step-1",
        last_step_name="node-1",
        nodes_passed=1,
        status=ExecutionStatus.RUNNING,
    )
    await tracer._queue_execution_update(
        recorder,
        "exec-1",
        last_step_id="step-2",
        last_step_name="node-2",
        nodes_passed=2,
        status=ExecutionStatus.FAILED,
        errors={"count": 1, "errored_steps": ["step-2"]},
    )

    assert recorder.update_execution.await_count == 2
    assert (
        recorder.update_execution.await_args.kwargs["status"] == ExecutionStatus.FAILED
    )


@pytest.mark.asyncio
async def test_queue_execution_update_prevents_terminal_status_overwrite():
    """Ensure terminal statuses are locked once sent to the backend."""
    tracer = HaystackExecutionTracer()
    recorder = AsyncMock()
    execution_id = "exec-lock-123"

    # 1. Send initial running update
    await tracer._queue_execution_update(
        recorder, execution_id, status=ExecutionStatus.RUNNING, force=True
    )
    assert recorder.update_execution.await_count == 1
    recorder.reset_mock()

    # 2. Send terminal update (leads to lock)
    await tracer._queue_execution_update(
        recorder, execution_id, status=ExecutionStatus.FAILED, force=True
    )
    assert recorder.update_execution.await_count == 1
    assert (
        recorder.update_execution.await_args.kwargs["status"] == ExecutionStatus.FAILED
    )
    recorder.reset_mock()

    # 3. Subsequent running updates should be blocked
    await tracer._queue_execution_update(
        recorder, execution_id, status=ExecutionStatus.RUNNING, force=True
    )
    # Status is popped, and since nothing else was in the update, it skips the call
    assert recorder.update_execution.await_count == 0

    # 4. Partial updates (like nodes_passed) should still work but WITHOUT the status
    await tracer._queue_execution_update(
        recorder,
        execution_id,
        status=ExecutionStatus.RUNNING,
        nodes_passed=50,
        force=True,
    )
    assert recorder.update_execution.await_count == 1
    kwargs = recorder.update_execution.await_args.kwargs
    assert "status" not in kwargs
    assert kwargs["nodes_passed"] == 50


@pytest.mark.asyncio
async def test_finalize_execution_prevents_late_running_status_after_cleanup():
    """A late running update must not overwrite a finalized execution."""
    tracer = HaystackExecutionTracer()
    recorder = AsyncMock()
    execution_id = "exec-finalized"

    await tracer.finalize_execution(
        recorder,
        execution_id,
        ExecutionStatus.INTERRUPTED,
    )
    tracer.clear_error_tracking(execution_id)
    recorder.reset_mock()

    await tracer._queue_execution_update(
        recorder,
        execution_id,
        status=ExecutionStatus.RUNNING,
        force=True,
    )

    recorder.update_execution.assert_not_awaited()


@pytest.mark.asyncio
async def test_finalize_execution_persists_latest_queued_summary():
    """Finalization must write queued progress fields before clearing tracer state."""
    tracer = HaystackExecutionTracer()
    recorder = AsyncMock()
    execution_id = "exec-final-summary"
    tracer._step_counters[execution_id] = 12
    tracer._pending_execution_updates[execution_id] = {
        "last_step_id": "step-12",
        "last_step_name": "node-12",
        "nodes_passed": 10,
        "last_component_name": "component-12",
    }
    tracer._errored_steps_by_execution[execution_id] = ["step-error"]

    await tracer.finalize_execution(
        recorder,
        execution_id,
        ExecutionStatus.INTERRUPTED,
    )

    recorder.update_execution.assert_awaited_once_with(
        last_step_id="step-12",
        last_step_name="node-12",
        nodes_passed=12,
        status=ExecutionStatus.INTERRUPTED,
        last_component_name="component-12",
        errors={"count": 1, "errored_steps": ["step-error"]},
    )
    assert execution_id not in tracer._pending_execution_updates


@pytest.mark.asyncio
async def test_finalize_execution_does_not_overwrite_unknown_summary():
    """Finalization must not replace existing last-step fields with blanks."""
    tracer = HaystackExecutionTracer()
    recorder = AsyncMock()

    await tracer.finalize_execution(
        recorder,
        "exec-no-summary",
        ExecutionStatus.INTERRUPTED,
    )

    recorder.update_execution.assert_not_awaited()
    recorder.end_execution.assert_awaited_once_with(ExecutionStatus.INTERRUPTED)


@pytest.mark.asyncio
async def test_interrupt_requested_only_allows_interrupted_or_failed_status():
    """An interrupt request must not regress to running or complete successfully."""
    tracer = HaystackExecutionTracer()
    recorder = AsyncMock()
    execution_id = "exec-interrupting"

    await tracer._queue_execution_update(
        recorder,
        execution_id,
        status=ExecutionStatus.INTERRUPT_REQUESTED,
        force=True,
    )
    recorder.reset_mock()

    for invalid_status in (
        ExecutionStatus.RUNNING,
        ExecutionStatus.SUCCESS,
        ExecutionStatus.PARTIAL_SUCCESS,
        ExecutionStatus.SKIPPED,
    ):
        await tracer._queue_execution_update(
            recorder,
            execution_id,
            status=invalid_status,
            force=True,
        )

    recorder.update_execution.assert_not_awaited()

    await tracer._queue_execution_update(
        recorder,
        execution_id,
        status=ExecutionStatus.INTERRUPTED,
        force=True,
    )
    assert recorder.update_execution.await_args.kwargs["status"] == (
        ExecutionStatus.INTERRUPTED
    )


@pytest.mark.asyncio
async def test_finalize_interrupt_requested_coerces_success_to_interrupted():
    """Finalization must resolve an interrupt request as interrupted, not success."""
    tracer = HaystackExecutionTracer()
    recorder = AsyncMock()
    execution_id = "exec-interrupt-finalize"
    tracer._remember_terminal_status(
        execution_id,
        ExecutionStatus.INTERRUPT_REQUESTED.value,
    )

    await tracer.finalize_execution(
        recorder,
        execution_id,
        ExecutionStatus.SUCCESS,
    )

    recorder.end_execution.assert_awaited_once_with(ExecutionStatus.INTERRUPTED)


@pytest.mark.asyncio
async def test_pending_interrupt_signal_blocks_non_interrupt_statuses():
    """A Redis interrupt signal must protect status across service processes."""
    from app.observability.haystack_tracer import _interruption_enabled

    interrupt_controller = MagicMock()
    interrupt_controller.should_stop.return_value = True
    tracer = HaystackExecutionTracer(interrupt_controller=interrupt_controller)
    recorder = AsyncMock()
    execution_id = "exec-external-interrupt"
    flag_token = _interruption_enabled.set(True)

    try:
        for blocked_status in (
            ExecutionStatus.RUNNING,
            ExecutionStatus.SUCCESS,
            ExecutionStatus.PARTIAL_SUCCESS,
            ExecutionStatus.SKIPPED,
        ):
            await tracer._queue_execution_update(
                recorder,
                execution_id,
                status=blocked_status,
                force=True,
            )

        recorder.update_execution.assert_not_awaited()

        await tracer._queue_execution_update(
            recorder,
            execution_id,
            status=ExecutionStatus.FAILED,
            force=True,
        )
        recorder.update_execution.assert_awaited_once_with(
            status=ExecutionStatus.FAILED
        )
    finally:
        _interruption_enabled.reset(flag_token)


@pytest.mark.asyncio
async def test_pending_interrupt_signal_coerces_successful_finalization():
    """A worker must not finalize successfully after an external interrupt."""
    from app.observability.haystack_tracer import _interruption_enabled

    interrupt_controller = MagicMock()
    interrupt_controller.should_stop.return_value = True
    tracer = HaystackExecutionTracer(interrupt_controller=interrupt_controller)
    recorder = AsyncMock()
    flag_token = _interruption_enabled.set(True)

    try:
        await tracer.finalize_execution(
            recorder,
            "exec-external-interrupt",
            ExecutionStatus.SUCCESS,
        )
    finally:
        _interruption_enabled.reset(flag_token)

    recorder.end_execution.assert_awaited_once_with(ExecutionStatus.INTERRUPTED)


@pytest.mark.asyncio
async def test_initialize_execution_clears_terminal_status_guard_for_resume():
    """Reinitializing an execution ID should allow resumed running updates."""
    tracer = HaystackExecutionTracer()
    recorder = AsyncMock()
    context = ExecutionContext(
        execution_id="exec-resume",
        organization_id="org-1",
        pipeline_name="pipeline-1",
    )
    tracer._remember_terminal_status(
        context.execution_id,
        ExecutionStatus.INTERRUPTED.value,
    )

    await tracer.initialize_execution(context)
    await tracer._queue_execution_update(
        recorder,
        context.execution_id,
        status=ExecutionStatus.RUNNING,
        force=True,
    )

    recorder.update_execution.assert_awaited_once()


@pytest.mark.asyncio
async def test_drain_pending_recording_tasks_cancels_unfinished_tasks():
    """Timed-out recording tasks must not survive execution finalization."""
    tracer = HaystackExecutionTracer()
    blocker = asyncio.Event()
    task = asyncio.create_task(blocker.wait())
    tracer._track_recording_task("exec-pending", task)

    await tracer._drain_pending_recording_tasks("exec-pending", timeout_seconds=0)

    assert task.cancelled()


def test_trace_raises_interrupt_exception_when_should_stop():
    """Raises InterruptException when stop signal is consumed before execution."""
    from app.execution import InterruptException
    from app.observability.haystack_tracer import _interruption_enabled

    interrupt_controller = MagicMock()
    interrupt_controller.should_stop.return_value = True
    tracer = HaystackExecutionTracer(interrupt_controller=interrupt_controller)
    ctx = ExecutionContext(
        execution_id="exec-1",
        organization_id="org-1",
        pipeline_name="pipeline-1",
    )
    token = HaystackExecutionTracer.set_context(ctx)
    flag_token = _interruption_enabled.set(True)

    try:
        with pytest.raises(InterruptException), tracer.trace(operation_name="node"):
            pass
    finally:
        _interruption_enabled.reset(flag_token)
        HaystackExecutionTracer.reset_context(token)


def test_non_interrupt_failure_does_not_block_later_interrupt_snapshot_schedule():
    """A non-interrupt error should not consume interrupt snapshot dedupe state."""
    from app.execution import InterruptException

    tracer = HaystackExecutionTracer()
    ctx = ExecutionContext(
        execution_id="exec-snapshot-dedupe",
        organization_id="org-1",
        pipeline_name="pipeline-1",
    )
    token = HaystackExecutionTracer.set_context(ctx)

    with patch("app.observability.haystack_tracer.ExecutionRecorder"):
        save_mock = AsyncMock()
        tracer._save_snapshot_from_exception = save_mock

        try:
            with (
                pytest.raises(RuntimeError, match="non-interrupt"),
                tracer.trace(operation_name="non_interrupt_component"),
            ):
                raise RuntimeError("non-interrupt")

            assert "exec-snapshot-dedupe" not in tracer._interrupt_snapshot_scheduled
            assert save_mock.await_count == 0

            with (
                pytest.raises(InterruptException, match="stop now"),
                tracer.trace(operation_name="interrupt_component"),
            ):
                raise InterruptException("stop now")

            assert "exec-snapshot-dedupe" in tracer._interrupt_snapshot_scheduled
            assert save_mock.await_count == 1
        finally:
            HaystackExecutionTracer.reset_context(token)


@pytest.mark.asyncio
async def test_execution_context_with_ownership_heartbeat_flow():
    """Covers ownership acquire/release and heartbeat start/stop flow."""
    tracer = HaystackExecutionTracer(
        interrupt_controller=MagicMock(),
        redis_client=AsyncMock(),
    )
    tracer._redis_client.client = AsyncMock()
    tracing.enable_tracing(tracer)

    ctx = ExecutionContext(
        execution_id=None,
        organization_id="org-1",
        pipeline_name="pipeline-1",
    )

    with (
        patch("app.runtime.execution_recording.ExecutionRecorder") as recorder_cls,
        patch(
            "app.observability.haystack_tracer.anyio.to_thread.run_sync",
            new_callable=AsyncMock,
        ) as run_sync,
        patch(
            "app.observability.haystack_tracer.feature_flag_service.get_variation_detail",
            new_callable=AsyncMock,
            return_value={"value": True, "reason": {"kind": "FALLTHROUGH"}},
        ),
        patch(
            "app.runtime.execution_recording.use_relational_db",
            new_callable=AsyncMock,
            return_value=False,
        ),
        patch("app.execution.heartbeat.OwnershipHeartbeat") as heartbeat_cls,
    ):
        recorder = AsyncMock()
        recorder.start_execution = AsyncMock(return_value="exec-1")
        recorder_cls.return_value = recorder

        heartbeat = AsyncMock()
        heartbeat_cls.return_value = heartbeat
        # clear_signal (no stale key), acquire_ownership (True), release_ownership
        run_sync.side_effect = [False, True, None]

        async with execution_context(ctx, owner_id="worker-1", lease_ttl=30):
            pass

        heartbeat.start.assert_awaited_once()
        heartbeat.stop.assert_awaited_once()
        assert run_sync.await_count >= 3
        recorder.end_execution.assert_awaited_once_with(ExecutionStatus.SUCCESS)

    tracing.disable_tracing()

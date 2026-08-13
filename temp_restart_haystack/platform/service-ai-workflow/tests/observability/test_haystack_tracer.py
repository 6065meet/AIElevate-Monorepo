"""Tests for HaystackExecutionTracer global tracer pattern."""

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
            assert update_args.kwargs["status"] == ExecutionStatus.FAILED
            assert update_args.kwargs["last_step_name"] == "test_op"
            assert update_args.kwargs["errors"] == {
                "count": 1,
                "errored_steps": [call_args.kwargs["step_uuid"]],
            }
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
        patch("app.observability.haystack_tracer.ExecutionRecorder") as recorder_cls,
        patch(
            "app.observability.haystack_tracer.anyio.to_thread.run_sync",
            new_callable=AsyncMock,
        ) as run_sync,
        patch(
            "app.observability.haystack_tracer.feature_flag_service.get_variation_detail",
            return_value={"value": True, "reason": {"kind": "FALLTHROUGH"}},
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

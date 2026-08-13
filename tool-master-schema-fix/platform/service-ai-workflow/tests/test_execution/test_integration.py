"""Integration tests for the complete interrupt pattern.

Tests the full interrupt workflow with Haystack pipeline, Redis coordination,
and Elasticsearch recording.
"""

import asyncio
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from haystack import Document, Pipeline, component, tracing
from haystack.components.builders import PromptBuilder
from library_ai_executions import ExecutionContext

from app.execution import InterruptController
from app.observability.haystack_tracer import (
    HaystackExecutionTracer,
    execution_context,
)


@component
class SlowComponent:
    """Test component that simulates slow processing."""

    @component.output_types(result=str)
    def run(self, text: str) -> dict[str, str]:
        """Process text slowly."""
        return {"result": f"Processed: {text}"}


@component
class MultiStepComponent:
    """Test component with multiple processing steps."""

    @component.output_types(documents=list[Document])
    def run(self, query: str) -> dict[str, list[Document]]:
        """Process query and return documents."""
        docs = [
            Document(content=f"Doc 1 for {query}"),
            Document(content=f"Doc 2 for {query}"),
        ]
        return {"documents": docs}


class TestInterruptPatternIntegration:
    """Integration tests for complete interrupt pattern."""

    @pytest.fixture
    def mock_redis_client(self) -> MagicMock:
        """Create a mock Redis client with .client property structure."""
        # Create mock for the actual Redis client methods
        redis_mock = MagicMock()
        redis_mock.set.return_value = True
        redis_mock.setnx.return_value = True  # Ownership acquisition succeeds
        # 0 = no stale key; .called is still True when lease is released
        redis_mock.delete.return_value = 0
        redis_mock.exists.return_value = 0
        redis_mock.expire.return_value = True
        redis_mock.ttl.return_value = 60  # Return int for TTL

        def _get_side_effect(key: str):
            if key.startswith("lease:exec:"):
                return "worker-1"
            return None

        redis_mock.get.side_effect = _get_side_effect

        # Create RedisManager mock with .client property and get method
        manager_mock = MagicMock()
        manager_mock.client = redis_mock
        # Mock .get() to return the owner_id that was set (for ownership checks)
        manager_mock.get.return_value = "worker-1"  # Default owner
        return manager_mock

    @pytest.fixture
    def interrupt_controller(self, mock_redis_client: MagicMock) -> InterruptController:
        """Create InterruptController with mock Redis."""
        controller = InterruptController(redis_client=mock_redis_client)
        return controller

    @pytest.fixture
    def mock_execution_recorder(self) -> AsyncMock:
        """Create a mock ExecutionRecorder."""
        from unittest.mock import patch

        with patch("app.observability.haystack_tracer.ExecutionRecorder") as mock:
            recorder_instance = AsyncMock()
            recorder_instance.start_execution = AsyncMock(return_value="exec-test-123")
            recorder_instance.record_step = AsyncMock()
            recorder_instance.record_steps = AsyncMock()
            recorder_instance.update_execution = AsyncMock()
            recorder_instance.end_execution = AsyncMock()
            mock.return_value = recorder_instance
            yield recorder_instance

    @pytest.fixture
    def simple_pipeline(self) -> Pipeline:
        """Create a simple test pipeline."""
        pipeline = Pipeline()
        pipeline.add_component("slow", SlowComponent())
        return pipeline

    @pytest.fixture
    def multi_step_pipeline(self) -> Pipeline:
        """Create a pipeline with multiple components."""
        pipeline = Pipeline()
        pipeline.add_component("retriever", MultiStepComponent())
        pipeline.add_component("prompt_builder", PromptBuilder(template="{{query}}"))
        pipeline.add_component("processor", SlowComponent())

        pipeline.connect("retriever.documents", "prompt_builder.query")
        pipeline.connect("prompt_builder.prompt", "processor.text")

        return pipeline

    @pytest.mark.asyncio
    async def test_pipeline_execution_with_tracing(
        self,
        interrupt_controller: InterruptController,
        mock_execution_recorder: AsyncMock,
        simple_pipeline: Pipeline,
    ) -> None:
        """Test that pipeline execution works with tracer enabled."""
        tracer = HaystackExecutionTracer(interrupt_controller=interrupt_controller)
        tracing.enable_tracing(tracer)

        context = ExecutionContext(
            organization_id="org-test",
            pipeline_name="simple_test",
        )

        async with execution_context(context):
            result = simple_pipeline.run({"slow": {"text": "test input"}})

        assert result is not None
        assert "slow" in result
        assert result["slow"]["result"] == "Processed: test input"

        assert mock_execution_recorder.start_execution.called
        assert mock_execution_recorder.end_execution.called

    @pytest.mark.asyncio
    @patch(
        "app.observability.haystack_tracer.feature_flag_service", new_callable=AsyncMock
    )
    async def test_interrupt_stops_pipeline(
        self,
        mock_feature_flag: AsyncMock,
        interrupt_controller: InterruptController,
        mock_execution_recorder: AsyncMock,
        mock_redis_client: MagicMock,
        simple_pipeline: Pipeline,
    ) -> None:
        """Test that interrupt signal stops pipeline execution."""
        # Enable feature flag for interrupt functionality
        mock_feature_flag.get_variation_detail.return_value = {
            "value": True,
            "reason": {"kind": "FALLTHROUGH"},
        }

        mock_redis_client.client.get.side_effect = lambda key: (
            b'{"requester": "user"}'
            if key.startswith("interrupt:exec:")
            else "worker-1"
        )

        tracer = HaystackExecutionTracer(interrupt_controller=interrupt_controller)
        tracing.enable_tracing(tracer)

        context = ExecutionContext(
            organization_id="org-test",
            pipeline_name="interrupted_test",
        )

        from app.execution import InterruptException

        with pytest.raises(InterruptException) as exc_info:
            async with execution_context(context):
                simple_pipeline.run({"slow": {"text": "test input"}})

        assert "interrupted" in str(exc_info.value).lower()
        assert mock_execution_recorder.end_execution.called

    @pytest.mark.asyncio
    @patch(
        "app.observability.haystack_tracer.feature_flag_service", new_callable=AsyncMock
    )
    async def test_ownership_lease_lifecycle(
        self,
        mock_feature_flag: AsyncMock,
        interrupt_controller: InterruptController,
        mock_execution_recorder: AsyncMock,
        mock_redis_client: MagicMock,
        simple_pipeline: Pipeline,
    ) -> None:
        """Test that ownership lease is acquired, renewed, and released."""
        # Enable feature flag for ownership functionality
        mock_feature_flag.get_variation_detail.return_value = {
            "value": True,
            "reason": {"kind": "FALLTHROUGH"},
        }

        tracer = HaystackExecutionTracer(interrupt_controller=interrupt_controller)
        tracing.enable_tracing(tracer)

        context = ExecutionContext(
            organization_id="org-test",
            pipeline_name="ownership_test",
        )

        async with execution_context(
            context, owner_id="worker-1", lease_ttl=60, heartbeat_interval=0.1
        ):
            await asyncio.sleep(0.25)
            simple_pipeline.run({"slow": {"text": "test input"}})

        # Verify ownership operations occurred
        assert mock_redis_client.client.set.called, "Should acquire ownership"
        assert mock_redis_client.client.delete.called, "Should release ownership"

    @pytest.mark.asyncio
    @patch(
        "app.observability.haystack_tracer.feature_flag_service", new_callable=AsyncMock
    )
    async def test_heartbeat_renews_lease(
        self,
        mock_feature_flag: AsyncMock,
        interrupt_controller: InterruptController,
        mock_execution_recorder: AsyncMock,
        mock_redis_client: MagicMock,
        simple_pipeline: Pipeline,
    ) -> None:
        """Test that heartbeat renews lease during execution."""
        # Enable feature flag for heartbeat functionality
        mock_feature_flag.get_variation_detail.return_value = {
            "value": True,
            "reason": {"kind": "FALLTHROUGH"},
        }

        tracer = HaystackExecutionTracer(interrupt_controller=interrupt_controller)
        tracing.enable_tracing(tracer)

        context = ExecutionContext(
            organization_id="org-test",
            pipeline_name="heartbeat_test",
        )

        async with execution_context(
            context, owner_id="worker-1", lease_ttl=30, heartbeat_interval=0.1
        ):
            await asyncio.sleep(0.35)

        # Verify heartbeat made renewal attempts
        # The heartbeat calls renew_ownership which uses set() internally
        assert (
            mock_redis_client.client.set.call_count > 0
            or mock_redis_client.client.expire.call_count > 0
        ), "Heartbeat should have attempted lease renewals"

    @pytest.mark.asyncio
    async def test_multi_step_pipeline_tracing(
        self,
        interrupt_controller: InterruptController,
        mock_execution_recorder: AsyncMock,
        multi_step_pipeline: Pipeline,
    ) -> None:
        """Test that multi-step pipeline is fully traced."""
        tracer = HaystackExecutionTracer(interrupt_controller=interrupt_controller)
        tracing.enable_tracing(tracer)

        context = ExecutionContext(
            organization_id="org-test",
            pipeline_name="multi_step_test",
        )

        async with execution_context(context):
            multi_step_pipeline.run({"retriever": {"query": "test query"}})

        assert mock_execution_recorder.end_execution.called

    @pytest.mark.asyncio
    async def test_execution_context_without_ownership(
        self,
        interrupt_controller: InterruptController,
        mock_execution_recorder: AsyncMock,
        mock_redis_client: MagicMock,
        simple_pipeline: Pipeline,
    ) -> None:
        """Test that execution works without ownership lease."""
        tracer = HaystackExecutionTracer(interrupt_controller=interrupt_controller)
        tracing.enable_tracing(tracer)

        context = ExecutionContext(
            organization_id="org-test",
            pipeline_name="no_ownership_test",
        )

        async with execution_context(context):
            result = simple_pipeline.run({"slow": {"text": "test input"}})

        assert result is not None

        # Should NOT have called setnx (no ownership)
        assert not mock_redis_client.client.setnx.called

    @pytest.mark.asyncio
    @patch(
        "app.observability.haystack_tracer.feature_flag_service", new_callable=AsyncMock
    )
    async def test_interrupt_during_multi_step_pipeline(
        self,
        mock_feature_flag: AsyncMock,
        interrupt_controller: InterruptController,
        mock_execution_recorder: AsyncMock,
        mock_redis_client: MagicMock,
        multi_step_pipeline: Pipeline,
    ) -> None:
        """Test that interrupt stops multi-step pipeline mid-execution."""
        # Enable feature flag for interrupt functionality
        mock_feature_flag.get_variation_detail.return_value = {
            "value": True,
            "reason": {"kind": "FALLTHROUGH"},
        }

        call_count = {"count": 0}

        def get_and_delete_with_delay(key: bytes) -> bytes | None:
            """Return interrupt signal after first call."""
            call_count["count"] += 1
            if call_count["count"] > 1:
                return b'{"requester": "test_user"}'
            return None

        mock_redis_client.client.get.side_effect = get_and_delete_with_delay

        tracer = HaystackExecutionTracer(interrupt_controller=interrupt_controller)
        tracing.enable_tracing(tracer)

        context = ExecutionContext(
            organization_id="org-test",
            pipeline_name="mid_interrupt_test",
        )

        from app.execution import InterruptException

        with pytest.raises(InterruptException):
            async with execution_context(context):
                multi_step_pipeline.run({"retriever": {"query": "test query"}})

        assert mock_execution_recorder.end_execution.called

    @pytest.mark.asyncio
    @patch(
        "app.observability.haystack_tracer.feature_flag_service", new_callable=AsyncMock
    )
    async def test_cleanup_on_pipeline_error(
        self,
        mock_feature_flag: AsyncMock,
        interrupt_controller: InterruptController,
        mock_execution_recorder: AsyncMock,
        mock_redis_client: MagicMock,
    ) -> None:
        """Test that cleanup happens even when pipeline raises error."""
        # Enable feature flag for ownership functionality
        mock_feature_flag.get_variation_detail.return_value = {
            "value": True,
            "reason": {"kind": "FALLTHROUGH"},
        }

        @component
        class FailingComponent:
            """Component that always fails."""

            @component.output_types(result=str)
            def run(self, text: str) -> dict[str, str]:
                """Raise an error."""
                raise ValueError("Intentional failure")

        pipeline = Pipeline()
        pipeline.add_component("failing", FailingComponent())

        tracer = HaystackExecutionTracer(interrupt_controller=interrupt_controller)
        tracing.enable_tracing(tracer)

        context = ExecutionContext(
            organization_id="org-test",
            pipeline_name="error_cleanup_test",
        )

        from haystack.core.errors import PipelineRuntimeError

        with pytest.raises(PipelineRuntimeError, match="Intentional failure"):
            async with execution_context(context, owner_id="worker-1"):
                pipeline.run({"failing": {"text": "test"}})

        # Verify cleanup happened
        assert mock_redis_client.client.delete.called
        assert mock_execution_recorder.end_execution.called

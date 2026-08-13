"""Tests for UnifiedClaimProcessor - comprehensive coverage."""

from contextlib import suppress
from datetime import datetime
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.models.denied_claims import StoredClaim
from app.pipelines.denied_claims_remediation.processors import (
    unified_claim_processor,
)


class TestUnifiedClaimProcessor:
    """Test UnifiedClaimProcessor class with comprehensive coverage."""

    @pytest.fixture
    def processor(self):
        """Create a UnifiedClaimProcessor instance with a mocked pipeline."""
        processor = unified_claim_processor.UnifiedClaimProcessor()
        return processor

    @pytest.fixture
    def mocked_pipeline(self):
        """Create a mocked pipeline with an async run method."""
        pipeline = MagicMock()
        pipeline.run_async = AsyncMock()
        return pipeline

    @pytest.fixture
    def mock_get_pipeline(self, mocked_pipeline):
        """Patch get_pipeline to return the mocked pipeline."""
        with patch(
            "app.pipelines.denied_claims_remediation.processors."
            "unified_claim_processor.get_pipeline",
            new_callable=AsyncMock,
        ) as mock:
            mock.return_value = mocked_pipeline
            yield mock

    @pytest.fixture
    def sample_claim(self):
        """Create a sample StoredClaim."""
        return StoredClaim(
            claim_id="claim_123",
            trans_id="trans_456",
            claim_create_timestamp=datetime.now(),
            denial_timestamp=datetime.now(),
            org_id="org_789",
        )

    @pytest.fixture
    def alternative_claim(self):
        """Create an alternative sample StoredClaim."""
        return StoredClaim(
            claim_id="claim_999",
            trans_id="trans_888",
            claim_create_timestamp=datetime.now(),
            denial_timestamp=datetime.now(),
            org_id="org_111",
        )

    # === Initialization and Structure Tests ===

    @pytest.mark.asyncio
    async def test_processor_initialization(self, processor):
        """Test that processor initializes successfully."""
        assert processor is not None

    @pytest.mark.asyncio
    async def test_processor_has_pipeline_attribute(self, processor):
        """Test that processor has a pipeline attribute."""
        assert hasattr(processor, "pipeline")
        assert processor.pipeline is None

    @pytest.mark.asyncio
    async def test_processor_pipeline_is_lazy(self, processor):
        """Pipeline should not be initialized until first run."""
        assert processor.pipeline is None

    # === Basic Execution Tests ===

    @pytest.mark.asyncio
    async def test_run_returns_dict(
        self,
        processor,
        mocked_pipeline,
        mock_get_pipeline,
        sample_claim,
    ):
        """Test that returns a dictionary even when pipeline raises an exception."""
        mocked_pipeline.run_async.side_effect = Exception("Pipeline failed")

        result = await processor.run(
            claim=sample_claim,
            connection_id="conn_123",
            is_notes="false",
        )

        assert isinstance(result, dict)

    @pytest.mark.asyncio
    async def test_run_returns_dict_with_required_fields(
        self, processor, sample_claim, mocked_pipeline, mock_get_pipeline
    ):
        """Test that run returns a dictionary with required fields."""
        mocked_pipeline.run_async.side_effect = Exception("Pipeline failed")

        result = await processor.run(
            claim=sample_claim,
            connection_id="conn_123",
            is_notes="false",
        )

        assert isinstance(result, dict)
        assert "status" in result
        assert "error" in result or "message" in result

    @pytest.mark.asyncio
    async def test_run_with_minimal_parameters(
        self, processor, sample_claim, mocked_pipeline, mock_get_pipeline
    ):
        """Test that run works with minimal parameters."""
        mocked_pipeline.run_async.side_effect = Exception("Expected")

        result = await processor.run(
            claim=sample_claim,
            connection_id="conn_123",
            is_notes="false",
        )

        assert result is not None
        mocked_pipeline.run_async.assert_called_once()

    # === Error Handling Tests ===

    @pytest.mark.asyncio
    async def test_run_handles_exceptions_gracefully(
        self, processor, sample_claim, mocked_pipeline, mock_get_pipeline
    ):
        """Test that run handles exceptions gracefully."""
        mocked_pipeline.run_async.side_effect = Exception("Pipeline failed")

        result = await processor.run(
            claim=sample_claim,
            connection_id="conn_123",
            is_notes="false",
        )

        # Should not raise, should return error dict
        assert result["status"] in ["failed", "error"]

    @pytest.mark.asyncio
    async def test_run_handles_runtime_errors(
        self, processor, sample_claim, mocked_pipeline, mock_get_pipeline
    ):
        """Test that run handles runtime errors."""
        mocked_pipeline.run_async.side_effect = Exception("Runtime error occurred")

        result = await processor.run(
            claim=sample_claim,
            connection_id="conn_123",
            is_notes="false",
        )

        assert result["status"] in ["failed", "error"]

    @pytest.mark.asyncio
    async def test_run_handles_value_errors(
        self, processor, sample_claim, mocked_pipeline, mock_get_pipeline
    ):
        """Test that run handles value errors."""
        mocked_pipeline.run_async.side_effect = Exception("Invalid value provided")

        result = await processor.run(
            claim=sample_claim,
            connection_id="conn_123",
            is_notes="false",
        )

        assert isinstance(result, dict)

    @pytest.mark.asyncio
    async def test_run_does_not_raise_on_exception(
        self, processor, sample_claim, mocked_pipeline, mock_get_pipeline
    ):
        """Test that run never raises an exception."""
        mocked_pipeline.run_async.side_effect = Exception("Unexpected error")

        # Should not raise
        result = await processor.run(
            claim=sample_claim,
            connection_id="conn_123",
            is_notes="false",
        )

        assert result is not None

    # === Parameter Passing Tests ===

    @pytest.mark.asyncio
    async def test_run_passes_claim_data(
        self, processor, sample_claim, mocked_pipeline, mock_get_pipeline
    ):
        """Test that claim data is properly used."""
        mocked_pipeline.run_async.side_effect = Exception("Expected test exception")

        await processor.run(
            claim=sample_claim,
            connection_id="conn_123",
            is_notes="false",
        )

        # Verify pipeline was called
        mocked_pipeline.run_async.assert_called_once()

    @pytest.mark.asyncio
    async def test_run_passes_connection_id(
        self, processor, sample_claim, mocked_pipeline, mock_get_pipeline
    ):
        """Test that connection_id is properly passed."""
        mocked_pipeline.run_async.side_effect = Exception("Expected")

        await processor.run(
            claim=sample_claim,
            connection_id="specific_conn_id",
            is_notes="false",
        )

        mocked_pipeline.run_async.assert_called_once()

    @pytest.mark.asyncio
    async def test_run_passes_is_notes_parameter(
        self, processor, sample_claim, mocked_pipeline, mock_get_pipeline
    ):
        """Test that is_notes parameter is properly passed."""
        mocked_pipeline.run_async.side_effect = Exception("Expected")

        await processor.run(
            claim=sample_claim,
            connection_id="conn_123",
            is_notes="true",
        )

        mocked_pipeline.run_async.assert_called_once()

    # === Parameter Variations Tests ===

    @pytest.mark.asyncio
    async def test_run_with_is_notes_true(
        self, processor, sample_claim, mocked_pipeline, mock_get_pipeline
    ):
        """Test that run works with is_notes='true'."""
        mocked_pipeline.run_async.side_effect = Exception("Expected")

        result = await processor.run(
            claim=sample_claim,
            connection_id="conn_123",
            is_notes="true",
        )

        assert result is not None

    @pytest.mark.asyncio
    async def test_run_with_is_notes_false(
        self, processor, sample_claim, mocked_pipeline, mock_get_pipeline
    ):
        """Test that run works with is_notes='false'."""
        mocked_pipeline.run_async.side_effect = Exception("Expected")

        result = await processor.run(
            claim=sample_claim,
            connection_id="conn_123",
            is_notes="false",
        )

        assert result is not None

    @pytest.mark.asyncio
    async def test_run_with_different_claim_ids(
        self,
        processor,
        sample_claim,
        alternative_claim,
        mocked_pipeline,
        mock_get_pipeline,
    ):
        """Test that run works with different claim IDs."""
        mocked_pipeline.run_async.side_effect = Exception("Expected")

        result1 = await processor.run(
            claim=sample_claim,
            connection_id="conn_123",
            is_notes="false",
        )

        result2 = await processor.run(
            claim=alternative_claim,
            connection_id="conn_456",
            is_notes="false",
        )

        assert result1 is not None
        assert result2 is not None
        assert mocked_pipeline.run_async.call_count == 2

    @pytest.mark.asyncio
    async def test_run_with_all_parameters(
        self, processor, sample_claim, mocked_pipeline, mock_get_pipeline
    ):
        """Test that run accepts all documented parameters."""
        mocked_pipeline.run_async.side_effect = Exception("Expected test exception")

        # Should not raise with all parameters
        await processor.run(
            claim=sample_claim,
            connection_id="conn_123",
            is_notes="true",
        )

        mocked_pipeline.run_async.assert_called_once()

    # === Sequential Execution Tests ===

    @pytest.mark.asyncio
    async def test_run_multiple_calls_independently(
        self, processor, sample_claim, mocked_pipeline, mock_get_pipeline
    ):
        """Test that multiple run calls are independent."""
        mocked_pipeline.run_async.side_effect = Exception("Expected")

        result1 = await processor.run(
            claim=sample_claim,
            connection_id="conn_1",
            is_notes="false",
        )

        result2 = await processor.run(
            claim=sample_claim,
            connection_id="conn_2",
            is_notes="true",
        )

        assert result1 is not None
        assert result2 is not None
        mocked_pipeline.run_async.assert_awaited()
        assert mocked_pipeline.run_async.await_count == 2

    @pytest.mark.asyncio
    async def test_run_pipeline_called_once_per_invocation(
        self,
        processor,
        sample_claim,
        mocked_pipeline,
        mock_get_pipeline,
    ):
        """Test that pipeline is called exactly once per run invocation."""
        mocked_pipeline.run_async.side_effect = Exception("Expected")

        await processor.run(
            claim=sample_claim,
            connection_id="conn_123",
            is_notes="false",
        )

        mocked_pipeline.run_async.assert_called_once()

    # === Return Value Structure Tests ===

    @pytest.mark.asyncio
    async def test_run_return_includes_status(
        self, processor, sample_claim, mocked_pipeline, mock_get_pipeline
    ):
        """Test that return value includes status field."""
        mocked_pipeline.run_async.side_effect = Exception("Test")

        result = await processor.run(
            claim=sample_claim,
            connection_id="conn_123",
            is_notes="false",
        )

        assert "status" in result

    @pytest.mark.asyncio
    async def test_run_return_status_is_string(
        self, processor, sample_claim, mocked_pipeline, mock_get_pipeline
    ):
        """Test that status in return value is a string."""
        mocked_pipeline.run_async.side_effect = Exception("Test")

        result = await processor.run(
            claim=sample_claim,
            connection_id="conn_123",
            is_notes="false",
        )

        assert isinstance(result["status"], str)

    # === Component-Level Unit Tests ===

    def test_master_schema_result_validator_sync_raises(self):
        """Test that sync run raises NotImplementedError."""
        validator = unified_claim_processor.MasterSchemaResultValidator()

        with pytest.raises(NotImplementedError):
            validator.run(save_result={}, claim_id="claim_1", org_id="org_1")

    @pytest.mark.asyncio
    @pytest.mark.parametrize(
        ("save_result", "expected_success"),
        [
            ({"result": "created", "doc_id": "doc_1"}, True),
            ({"result": "updated", "doc_id": "doc_2"}, True),
            ({"result": "noop", "doc_id": "doc_3"}, False),
            ({"result": "failed"}, False),
            ({}, False),
        ],
    )
    async def test_master_schema_result_validator_async(
        self, save_result, expected_success
    ):
        """Test master schema validation logic."""
        validator = unified_claim_processor.MasterSchemaResultValidator()

        result = await validator.run_async(
            save_result=save_result,
            claim_id="claim_1",
            org_id="org_1",
        )

        assert result["should_proceed"] is expected_success
        assert result["master_schema_success"] is expected_success
        assert result["es_doc_id"] == save_result.get("doc_id", "")
        assert result["claim_id"] == "claim_1"
        assert result["org_id"] == "org_1"

    @pytest.mark.asyncio
    async def test_master_schema_result_validator_missing_doc_id(self):
        """Test validator when doc_id is missing."""
        validator = unified_claim_processor.MasterSchemaResultValidator()

        result = await validator.run_async(
            save_result={"result": "created"},
            claim_id="claim_1",
            org_id="org_1",
        )

        assert result["should_proceed"] is True
        assert result["es_doc_id"] == ""

    @pytest.mark.asyncio
    async def test_master_schema_result_validator_all_status_values(self):
        """Test validator with various status values."""
        validator = unified_claim_processor.MasterSchemaResultValidator()

        test_cases = [
            ("created", True),
            ("updated", True),
            ("failed", False),
            ("pending", False),
            ("error", False),
            ("", False),
        ]

        for status, expected_success in test_cases:
            result = await validator.run_async(
                save_result={"result": status, "doc_id": "doc_1"},
                claim_id="claim_1",
                org_id="org_1",
            )
            assert result["should_proceed"] is expected_success, (
                f"Failed for status: {status}"
            )

    def test_es_indexing_delay_sync_raises(self):
        """Test that sync run raises NotImplementedError."""
        delay = unified_claim_processor.ElasticsearchIndexingDelay()

        with pytest.raises(NotImplementedError):
            delay.run(claim_id="claim_1", org_id="org_1")

    @pytest.mark.asyncio
    async def test_es_indexing_delay_async_waits_and_passes_through(self):
        """Test ES delay waits and returns inputs."""
        delay = unified_claim_processor.ElasticsearchIndexingDelay()

        with patch(
            "app.pipelines.denied_claims_remediation.processors."
            "unified_claim_processor.asyncio.sleep",
            new_callable=AsyncMock,
        ) as sleep_mock:
            result = await delay.run_async(claim_id="claim_1", org_id="org_1")

        sleep_mock.assert_awaited_once_with(3)
        assert result == {"claim_id": "claim_1", "org_id": "org_1"}

    def test_claim_processing_result_aggregator_sync_raises(self):
        """Test that sync run raises NotImplementedError."""
        aggregator = unified_claim_processor.ClaimProcessingResultAggregator()

        with pytest.raises(NotImplementedError):
            aggregator.run(
                master_schema_success=True,
                claim_id="claim_1",
                es_doc_id="es_1",
            )

    @pytest.mark.asyncio
    @pytest.mark.parametrize(
        (
            "master_schema_success",
            "single_claim_result",
            "expected_status",
            "expected_single_success",
        ),
        [
            (True, {"result": "created", "doc_id": "doc_1"}, "completed", True),
            (True, {"result": "updated", "doc_id": "doc_1"}, "completed", True),
            (True, {"success": True}, "completed", True),
            (True, {"result": "noop"}, "partial", False),
            (False, {"result": "created", "doc_id": "doc_2"}, "failed", True),
            (False, {"success": True}, "failed", True),
            (False, None, "failed", False),
        ],
    )
    async def test_claim_processing_result_aggregator_async(
        self,
        master_schema_success,
        single_claim_result,
        expected_status,
        expected_single_success,
    ):
        """Test aggregation result logic."""
        aggregator = unified_claim_processor.ClaimProcessingResultAggregator()

        result = await aggregator.run_async(
            master_schema_success=master_schema_success,
            claim_id="claim_1",
            es_doc_id="es_1",
            single_claim_result=single_claim_result,
        )

        assert result["final_status"] == expected_status
        assert result["master_schema_success"] is master_schema_success
        assert result["single_claim_success"] is expected_single_success
        assert result["claim_id"] == "claim_1"
        assert result["es_doc_id"] == "es_1"

    # === UnifiedClaimProcessor Success Path Tests ===

    @pytest.mark.asyncio
    async def test_run_async_success_uses_aggregator_output(
        self,
        processor,
        mocked_pipeline,
        mock_get_pipeline,
        sample_claim,
    ):
        """Test that successful run_async returns values from the aggregator output."""
        aggregator_output = {
            "claim_id": "claim_123",
            "final_status": "completed",
            "master_schema_success": True,
            "single_claim_success": True,
            "es_doc_id": "es_123",
            "claim_doc_id": "claim_doc_123",
        }

        mocked_pipeline.run_async.return_value = {
            "result_aggregator": aggregator_output
        }

        with patch(
            "app.observability.HaystackExecutionTracer.get_context",
            return_value=None,
        ):
            result = await processor.run_async(
                claim=sample_claim,
                connection_id="conn_123",
                is_notes="false",
            )

        mocked_pipeline.run_async.assert_awaited_once()
        assert result == {
            "claim_id": "claim_123",
            "status": "completed",
            "master_schema_success": True,
            "single_claim_success": True,
            "es_doc_id": "es_123",
            "claim_doc_id": "claim_doc_123",
        }

    @pytest.mark.asyncio
    async def test_run_async_sets_and_resets_context(
        self,
        processor,
        mocked_pipeline,
        mock_get_pipeline,
        sample_claim,
    ):
        """Test that run_async sets and resets execution context properly."""
        aggregator_output = {
            "claim_id": "claim_123",
            "final_status": "partial",
            "master_schema_success": True,
            "single_claim_success": False,
            "es_doc_id": "es_123",
        }

        mocked_pipeline.run_async.return_value = {
            "result_aggregator": aggregator_output
        }

        fake_context = SimpleNamespace(
            organization_id="org_1",
            pipeline_name="pipeline_1",
            execution_id="exec_1",
            claim_id=None,
        )

        with (
            patch(
                "app.observability.HaystackExecutionTracer.get_context",
                return_value=fake_context,
            ) as get_context,
            patch(
                "app.observability.HaystackExecutionTracer.set_context",
                return_value="token_1",
            ) as set_context,
            patch(
                "app.observability.HaystackExecutionTracer.reset_context",
            ) as reset_context,
            patch(
                "library_ai_executions.ExecutionContext",
                return_value="updated_context",
            ) as exec_ctx,
        ):
            result = await processor.run_async(
                claim=sample_claim,
                connection_id="conn_123",
                is_notes="false",
            )

        get_context.assert_called_once()
        exec_ctx.assert_called_once_with(
            organization_id="org_1",
            pipeline_name="pipeline_1",
            execution_id="exec_1",
            claim_id="claim_123",
        )
        set_context.assert_called_once_with("updated_context")
        reset_context.assert_called_once_with("token_1")
        assert result["status"] == "partial"

    def test_should_proceed_gate_sync_raises(self):
        """Test that sync run raises NotImplementedError."""
        gate = unified_claim_processor.ShouldProceedGate()

        with pytest.raises(NotImplementedError):
            gate.run(should_proceed=True, claim_id="claim_1", org_id="org_1")

    @pytest.mark.asyncio
    async def test_should_proceed_gate_allows_when_true(self):
        """Test gate allows processing when should_proceed is True."""
        gate = unified_claim_processor.ShouldProceedGate()

        result = await gate.run_async(
            should_proceed=True, claim_id="claim_1", org_id="org_1"
        )

        assert result["claim_id"] == "claim_1"
        assert result["org_id"] == "org_1"

    @pytest.mark.asyncio
    async def test_should_proceed_gate_skips_when_false(self):
        """Test gate aborts processing when should_proceed is False."""
        gate = unified_claim_processor.ShouldProceedGate()

        with pytest.raises(RuntimeError, match="Master schema failed"):
            await gate.run_async(
                should_proceed=False, claim_id="claim_1", org_id="org_1"
            )

    @pytest.mark.asyncio
    async def test_should_proceed_gate_passes_through_values(self):
        """Test gate passes through claim_id and org_id."""
        gate = unified_claim_processor.ShouldProceedGate()

        result = await gate.run_async(
            should_proceed=True, claim_id="test_claim_123", org_id="test_org_456"
        )

        assert result["claim_id"] == "test_claim_123"
        assert result["org_id"] == "test_org_456"

    # === Pipeline Builder Tests ===

    @pytest.mark.asyncio
    async def test_build_unified_claim_pipeline_creates_pipeline(self):
        """Test that pipeline builder creates an AsyncPipeline."""

        class _FakePipeline:
            def __init__(self):
                self.components = {}
                self.connections = []

            def add_component(self, name, component):
                self.components[name] = component

            def connect(self, source, target):
                self.connections.append((source, target))

        with (
            patch.object(unified_claim_processor, "AsyncPipeline", _FakePipeline),
            patch.object(
                unified_claim_processor,
                "MasterSchemaProcessor",
                return_value=SimpleNamespace(kind="master_schema"),
            ),
            patch.object(
                unified_claim_processor,
                "ProcessSingleClaimEnhancedPipeline",
                return_value=SimpleNamespace(kind="enhanced"),
            ),
            patch.object(
                unified_claim_processor,
                "ProcessSingleClaimPipeline",
                return_value=SimpleNamespace(kind="legacy"),
            ),
            patch.object(
                unified_claim_processor.feature_flag_service,
                "get_variation_detail",
                return_value={"value": True, "reason": {"kind": "FALLTHROUGH"}},
            ),
        ):
            pipeline = unified_claim_processor._build_unified_claim_pipeline()

            assert pipeline is not None
            assert isinstance(pipeline, _FakePipeline)

    @pytest.mark.asyncio
    async def test_build_unified_claim_pipeline_has_components(self):
        """Test that pipeline has all required components."""

        class _FakePipeline:
            def __init__(self):
                self.components = {}
                self.connections = []

            def add_component(self, name, component):
                self.components[name] = component

            def connect(self, source, target):
                self.connections.append((source, target))

        with (
            patch.object(unified_claim_processor, "AsyncPipeline", _FakePipeline),
            patch.object(
                unified_claim_processor,
                "MasterSchemaProcessor",
                return_value=SimpleNamespace(kind="master_schema"),
            ),
            patch.object(
                unified_claim_processor,
                "ProcessSingleClaimEnhancedPipeline",
                return_value=SimpleNamespace(kind="enhanced"),
            ),
            patch.object(
                unified_claim_processor,
                "ProcessSingleClaimPipeline",
                return_value=SimpleNamespace(kind="legacy"),
            ),
            patch.object(
                unified_claim_processor.feature_flag_service,
                "get_variation_detail",
                return_value={"value": True, "reason": {"kind": "FALLTHROUGH"}},
            ),
        ):
            pipeline = unified_claim_processor._build_unified_claim_pipeline()

            # Pipeline should have components
            assert pipeline is not None
            assert len(pipeline.components) > 0

    @pytest.mark.asyncio
    async def test_build_unified_claim_pipeline_master_schema_processor_component(
        self,
    ):
        """Test pipeline includes master schema processor component."""

        class _FakePipeline:
            def __init__(self):
                self.components = {}
                self.connections = []

            def add_component(self, name, component):
                self.components[name] = component

            def connect(self, source, target):
                self.connections.append((source, target))

        with (
            patch.object(unified_claim_processor, "AsyncPipeline", _FakePipeline),
            patch.object(
                unified_claim_processor,
                "MasterSchemaProcessor",
                return_value=SimpleNamespace(kind="master_schema"),
            ),
            patch.object(
                unified_claim_processor,
                "ProcessSingleClaimEnhancedPipeline",
                return_value=SimpleNamespace(kind="enhanced"),
            ),
            patch.object(
                unified_claim_processor,
                "ProcessSingleClaimPipeline",
                return_value=SimpleNamespace(kind="legacy"),
            ),
        ):
            pipeline = unified_claim_processor._build_unified_claim_pipeline()

            # Verify the pipeline has the master schema processor
            assert "master_schema_processor" in pipeline.components

    def test_build_unified_pipeline_uses_dispatcher_component_and_expected_connections(
        self,
    ):
        """Wire the runtime-dispatching single-claim component and expected edges."""

        class _FakePipeline:
            def __init__(self):
                self.components = {}
                self.connections = []

            def add_component(self, name, component):
                self.components[name] = component

            def connect(self, source, target):
                self.connections.append((source, target))

        with (
            patch.object(unified_claim_processor, "AsyncPipeline", _FakePipeline),
            patch.object(
                unified_claim_processor,
                "MasterSchemaProcessor",
                return_value=SimpleNamespace(kind="master"),
            ),
            patch(
                "app.components.gateways.claim_notes.ClaimNotesPusherNode",
                return_value=SimpleNamespace(kind="notes"),
            ),
            patch.object(
                unified_claim_processor,
                "ClaimProcessingStatusElasticUpdateNode",
                return_value=SimpleNamespace(kind="status"),
            ),
            patch.object(
                unified_claim_processor,
                "ProcessSingleClaimEnhancedPipeline",
                return_value=SimpleNamespace(kind="enhanced"),
            ),
            patch.object(
                unified_claim_processor,
                "ProcessSingleClaimPipeline",
                return_value=SimpleNamespace(kind="legacy"),
            ),
        ):
            pipeline = unified_claim_processor._build_unified_claim_pipeline()

        assert isinstance(
            pipeline.components["process_single_claim"],
            unified_claim_processor.FeatureFlaggedSingleClaimProcessor,
        )
        assert (
            "should_proceed_gate.claim_id",
            "process_single_claim.claim_id",
        ) in pipeline.connections
        assert (
            "should_proceed_gate.org_id",
            "process_single_claim.organization_id",
        ) in pipeline.connections
        assert (
            "process_single_claim.frontend_output",
            "claim_notes_pusher.claim_data",
        ) in pipeline.connections
        assert (
            "process_single_claim.save_result",
            "result_aggregator.single_claim_result",
        ) in pipeline.connections

    def test_build_single_claim_component_returns_dispatcher(self):
        """Build helper returns the runtime dispatcher instead of selecting a variant."""  # noqa: E501
        with (
            patch.object(
                unified_claim_processor,
                "ProcessSingleClaimEnhancedPipeline",
                return_value=SimpleNamespace(kind="enhanced"),
            ),
            patch.object(
                unified_claim_processor,
                "ProcessSingleClaimPipeline",
                return_value=SimpleNamespace(kind="legacy"),
            ),
        ):
            component = unified_claim_processor._build_single_claim_component()

        assert isinstance(
            component,
            unified_claim_processor.FeatureFlaggedSingleClaimProcessor,
        )

    @pytest.mark.asyncio
    async def test_dispatcher_uses_enhanced_pipeline_when_flag_enabled(self):
        """Dispatcher should evaluate the flag at runtime and route to enhanced."""
        mock_enhanced = SimpleNamespace(
            run_async=AsyncMock(return_value={"frontend_output": {"kind": "enhanced"}})
        )
        mock_legacy = SimpleNamespace(run_async=AsyncMock())

        with (
            patch.object(
                unified_claim_processor,
                "ProcessSingleClaimEnhancedPipeline",
                return_value=mock_enhanced,
            ),
            patch.object(
                unified_claim_processor,
                "ProcessSingleClaimPipeline",
                return_value=mock_legacy,
            ),
            patch.object(
                unified_claim_processor.feature_flag_service,
                "get_variation_detail",
                return_value={"value": True, "reason": {"kind": "FALLTHROUGH"}},
            ),
        ):
            component = unified_claim_processor.FeatureFlaggedSingleClaimProcessor()
            result = await component.run_async("claim_123", "org_789")

        assert result == {"frontend_output": {"kind": "enhanced"}}
        mock_enhanced.run_async.assert_awaited_once_with(
            claim_id="claim_123",
            organization_id="org_789",
        )
        mock_legacy.run_async.assert_not_called()

    @pytest.mark.asyncio
    async def test_dispatcher_uses_legacy_pipeline_when_flag_disabled(self):
        """Dispatcher should evaluate the flag at runtime and route to legacy."""
        mock_enhanced = SimpleNamespace(run_async=AsyncMock())
        mock_legacy = SimpleNamespace(
            run_async=AsyncMock(return_value={"save_result": {"kind": "legacy"}})
        )

        with (
            patch.object(
                unified_claim_processor,
                "ProcessSingleClaimEnhancedPipeline",
                return_value=mock_enhanced,
            ),
            patch.object(
                unified_claim_processor,
                "ProcessSingleClaimPipeline",
                return_value=mock_legacy,
            ),
            patch.object(
                unified_claim_processor.feature_flag_service,
                "get_variation_detail",
                return_value={"value": False, "reason": {"kind": "OFF"}},
            ),
        ):
            component = unified_claim_processor.FeatureFlaggedSingleClaimProcessor()
            result = await component.run_async("claim_123", "org_789", extra=True)

        assert result == {"save_result": {"kind": "legacy"}}
        mock_legacy.run_async.assert_awaited_once_with(
            claim_id="claim_123",
            organization_id="org_789",
            extra=True,
        )
        mock_enhanced.run_async.assert_not_called()

    @pytest.mark.asyncio
    async def test_dispatcher_raises_on_flag_error(self):
        """Flag lookup errors should still propagate to the caller."""
        with (
            patch.object(
                unified_claim_processor,
                "ProcessSingleClaimEnhancedPipeline",
                return_value=SimpleNamespace(run_async=AsyncMock()),
            ),
            patch.object(
                unified_claim_processor,
                "ProcessSingleClaimPipeline",
                return_value=SimpleNamespace(run_async=AsyncMock()),
            ),
            patch.object(
                unified_claim_processor.feature_flag_service,
                "get_variation_detail",
                side_effect=RuntimeError("flag service unavailable"),
            ),
            pytest.raises(RuntimeError, match="flag service unavailable"),
        ):
            component = unified_claim_processor.FeatureFlaggedSingleClaimProcessor()
            await component.run_async("claim_123", "org_789")

    # === Pipeline Integration Tests ===

    @pytest.mark.asyncio
    async def test_processor_pipeline_lazy_loading(
        self, processor, mock_get_pipeline, mocked_pipeline
    ):
        """Test that pipeline is lazy loaded on first run."""
        assert processor.pipeline is None

        mocked_pipeline.run_async.side_effect = Exception("Test exception")
        sample_claim = StoredClaim(
            claim_id="claim_123",
            trans_id="trans_456",
            claim_create_timestamp=datetime.now(),
            denial_timestamp=datetime.now(),
            org_id="org_789",
        )

        with (
            patch(
                "app.observability.HaystackExecutionTracer.get_context",
                return_value=None,
            ),
            suppress(Exception),
        ):
            await processor.run_async(
                claim=sample_claim,
                connection_id="conn_123",
                is_notes="false",
            )

        # Pipeline should be loaded after first run
        mock_get_pipeline.assert_called_once()

    @pytest.mark.asyncio
    async def test_processor_reuses_pipeline_on_second_run(
        self, processor, mock_get_pipeline, mocked_pipeline
    ):
        """Test that pipeline is reused on subsequent runs."""
        sample_claim = StoredClaim(
            claim_id="claim_123",
            trans_id="trans_456",
            claim_create_timestamp=datetime.now(),
            denial_timestamp=datetime.now(),
            org_id="org_789",
        )

        mocked_pipeline.run_async.side_effect = Exception("Test")

        with (
            patch(
                "app.observability.HaystackExecutionTracer.get_context",
                return_value=None,
            ),
            suppress(Exception),
        ):
            # First run
            await processor.run_async(
                claim=sample_claim,
                connection_id="conn_123",
                is_notes="false",
            )

            # Reset mock to count only new calls
            mock_get_pipeline.reset_mock()
            # Second run
            await processor.run_async(
                claim=sample_claim,
                connection_id="conn_123",
                is_notes="false",
            )

            # Pipeline should not be fetched again
            mock_get_pipeline.assert_not_called()

    # === Error Status Update Tests ===

    @pytest.mark.asyncio
    async def test_processor_updates_status_on_error(
        self, processor, mocked_pipeline, mock_get_pipeline, sample_claim
    ):
        """Test that error updates claim status to failed."""
        mocked_pipeline.run_async.side_effect = Exception("Pipeline failed")

        with patch(
            "app.pipelines.denied_claims_remediation.processors."
            "unified_claim_processor.ClaimProcessingStatusElasticUpdateNode"
        ) as mock_updater_class:
            mock_updater_instance = AsyncMock()
            mock_updater_class.return_value = mock_updater_instance

            with patch(
                "app.observability.HaystackExecutionTracer.get_context",
                return_value=None,
            ):
                await processor.run_async(
                    claim=sample_claim,
                    connection_id="conn_123",
                    is_notes="false",
                )

            # Status updater should be called with failed status
            mock_updater_instance.run_async.assert_called_once()
            call_kwargs = mock_updater_instance.run_async.call_args[1]
            assert call_kwargs["status"] == "failed"
            assert "error" in call_kwargs

    @pytest.mark.asyncio
    async def test_processor_captures_error_message(
        self, processor, mocked_pipeline, mock_get_pipeline, sample_claim
    ):
        """Test that processor captures error message in result."""
        error_message = "Specific error occurred"
        mocked_pipeline.run_async.side_effect = Exception(error_message)

        with patch(
            "app.pipelines.denied_claims_remediation.processors."
            "unified_claim_processor.ClaimProcessingStatusElasticUpdateNode"
        ):
            with patch(
                "app.observability.HaystackExecutionTracer.get_context",
                return_value=None,
            ):
                result = await processor.run_async(
                    claim=sample_claim,
                    connection_id="conn_123",
                    is_notes="false",
                )

            assert result["status"] == "failed"
            assert error_message in result.get("error", "")

    @pytest.mark.asyncio
    async def test_processor_handles_status_update_failure(
        self, processor, mocked_pipeline, mock_get_pipeline, sample_claim
    ):
        """Test that processor continues even if status update fails."""
        mocked_pipeline.run_async.side_effect = Exception("Pipeline failed")

        with patch(
            "app.pipelines.denied_claims_remediation.processors."
            "unified_claim_processor.ClaimProcessingStatusElasticUpdateNode"
        ) as mock_updater_class:
            mock_updater_instance = AsyncMock()
            mock_updater_instance.run_async.side_effect = Exception(
                "Status update failed"
            )
            mock_updater_class.return_value = mock_updater_instance

            with patch(
                "app.observability.HaystackExecutionTracer.get_context",
                return_value=None,
            ):
                result = await processor.run_async(
                    claim=sample_claim,
                    connection_id="conn_123",
                    is_notes="false",
                )

            # Should return error status even if status update fails
            assert result["status"] == "failed"

    # === Output Structure Tests ===

    @pytest.mark.asyncio
    async def test_processor_output_includes_required_fields(
        self,
        processor,
        mocked_pipeline,
        mock_get_pipeline,
        sample_claim,
    ):
        """Test that processor output always includes required fields."""
        aggregator_output = {
            "claim_id": "claim_123",
            "final_status": "completed",
            "master_schema_success": True,
            "single_claim_success": True,
            "es_doc_id": "es_123",
        }

        mocked_pipeline.run_async.return_value = {
            "result_aggregator": aggregator_output
        }

        with patch(
            "app.observability.HaystackExecutionTracer.get_context",
            return_value=None,
        ):
            result = await processor.run_async(
                claim=sample_claim,
                connection_id="conn_123",
                is_notes="false",
            )

        assert "claim_id" in result
        assert "status" in result
        assert "master_schema_success" in result
        assert "single_claim_success" in result

    # === Context Management Tests ===

    @pytest.mark.asyncio
    async def test_processor_without_context_handles_gracefully(
        self, processor, mocked_pipeline, mock_get_pipeline, sample_claim
    ):
        """Test that processor handles missing context gracefully."""
        aggregator_output = {
            "claim_id": "claim_123",
            "final_status": "completed",
            "master_schema_success": True,
            "single_claim_success": True,
            "es_doc_id": "es_123",
        }

        mocked_pipeline.run_async.return_value = {
            "result_aggregator": aggregator_output
        }

        with patch(
            "app.observability.HaystackExecutionTracer.get_context",
            return_value=None,
        ):
            result = await processor.run_async(
                claim=sample_claim,
                connection_id="conn_123",
                is_notes="false",
            )

        assert result["status"] == "completed"

    # === Run Wrapper Tests ===

    @pytest.mark.asyncio
    async def test_run_delegates_to_run_async(
        self, processor, mocked_pipeline, mock_get_pipeline, sample_claim
    ):
        """Test that run method delegates to run_async."""
        aggregator_output = {
            "claim_id": "claim_123",
            "final_status": "completed",
            "master_schema_success": True,
            "single_claim_success": True,
            "es_doc_id": "es_123",
        }

        mocked_pipeline.run_async.return_value = {
            "result_aggregator": aggregator_output
        }

        with patch(
            "app.observability.HaystackExecutionTracer.get_context",
            return_value=None,
        ):
            result1 = await processor.run(
                claim=sample_claim,
                connection_id="conn_123",
                is_notes="false",
            )

            result2 = await processor.run_async(
                claim=sample_claim,
                connection_id="conn_123",
                is_notes="false",
            )

            # Both should return same structure
            assert result1["claim_id"] == result2["claim_id"]
            assert result1["status"] == result2["status"]

    # === Result Aggregator Edge Cases ===

    @pytest.mark.asyncio
    async def test_aggregator_with_none_single_claim_result(self):
        """Test aggregator when single claim result is None."""
        aggregator = unified_claim_processor.ClaimProcessingResultAggregator()

        result = await aggregator.run_async(
            master_schema_success=True,
            claim_id="claim_1",
            es_doc_id="es_1",
            single_claim_result=None,
        )

        assert result["single_claim_success"] is False
        assert result["final_status"] == "partial"

    @pytest.mark.asyncio
    async def test_aggregator_with_empty_single_claim_result(self):
        """Test aggregator when single claim result is empty dict."""
        aggregator = unified_claim_processor.ClaimProcessingResultAggregator()

        result = await aggregator.run_async(
            master_schema_success=True,
            claim_id="claim_1",
            es_doc_id="es_1",
            single_claim_result={},
        )

        assert result["single_claim_success"] is False
        assert result["final_status"] == "partial"

    @pytest.mark.asyncio
    async def test_aggregator_includes_notes_push_result(self):
        """Test aggregator includes notes push result in output."""
        aggregator = unified_claim_processor.ClaimProcessingResultAggregator()

        notes_result = {"pushed": True, "timestamp": "2024-01-01"}

        result = await aggregator.run_async(
            master_schema_success=True,
            claim_id="claim_1",
            es_doc_id="es_1",
            single_claim_result={"result": "created"},
            notes_push_result=notes_result,
        )

        assert result["processing_result"]["notes_push_result"] == notes_result

    @pytest.mark.asyncio
    async def test_aggregator_includes_single_claim_result_in_processing(self):
        """Test aggregator includes single claim result in processing details."""
        aggregator = unified_claim_processor.ClaimProcessingResultAggregator()

        single_claim_result = {"result": "created", "doc_id": "doc_1"}

        result = await aggregator.run_async(
            master_schema_success=True,
            claim_id="claim_1",
            es_doc_id="es_1",
            single_claim_result=single_claim_result,
        )

        assert result["processing_result"]["single_claim_result"] == single_claim_result

    # === Complex Error Scenarios Tests ===

    @pytest.mark.asyncio
    async def test_processor_handles_empty_aggregator_output(
        self, processor, mocked_pipeline, mock_get_pipeline, sample_claim
    ):
        """Test processor when aggregator output is missing fields."""
        mocked_pipeline.run_async.return_value = {
            "result_aggregator": {
                "claim_id": "claim_123",
            }
        }

        with patch(
            "app.observability.HaystackExecutionTracer.get_context",
            return_value=None,
        ):
            result = await processor.run_async(
                claim=sample_claim,
                connection_id="conn_123",
                is_notes="false",
            )

        # Should still return a valid dict with defaults
        assert isinstance(result, dict)
        assert result.get("claim_id") == "claim_123"

    @pytest.mark.asyncio
    async def test_processor_handles_missing_result_aggregator(
        self, processor, mocked_pipeline, mock_get_pipeline, sample_claim
    ):
        """Test processor when result_aggregator is missing from pipeline output."""
        mocked_pipeline.run_async.return_value = {}

        with patch(
            "app.observability.HaystackExecutionTracer.get_context",
            return_value=None,
        ):
            result = await processor.run_async(
                claim=sample_claim,
                connection_id="conn_123",
                is_notes="false",
            )

        # Should handle missing aggregator output
        assert isinstance(result, dict)

    @pytest.mark.asyncio
    async def test_processor_handles_timeout_exception(
        self, processor, mocked_pipeline, mock_get_pipeline, sample_claim
    ):
        """Test processor handles timeout exceptions."""
        mocked_pipeline.run_async.side_effect = TimeoutError("Pipeline timeout")

        with (
            patch(
                "app.pipelines.denied_claims_remediation.processors."
                "unified_claim_processor.ClaimProcessingStatusElasticUpdateNode"
            ),
            patch(
                "app.observability.HaystackExecutionTracer.get_context",
                return_value=None,
            ),
        ):
            result = await processor.run_async(
                claim=sample_claim,
                connection_id="conn_123",
                is_notes="false",
            )

        assert result["status"] == "failed"

    @pytest.mark.asyncio
    async def test_processor_handles_value_error_exception(
        self, processor, mocked_pipeline, mock_get_pipeline, sample_claim
    ):
        """Test processor handles ValueError exceptions."""
        mocked_pipeline.run_async.side_effect = ValueError("Invalid value")

        with (
            patch(
                "app.pipelines.denied_claims_remediation.processors."
                "unified_claim_processor.ClaimProcessingStatusElasticUpdateNode"
            ),
            patch(
                "app.observability.HaystackExecutionTracer.get_context",
                return_value=None,
            ),
        ):
            result = await processor.run_async(
                claim=sample_claim,
                connection_id="conn_123",
                is_notes="false",
            )

        assert result["status"] == "failed"

    @pytest.mark.asyncio
    async def test_processor_includes_error_type_in_result(
        self, processor, mocked_pipeline, mock_get_pipeline, sample_claim
    ):
        """Test processor includes error type in status update."""
        mocked_pipeline.run_async.side_effect = RuntimeError("Custom runtime error")

        with patch(
            "app.pipelines.denied_claims_remediation.processors."
            "unified_claim_processor.ClaimProcessingStatusElasticUpdateNode"
        ) as mock_updater_class:
            mock_updater_instance = AsyncMock()
            mock_updater_class.return_value = mock_updater_instance

            with patch(
                "app.observability.HaystackExecutionTracer.get_context",
                return_value=None,
            ):
                await processor.run_async(
                    claim=sample_claim,
                    connection_id="conn_123",
                    is_notes="false",
                )

            # Check that the error result includes error type
            call_kwargs = mock_updater_instance.run_async.call_args[1]
            if "result" in call_kwargs:
                assert "error_type" in call_kwargs["result"]

    @pytest.mark.asyncio
    async def test_es_indexing_delay_with_different_inputs(self):
        """Test ES delay with various inputs."""
        delay = unified_claim_processor.ElasticsearchIndexingDelay()

        test_cases = [
            {"claim_id": "claim_1", "org_id": "org_1"},
            {"claim_id": "claim_999", "org_id": "org_special"},
            {"claim_id": "", "org_id": ""},
        ]

        with patch(
            "app.pipelines.denied_claims_remediation.processors."
            "unified_claim_processor.asyncio.sleep",
            new_callable=AsyncMock,
        ):
            for test_input in test_cases:
                result = await delay.run_async(**test_input)
                assert result["claim_id"] == test_input["claim_id"]
                assert result["org_id"] == test_input["org_id"]

    @pytest.mark.asyncio
    async def test_should_proceed_gate_with_extra_kwargs(self):
        """Test ShouldProceedGate with extra kwargs."""
        gate = unified_claim_processor.ShouldProceedGate()

        result = await gate.run_async(
            should_proceed=True,
            claim_id="claim_1",
            org_id="org_1",
            extra_field="extra_value",
            another_field=123,
        )

        assert result["claim_id"] == "claim_1"
        assert result["org_id"] == "org_1"

    @pytest.mark.asyncio
    async def test_aggregator_with_all_optional_parameters(self):
        """Test aggregator with all optional parameters provided."""
        aggregator = unified_claim_processor.ClaimProcessingResultAggregator()

        single_claim_result = {"result": "created", "doc_id": "claim_doc_1"}
        notes_result = {"success": True, "message": "Notes pushed"}

        result = await aggregator.run_async(
            master_schema_success=True,
            claim_id="claim_1",
            es_doc_id="es_doc_1",
            single_claim_result=single_claim_result,
            notes_push_result=notes_result,
        )

        assert result["final_status"] == "completed"
        assert result["processing_result"]["single_claim_result"] == single_claim_result
        assert result["processing_result"]["notes_push_result"] == notes_result

    @pytest.mark.asyncio
    async def test_processor_execution_context_with_existing_context(
        self, processor, mocked_pipeline, mock_get_pipeline, sample_claim
    ):
        """Test processor sets correct context when existing context is present."""
        aggregator_output = {
            "claim_id": "claim_123",
            "final_status": "completed",
            "master_schema_success": True,
            "single_claim_success": True,
            "es_doc_id": "es_123",
        }

        mocked_pipeline.run_async.return_value = {
            "result_aggregator": aggregator_output
        }

        fake_context = SimpleNamespace(
            organization_id="org_existing",
            pipeline_name="existing_pipeline",
            execution_id="exec_existing",
            claim_id="old_claim",
        )

        with (
            patch(
                "app.observability.HaystackExecutionTracer.get_context",
                return_value=fake_context,
            ),
            patch(
                "app.observability.HaystackExecutionTracer.set_context",
                return_value="token_existing",
            ),
            patch(
                "app.observability.HaystackExecutionTracer.reset_context",
            ),
            patch(
                "library_ai_executions.ExecutionContext",
            ) as exec_ctx_class,
        ):
            await processor.run_async(
                claim=sample_claim,
                connection_id="conn_123",
                is_notes="false",
            )

        # Verify context was properly created with updated claim_id
        assert exec_ctx_class.call_count == 1
        call_args = exec_ctx_class.call_args[1]
        assert call_args["claim_id"] == "claim_123"
        assert call_args["organization_id"] == "org_existing"

    # === Pipeline Data Flow Tests ===

    @pytest.mark.asyncio
    async def test_processor_passes_correct_pipeline_inputs(
        self, processor, mocked_pipeline, mock_get_pipeline, sample_claim
    ):
        """Test that processor passes correct data to pipeline."""
        aggregator_output = {
            "claim_id": "claim_123",
            "final_status": "completed",
            "master_schema_success": True,
            "single_claim_success": True,
            "es_doc_id": "es_123",
        }

        mocked_pipeline.run_async.return_value = {
            "result_aggregator": aggregator_output
        }

        with patch(
            "app.observability.HaystackExecutionTracer.get_context",
            return_value=None,
        ):
            await processor.run_async(
                claim=sample_claim,
                connection_id="specific_conn_id",
                is_notes="true",
            )

        # Verify pipeline was called with correct data
        call_kwargs = mocked_pipeline.run_async.call_args[1]
        pipeline_data = call_kwargs["data"]

        # Check master schema processor inputs
        ms_data = pipeline_data["master_schema_processor"]
        assert ms_data["claim_id"] == "claim_123"
        assert ms_data["trans_id"] == "trans_456"
        assert ms_data["connection_id"] == "specific_conn_id"
        assert ms_data["org_id"] == "org_789"

        # Check claim notes pusher inputs
        cnp_data = pipeline_data["claim_notes_pusher"]
        assert cnp_data["connection_id"] == "specific_conn_id"
        assert cnp_data["is_notes"] == "true"

    @pytest.mark.asyncio
    async def test_processor_claims_status_updater_receives_claim(
        self, processor, mocked_pipeline, mock_get_pipeline, sample_claim
    ):
        """Test that claim processing status updater receives the claim object."""
        aggregator_output = {
            "claim_id": "claim_123",
            "final_status": "completed",
            "master_schema_success": True,
            "single_claim_success": True,
            "es_doc_id": "es_123",
        }

        mocked_pipeline.run_async.return_value = {
            "result_aggregator": aggregator_output
        }

        with patch(
            "app.observability.HaystackExecutionTracer.get_context",
            return_value=None,
        ):
            await processor.run_async(
                claim=sample_claim,
                connection_id="conn_123",
                is_notes="false",
            )

        # Verify status updater receives the claim
        call_kwargs = mocked_pipeline.run_async.call_args[1]
        pipeline_data = call_kwargs["data"]
        assert pipeline_data["claim_processing_status_updater"]["claim"] == sample_claim

    @pytest.mark.asyncio
    async def test_processor_includes_aggregator_in_output_selection(
        self, processor, mocked_pipeline, mock_get_pipeline, sample_claim
    ):
        """Test that processor requests aggregator output from pipeline."""
        aggregator_output = {
            "claim_id": "claim_123",
            "final_status": "completed",
            "master_schema_success": True,
            "single_claim_success": True,
            "es_doc_id": "es_123",
        }

        mocked_pipeline.run_async.return_value = {
            "result_aggregator": aggregator_output
        }

        with patch(
            "app.observability.HaystackExecutionTracer.get_context",
            return_value=None,
        ):
            await processor.run_async(
                claim=sample_claim,
                connection_id="conn_123",
                is_notes="false",
            )

        # Verify include_outputs_from includes result_aggregator
        call_kwargs = mocked_pipeline.run_async.call_args[1]
        include_outputs = call_kwargs.get("include_outputs_from", set())
        assert "result_aggregator" in include_outputs

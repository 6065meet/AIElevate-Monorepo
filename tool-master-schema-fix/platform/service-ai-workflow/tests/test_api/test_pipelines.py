"""Tests for pipelines API endpoint."""

import asyncio
import json
from unittest.mock import AsyncMock, MagicMock, create_autospec, patch

import pytest
from fastapi import HTTPException
from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_redis_client import RedisLockError

from app.models.denied_claims import DeniedClaimsRemediationRequest
from app.models.pipelines import (
    BuildCorpusRequest,
    ICD10CollectionRequest,
    PipelineRequest,
    PipelineResponse,
    UnifiedClaimProcessRequest,
)
from app.pipelines.cms_coverage_collection.corpus_metadata import (
    CMS_COVERAGE_SCHEMA_REVISION,
)


class TestPipelineEndpoint:
    """Test the pipelines API endpoint."""

    def test_pipeline_request_model(self):
        """Test creating a PipelineRequest."""
        req = PipelineRequest(query="test query")
        assert req.query == "test query"
        assert req.params is None

    def test_pipeline_request_model_with_params(self):
        """Test creating a PipelineRequest with params."""
        req = PipelineRequest(query="test", params={"key": "value"})
        assert req.query == "test"
        assert req.params == {"key": "value"}

    def test_pipeline_response_model(self):
        """Test creating a PipelineResponse."""
        resp = PipelineResponse(pipeline="test", answer="response")
        assert resp.pipeline == "test"
        assert resp.answer == "response"

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.pipelines.get_pipeline")
    async def test_run_rag_pipeline_success(self, mock_get_pipeline):
        """Test running a RAG pipeline successfully."""
        mock_pipeline = AsyncMock()
        mock_pipeline.run.return_value = {
            "generator": {"reply": "test answer"},
        }
        mock_get_pipeline.return_value = mock_pipeline

        from app.api.v1.endpoints.pipelines import run_rag_pipeline

        result = await run_rag_pipeline(
            "test_pipeline", PipelineRequest(query="test query")
        )

        assert result.pipeline == "test_pipeline"
        assert result.answer == "test answer"
        mock_pipeline.run.assert_called_once_with(
            data={
                "retriever": {"query": "test query"},
                "prompt": {"query": "test query"},
            }
        )

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.pipelines.get_pipeline")
    async def test_run_rag_pipeline_unknown(self, mock_get_pipeline):
        """Test running unknown RAG pipeline raises error."""
        mock_get_pipeline.side_effect = KeyError("Unknown workflow")

        from app.api.v1.endpoints.pipelines import run_rag_pipeline

        with pytest.raises(HTTPException) as exc_info:
            await run_rag_pipeline("unknown", PipelineRequest(query="test"))

        assert exc_info.value.status_code == 404
        assert "Unknown workflow" in str(exc_info.value.detail)

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.pipelines.get_pipeline")
    async def test_run_rag_pipeline_invalid_output(self, mock_get_pipeline):
        """Test running RAG pipeline with invalid output shape."""
        mock_pipeline = AsyncMock()
        mock_pipeline.run.return_value = {"invalid": "output"}
        mock_get_pipeline.return_value = mock_pipeline

        from app.api.v1.endpoints.pipelines import run_rag_pipeline

        with pytest.raises(HTTPException) as exc_info:
            await run_rag_pipeline("test", PipelineRequest(query="test"))

        assert exc_info.value.status_code == 500
        assert "unexpected shape" in str(exc_info.value.detail)

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.pipelines.verify_filename")
    @patch("app.api.v1.endpoints.pipelines.sanitize_file_path")
    @patch("app.api.v1.endpoints.pipelines.ChargemasterPipelineFactory")
    @patch("app.api.v1.endpoints.pipelines.asyncio.create_task")
    async def test_run_chargemaster_success(
        self, mock_create_task, mock_factory, mock_sanitize, mock_verify
    ):
        """Test running chargemaster pipeline successfully."""
        mock_verify.return_value = "safe_filename.csv"
        mock_sanitize.return_value = "/safe/path/safe_filename.csv"

        mock_factory_instance = MagicMock()
        mock_factory_instance.run = AsyncMock()
        mock_factory.return_value = mock_factory_instance

        mock_task = MagicMock()
        mock_task.add_done_callback = MagicMock()

        import asyncio as _real_asyncio

        def _create_task(task_coroutine):
            # Schedule on the running loop so the factory mock inside the
            # wrapper coroutine actually executes when the test yields.
            _real_asyncio.get_running_loop().create_task(task_coroutine)
            return mock_task

        mock_create_task.side_effect = _create_task

        from app.api.v1.endpoints.pipelines import run_chargemaster

        body = PipelineRequest(
            query="",
            params={
                "csv_filename": "test.csv",
                "contract_id": "123",
                "payer_id": "456",
                "payer_name": "Test Payer",
            },
        )

        result = await run_chargemaster(body)
        # Yield to the event loop so the scheduled background task executes
        # before we assert on the factory and run calls.
        await _real_asyncio.sleep(0)

        assert result.pipeline == "chargemaster"
        assert result.answer == "Chargemaster pipeline started successfully."

        mock_verify.assert_called_once_with("test.csv")
        mock_sanitize.assert_called_once_with("safe_filename.csv")
        mock_factory_instance.run.assert_called_once_with(
            "/safe/path/safe_filename.csv",
            contract_id="123",
            payer_id="456",
            payer_name="Test Payer",
        )
        mock_create_task.assert_called_once()
        mock_task.add_done_callback.assert_called_once()

    @pytest.mark.asyncio
    async def test_run_chargemaster_invalid_params_not_dict(self):
        """Test running chargemaster with invalid params type."""
        from pydantic import ValidationError

        from app.api.v1.endpoints.pipelines import run_chargemaster

        # PipelineRequest expects params to be dict or None, passing
        # string will raise ValidationError
        with pytest.raises(ValidationError):
            body = PipelineRequest(query="", params="not_a_dict")
            await run_chargemaster(body)

    @pytest.mark.asyncio
    async def test_run_chargemaster_missing_params(self):
        """Test running chargemaster with missing parameters."""
        from app.api.v1.endpoints.pipelines import run_chargemaster

        body = PipelineRequest(
            query="",
            params={
                "csv_filename": "test.csv",
                "contract_id": "123",
                # Missing payer_id and payer_name
            },
        )

        with pytest.raises(HTTPException) as exc_info:
            await run_chargemaster(body)

        assert exc_info.value.status_code == 400
        assert "Missing one or more parameters" in str(exc_info.value.detail)

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.pipelines.verify_filename")
    @patch("app.api.v1.endpoints.pipelines.sanitize_file_path")
    async def test_run_chargemaster_null_contract_id(self, mock_sanitize, mock_verify):
        """Test running chargemaster with null contract_id."""
        mock_verify.return_value = "safe_filename.csv"
        mock_sanitize.return_value = "/safe/path/safe_filename.csv"

        from app.api.v1.endpoints.pipelines import run_chargemaster

        body = PipelineRequest(
            query="",
            params={
                "csv_filename": "test.csv",
                "contract_id": None,
                "payer_id": "456",
                "payer_name": "Test Payer",
            },
        )

        with pytest.raises(HTTPException) as exc_info:
            await run_chargemaster(body)

        assert exc_info.value.status_code == 400
        assert "contract_id parameter cannot be null" in str(exc_info.value.detail)

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.pipelines.verify_filename")
    @patch("app.api.v1.endpoints.pipelines.sanitize_file_path")
    async def test_run_chargemaster_null_payer_id(self, mock_sanitize, mock_verify):
        """Test running chargemaster with null payer_id."""
        mock_verify.return_value = "safe_filename.csv"
        mock_sanitize.return_value = "/safe/path/safe_filename.csv"

        from app.api.v1.endpoints.pipelines import run_chargemaster

        body = PipelineRequest(
            query="",
            params={
                "csv_filename": "test.csv",
                "contract_id": "123",
                "payer_id": None,
                "payer_name": "Test Payer",
            },
        )

        with pytest.raises(HTTPException) as exc_info:
            await run_chargemaster(body)

        assert exc_info.value.status_code == 400
        assert "payer_id parameter cannot be null" in str(exc_info.value.detail)

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.pipelines.verify_filename")
    @patch("app.api.v1.endpoints.pipelines.sanitize_file_path")
    async def test_run_chargemaster_null_payer_name(self, mock_sanitize, mock_verify):
        """Test running chargemaster with null payer_name."""
        mock_verify.return_value = "safe_filename.csv"
        mock_sanitize.return_value = "/safe/path/safe_filename.csv"

        from app.api.v1.endpoints.pipelines import run_chargemaster

        body = PipelineRequest(
            query="",
            params={
                "csv_filename": "test.csv",
                "contract_id": "123",
                "payer_id": "456",
                "payer_name": None,
            },
        )

        with pytest.raises(HTTPException) as exc_info:
            await run_chargemaster(body)

        assert exc_info.value.status_code == 400
        assert "payer_name parameter cannot be null" in str(exc_info.value.detail)

    @pytest.mark.asyncio
    @patch(
        "app.api.v1.endpoints.pipelines.get_pipeline",
        new_callable=AsyncMock,
    )
    @patch("app.api.v1.endpoints.pipelines.get_denied_claims_runtime_coordinator")
    async def test_run_denied_claims_remediation_success(
        self,
        mock_runtime_coordinator,
        mock_pipeline_class,
    ):
        """Test running denied claims remediation pipeline successfully."""
        mock_pipeline = AsyncMock()
        mock_pipeline.run = AsyncMock()
        mock_pipeline_class.return_value = mock_pipeline
        mock_runtime_coordinator.return_value.claim_running = AsyncMock(
            return_value=MagicMock(
                accepted=True,
                record=MagicMock(owner_token="workflow-owner", execution_id="exec123"),
            )
        )
        mock_runtime_coordinator.return_value.release = AsyncMock()

        from app.api.v1.endpoints.pipelines import run_denied_claims_remediation

        body = DeniedClaimsRemediationRequest(
            connection_id="conn123",
            org_id="org123",
            run_by_timestamp="2023-01-01T00:00:00",
            is_notes="false",
            execution_id="exec123",
            executor_handoff_token="handoff-1",
        )

        result = await run_denied_claims_remediation(body)

        assert result.pipeline == "denied_claims_remediation"
        answer_data = json.loads(result.answer)
        assert answer_data["status"] == "accepted"
        assert answer_data["message"] == "Denied claims remediation pipeline started"
        assert answer_data["execution_id"] == "exec123"

    @pytest.mark.asyncio
    @patch(
        "app.api.v1.endpoints.pipelines.HaystackExecutionTracer.initialize_execution",
        new_callable=AsyncMock,
    )
    @patch(
        "app.api.v1.endpoints.pipelines.get_pipeline",
        new_callable=AsyncMock,
    )
    @patch("app.api.v1.endpoints.pipelines.get_denied_claims_runtime_coordinator")
    async def test_run_denied_claims_remediation_generates_execution_id(
        self,
        mock_runtime_coordinator,
        mock_pipeline_class,
        mock_initialize_execution,
    ):
        """Test denied claims remediation returns generated execution_id when absent."""
        mock_pipeline = AsyncMock()
        mock_pipeline.run = AsyncMock()
        mock_pipeline_class.return_value = mock_pipeline

        async def _initialize_execution(context):
            context.execution_id = "generated-exec-123"
            return context.execution_id

        mock_initialize_execution.side_effect = _initialize_execution
        mock_runtime = MagicMock()
        mock_runtime.claim_running = AsyncMock(
            return_value=MagicMock(
                accepted=True,
                record=MagicMock(
                    owner_token="workflow-owner",
                    execution_id=None,
                ),
            )
        )
        mock_runtime.set_execution_id = AsyncMock(
            side_effect=lambda *args, **kwargs: MagicMock(
                accepted=True,
                record=MagicMock(
                    owner_token="workflow-owner",
                    execution_id=kwargs["execution_id"],
                ),
            )
        )
        mock_runtime.release = AsyncMock()
        mock_runtime_coordinator.return_value = mock_runtime

        from app.api.v1.endpoints.pipelines import run_denied_claims_remediation

        body = DeniedClaimsRemediationRequest(
            connection_id="conn123",
            org_id="org123",
            run_by_timestamp="2023-01-01T00:00:00",
            is_notes="false",
            execution_id=None,
            executor_handoff_token="handoff-1",
        )

        result = await run_denied_claims_remediation(body)

        assert result.pipeline == "denied_claims_remediation"
        answer_data = json.loads(result.answer)
        assert answer_data["status"] == "accepted"
        assert answer_data["message"] == "Denied claims remediation pipeline started"
        assert answer_data["execution_id"] == "generated-exec-123"
        mock_initialize_execution.assert_awaited_once()

    @pytest.mark.asyncio
    @patch(
        "app.api.v1.endpoints.pipelines.get_pipeline",
        new_callable=AsyncMock,
    )
    @patch("app.api.v1.endpoints.pipelines.get_denied_claims_runtime_coordinator")
    @patch("app.api.v1.endpoints.pipelines.logger")
    async def test_run_denied_claims_remediation_failure(
        self,
        mock_logger,
        mock_runtime_coordinator,
        mock_pipeline_class,
    ):
        """Test denied claims remediation pipeline failure."""
        mock_pipeline_class.side_effect = Exception("Pipeline initialization failed")
        mock_runtime_coordinator.return_value.claim_running = AsyncMock(
            return_value=MagicMock(
                accepted=True,
                record=MagicMock(owner_token="workflow-owner", execution_id="exec123"),
            )
        )
        mock_runtime_coordinator.return_value.release = AsyncMock()

        from app.api.v1.endpoints.pipelines import run_denied_claims_remediation

        body = DeniedClaimsRemediationRequest(
            connection_id="conn123",
            org_id="org123",
            execution_id="exec123",
            executor_handoff_token="handoff-1",
        )

        with pytest.raises(HTTPException) as exc_info:
            await run_denied_claims_remediation(body)

        assert exc_info.value.status_code == 500
        assert "Failed to start pipeline" in str(exc_info.value.detail)
        mock_logger.error.assert_called()

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.pipelines.verify_filename")
    @patch("app.api.v1.endpoints.pipelines.sanitize_file_path")
    @patch("app.api.v1.endpoints.pipelines.asyncio.create_task")
    @patch("app.api.v1.endpoints.pipelines.ChargemasterPipelineFactory")
    async def test_chargemaster_task_exception_callback(
        self, mock_factory, mock_create_task, mock_sanitize, mock_verify
    ):
        """Test that chargemaster task exception is logged."""
        mock_verify.return_value = "safe_filename.csv"
        mock_sanitize.return_value = "/safe/path/safe_filename.csv"

        mock_factory_instance = MagicMock()
        mock_factory_instance.run = AsyncMock()
        mock_factory.return_value = mock_factory_instance

        mock_task = MagicMock()
        exception = Exception("Test exception")
        mock_task.exception.return_value = exception

        def _create_task(task_coroutine):
            task_coroutine.close()
            return mock_task

        mock_create_task.side_effect = _create_task

        import app.api.v1.endpoints.pipelines as pipelines_module
        from app.api.v1.endpoints.pipelines import run_chargemaster

        # Mock logger
        with patch.object(pipelines_module.logger, "error") as mock_logger:
            body = PipelineRequest(
                query="",
                params={
                    "csv_filename": "test.csv",
                    "contract_id": "123",
                    "payer_id": "456",
                    "payer_name": "Test Payer",
                },
            )

            await run_chargemaster(body)

            # Get the callback that was added
            callback = mock_task.add_done_callback.call_args[0][0]

            # Execute the callback
            callback(mock_task)

            # Verify error was logged
            mock_logger.assert_called_with(f"Chargemaster pipeline failed: {exception}")

    def test_unified_claim_process_request_model(self):
        """Test creating a UnifiedClaimProcessRequest."""
        req = UnifiedClaimProcessRequest(
            claim_id="claim-123", org_id="org-456", trans_id="trans-789"
        )
        assert req.claim_id == "claim-123"
        assert req.org_id == "org-456"
        assert req.trans_id == "trans-789"
        assert req.connection_id is None
        assert req.is_notes == "false"

    def test_unified_claim_process_request_model_with_optional_fields(self):
        """Test creating a UnifiedClaimProcessRequest with optional fields."""
        req = UnifiedClaimProcessRequest(
            claim_id="claim-123",
            org_id="org-456",
            trans_id="trans-789",
            connection_id="conn-abc",
            is_notes="true",
        )
        assert req.claim_id == "claim-123"
        assert req.org_id == "org-456"
        assert req.trans_id == "trans-789"
        assert req.connection_id == "conn-abc"
        assert req.is_notes == "true"

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.pipelines.execution_context")
    @patch(
        "app.pipelines.denied_claims_remediation.processors.unified_claim_processor.UnifiedClaimProcessor"
    )
    async def test_run_unified_claim_process_success(
        self, mock_processor_class, mock_execution_context
    ):
        """Test unified claim processing success."""
        # Mock execution_context as an async context manager
        mock_execution_context.return_value.__aenter__ = AsyncMock(return_value=None)
        mock_execution_context.return_value.__aexit__ = AsyncMock(return_value=False)

        mock_processor = AsyncMock()
        mock_processor.run_async.return_value = {
            "claim_id": "claim-123",
            "status": "completed",
            "master_schema_success": True,
            "single_claim_success": True,
            "es_doc_id": "doc-456",
            "claim_doc_id": "claim-doc-789",
        }
        mock_processor_class.return_value = mock_processor

        from app.api.v1.endpoints.pipelines import run_unified_claim_process

        body = UnifiedClaimProcessRequest(
            claim_id="claim-123", org_id="org-456", trans_id="trans-789"
        )

        result = await run_unified_claim_process(body)

        assert result.pipeline == "unified_claim_process"
        answer_data = json.loads(result.answer)
        assert answer_data["status"] == "success"
        assert answer_data["claim_id"] == "claim-123"
        assert answer_data["final_status"] == "completed"
        assert answer_data["master_schema_success"] is True
        assert answer_data["single_claim_success"] is True
        assert answer_data["es_doc_id"] == "doc-456"

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.pipelines.execution_context")
    @patch(
        "app.pipelines.denied_claims_remediation.processors.unified_claim_processor.UnifiedClaimProcessor"
    )
    async def test_run_unified_claim_process_with_connection_id(
        self, mock_processor_class, mock_execution_context
    ):
        """Test unified claim processing with connection_id."""
        # Mock execution_context as an async context manager
        mock_execution_context.return_value.__aenter__ = AsyncMock(return_value=None)
        mock_execution_context.return_value.__aexit__ = AsyncMock(return_value=False)

        mock_processor = AsyncMock()
        mock_processor.run_async.return_value = {
            "claim_id": "claim-123",
            "status": "completed",
            "master_schema_success": True,
            "single_claim_success": True,
            "es_doc_id": "doc-456",
            "claim_doc_id": "claim-doc-789",
        }
        mock_processor_class.return_value = mock_processor

        from app.api.v1.endpoints.pipelines import run_unified_claim_process

        body = UnifiedClaimProcessRequest(
            claim_id="claim-123",
            org_id="org-456",
            trans_id="trans-789",
            connection_id="conn-abc",
            is_notes="true",
        )

        result = await run_unified_claim_process(body)

        # Verify processor was called with correct parameters
        call_args = mock_processor.run_async.call_args
        assert call_args[1]["connection_id"] == "conn-abc"
        assert call_args[1]["is_notes"] == "true"

        assert result.pipeline == "unified_claim_process"
        answer_data = json.loads(result.answer)
        assert answer_data["status"] == "success"

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.pipelines.execution_context")
    @patch(
        "app.pipelines.denied_claims_remediation.processors.unified_claim_processor.UnifiedClaimProcessor"
    )
    async def test_run_unified_claim_process_partial_success(
        self, mock_processor_class, mock_execution_context
    ):
        """Test unified claim processing with partial success."""
        # Mock execution_context as an async context manager
        mock_execution_context.return_value.__aenter__ = AsyncMock(return_value=None)
        mock_execution_context.return_value.__aexit__ = AsyncMock(return_value=False)

        mock_processor = AsyncMock()
        mock_processor.run_async.return_value = {
            "claim_id": "claim-123",
            "status": "partial",
            "master_schema_success": True,
            "single_claim_success": False,
            "es_doc_id": "doc-456",
            "claim_doc_id": None,
        }
        mock_processor_class.return_value = mock_processor

        from app.api.v1.endpoints.pipelines import run_unified_claim_process

        body = UnifiedClaimProcessRequest(
            claim_id="claim-123", org_id="org-456", trans_id="trans-789"
        )

        result = await run_unified_claim_process(body)

        answer_data = json.loads(result.answer)
        assert answer_data["status"] == "success"
        assert answer_data["final_status"] == "partial"
        assert answer_data["master_schema_success"] is True
        assert answer_data["single_claim_success"] is False

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.pipelines.execution_context")
    @patch(
        "app.pipelines.denied_claims_remediation.processors.unified_claim_processor.UnifiedClaimProcessor"
    )
    async def test_run_unified_claim_process_failed_result_raises(
        self, mock_processor_class, mock_execution_context
    ):
        """A returned failed result should not be reported as success."""
        mock_execution_context.return_value.__aenter__ = AsyncMock(return_value=None)
        mock_execution_context.return_value.__aexit__ = AsyncMock(return_value=False)

        mock_processor = AsyncMock()
        mock_processor.run_async.return_value = {
            "claim_id": "claim-123",
            "status": "failed",
            "error": "claim processing failed",
            "master_schema_success": False,
            "single_claim_success": False,
        }
        mock_processor_class.return_value = mock_processor

        from app.api.v1.endpoints.pipelines import run_unified_claim_process

        body = UnifiedClaimProcessRequest(
            claim_id="claim-123", org_id="org-456", trans_id="trans-789"
        )

        with pytest.raises(HTTPException) as exc_info:
            await run_unified_claim_process(body)

        assert exc_info.value.status_code == 500
        assert "claim processing failed" in str(exc_info.value.detail)

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.pipelines.execution_context")
    @patch(
        "app.pipelines.denied_claims_remediation.processors.unified_claim_processor.UnifiedClaimProcessor"
    )
    @patch("app.api.v1.endpoints.pipelines.logger")
    async def test_run_unified_claim_process_failure(
        self, mock_logger, mock_processor_class, mock_execution_context
    ):
        """Test unified claim processing failure."""
        # Mock execution_context as an async context manager
        mock_execution_context.return_value.__aenter__ = AsyncMock(return_value=None)
        mock_execution_context.return_value.__aexit__ = AsyncMock(return_value=False)

        mock_processor = AsyncMock()
        mock_processor.run_async.side_effect = Exception("Processor error")
        mock_processor_class.return_value = mock_processor

        from app.api.v1.endpoints.pipelines import run_unified_claim_process

        body = UnifiedClaimProcessRequest(
            claim_id="claim-123", org_id="org-456", trans_id="trans-789"
        )

        with pytest.raises(HTTPException) as exc_info:
            await run_unified_claim_process(body)

        assert exc_info.value.status_code == 500
        assert "Processor error" in str(exc_info.value.detail)
        mock_logger.error.assert_called()

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.pipelines.execution_context")
    @patch(
        "app.pipelines.denied_claims_remediation.processors.unified_claim_processor.UnifiedClaimProcessor"
    )
    async def test_run_unified_claim_process_creates_stored_claim(
        self, mock_processor_class, mock_execution_context
    ):
        """Test that endpoint creates StoredClaim object correctly."""
        # Mock execution_context as an async context manager
        mock_execution_context.return_value.__aenter__ = AsyncMock(return_value=None)
        mock_execution_context.return_value.__aexit__ = AsyncMock(return_value=False)

        mock_processor = AsyncMock()
        mock_processor.run_async.return_value = {
            "claim_id": "claim-123",
            "status": "completed",
            "master_schema_success": True,
            "single_claim_success": True,
            "es_doc_id": "doc-456",
            "claim_doc_id": "claim-doc-789",
        }
        mock_processor_class.return_value = mock_processor

        from app.api.v1.endpoints.pipelines import run_unified_claim_process

        body = UnifiedClaimProcessRequest(
            claim_id="claim-123", org_id="org-456", trans_id="trans-789"
        )

        await run_unified_claim_process(body)

        # Verify processor.run_async was called
        mock_processor.run_async.assert_called_once()
        call_args = mock_processor.run_async.call_args

        # Verify StoredClaim was created correctly
        stored_claim = call_args[1]["claim"]
        assert stored_claim.claim_id == "claim-123"
        assert stored_claim.org_id == "org-456"
        assert stored_claim.trans_id == "trans-789"
        assert stored_claim.status == "processing"


class TestRunBuildCorpus:
    """Tests for the run_build_corpus API endpoint."""

    @pytest.fixture(autouse=True)
    def _v21_ff_on(self):
        """Ensure the v2.1 feature flag is enabled for all tests in this class."""
        with patch(
            "app.api.v1.endpoints.pipelines.feature_flag_service.is_enabled",
            new_callable=AsyncMock,
            return_value=True,
        ):
            yield

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.pipelines.launch_background_pipeline")
    async def test_run_build_corpus_success(self, mock_launch):
        """run_build_corpus should call background pipeline and return accepted."""
        from app.models.pipelines import PipelineResponse

        mock_launch.return_value = PipelineResponse(
            pipeline="build_corpus",
            answer=json.dumps({"status": "accepted"}),
        )

        from app.api.v1.endpoints.pipelines import run_build_corpus

        result = await run_build_corpus(body=BuildCorpusRequest())

        assert result.pipeline == "build_corpus"
        answer = json.loads(result.answer)
        assert answer["status"] == "accepted"
        mock_launch.assert_awaited_once()
        
        kwargs = mock_launch.await_args.kwargs
        assert kwargs["pipeline_name"] == "build_corpus"
        assert kwargs["lock_key"] == "corpus_build"
        assert "run_fn" in kwargs

    @pytest.mark.asyncio
    @patch(
        "app.api.v1.endpoints.pipelines.feature_flag_service.is_enabled",
        new_callable=AsyncMock,
        return_value=False,
    )
    async def test_run_build_corpus_skips_when_v21_ff_off(self, _mock_ff):
        """run_build_corpus should return skipped without touching lock or pipeline."""
        from app.api.v1.endpoints.pipelines import run_build_corpus

        result = await run_build_corpus(body=BuildCorpusRequest())

        assert result.pipeline == "build_corpus"
        answer = json.loads(result.answer)
        assert answer["status"] == "skipped"
        assert "v2.1" in answer["message"]

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.pipelines.launch_background_pipeline")
    @patch("app.api.v1.endpoints.pipelines.get_pipeline", new_callable=AsyncMock)
    async def test_run_build_corpus_inner_run_fn(self, mock_get_pipeline, mock_launch):
        """Test the run_fn passed to launch_background_pipeline works correctly."""
        from app.models.build_corpus import IndexingResult

        mock_pipeline = AsyncMock()
        mock_pipeline.run = AsyncMock(
            return_value=IndexingResult(
                indexed_count=42, failed_count=0, status="SUCCESS"
            )
        )
        mock_get_pipeline.return_value = mock_pipeline
        mock_launch.return_value = MagicMock()

        from app.api.v1.endpoints.pipelines import run_build_corpus

        await run_build_corpus(body=BuildCorpusRequest(fetch_limit=10))

        # Extract and run the run_fn
        run_fn = mock_launch.await_args.kwargs["run_fn"]
        await run_fn()

        mock_get_pipeline.assert_awaited_once_with("build_corpus")
        mock_pipeline.run.assert_awaited_once_with(fetch_limit=10)

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.pipelines.launch_background_pipeline")
    @patch("app.api.v1.endpoints.pipelines.get_pipeline", new_callable=AsyncMock)
    async def test_run_build_corpus_inner_run_fn_error(
        self, mock_get_pipeline, mock_launch
    ):
        """Test the run_fn raises RuntimeError on ERROR status."""
        from app.models.build_corpus import IndexingResult

        mock_pipeline = AsyncMock()
        mock_pipeline.run = AsyncMock(
            return_value=IndexingResult(
                indexed_count=0, failed_count=42, status="ERROR"
            )
        )
        mock_get_pipeline.return_value = mock_pipeline
        mock_launch.return_value = MagicMock()

        from app.api.v1.endpoints.pipelines import run_build_corpus

        await run_build_corpus(body=BuildCorpusRequest(fetch_limit=10))

        run_fn = mock_launch.await_args.kwargs["run_fn"]
        with pytest.raises(RuntimeError, match="encountered an error"):
            await run_fn()



class TestRunICD10Collection:
    """Tests for the run_icd10_collection API endpoint."""

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.pipelines.launch_background_pipeline")
    async def test_run_icd10_collection_success(self, mock_launch):
        """run_icd10_collection should call launch_background_pipeline."""
        from app.models.pipelines import PipelineResponse

        mock_launch.return_value = PipelineResponse(
            pipeline="icd10_collection",
            answer=json.dumps({"status": "accepted", "fiscal_year": "2026"}),
        )

        from app.api.v1.endpoints.pipelines import run_icd10_collection

        result = await run_icd10_collection(
            body=ICD10CollectionRequest(
                fiscal_year="2026",
                force_refresh=False,
            )
        )

        assert result.pipeline == "icd10_collection"
        answer = json.loads(result.answer)
        assert answer["status"] == "accepted"
        assert answer["fiscal_year"] == "2026"
        mock_launch.assert_awaited_once()

        kwargs = mock_launch.await_args.kwargs
        assert kwargs["pipeline_name"] == "icd10_collection"
        assert kwargs["lock_key"] == "icd10_collection_build:2026"
        assert "run_fn" in kwargs

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.pipelines.launch_background_pipeline")
    @patch("app.api.v1.endpoints.pipelines.get_pipeline", new_callable=AsyncMock)
    async def test_run_icd10_collection_inner_run_fn(
        self, mock_get_pipeline, mock_launch
    ):
        """Test the run_fn passed to background pipeline works correctly."""
        from app.models.icd10_collection import ICD10CollectionResult

        mock_pipeline = AsyncMock()
        mock_pipeline.run = AsyncMock(
            return_value=ICD10CollectionResult(
                fiscal_year="2026",
                success=True,
            )
        )
        mock_get_pipeline.return_value = mock_pipeline
        mock_launch.return_value = MagicMock()

        from app.api.v1.endpoints.pipelines import run_icd10_collection

        await run_icd10_collection(body=ICD10CollectionRequest(fiscal_year="2026"))

        run_fn = mock_launch.await_args.kwargs["run_fn"]
        await run_fn()

        mock_get_pipeline.assert_awaited_once_with("icd10_collection")
        mock_pipeline.run.assert_awaited_once_with(
            fiscal_year="2026",
            force_refresh=False,
        )

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.pipelines.launch_background_pipeline")
    @patch("app.api.v1.endpoints.pipelines.get_pipeline", new_callable=AsyncMock)
    async def test_run_icd10_collection_inner_run_fn_error(
        self, mock_get_pipeline, mock_launch
    ):
        """Test the run_fn raises RuntimeError on failure."""
        from app.models.icd10_collection import ICD10CollectionResult

        mock_pipeline = AsyncMock()
        mock_pipeline.run = AsyncMock(
            return_value=ICD10CollectionResult(
                fiscal_year="2026",
                success=False,
                error_message="indexing failed",
            )
        )
        mock_get_pipeline.return_value = mock_pipeline
        mock_launch.return_value = MagicMock()

        from app.api.v1.endpoints.pipelines import run_icd10_collection

        await run_icd10_collection(body=ICD10CollectionRequest(fiscal_year="2026"))

        run_fn = mock_launch.await_args.kwargs["run_fn"]
        with pytest.raises(RuntimeError, match="indexing failed"):
            await run_fn()

class TestRequireCorpusReady:
    """Tests for the require_corpus_ready FastAPI dependency."""

    @pytest.fixture(autouse=True)
    def _v21_ff_on(self):
        """Ensure the v2.1 feature flag is enabled for all tests in this class."""
        with patch(
            "app.api.v1.endpoints.pipelines.feature_flag_service.is_enabled",
            new_callable=AsyncMock,
            return_value=True,
        ):
            yield

    def _make_lock_manager(self, lock_acquired: bool):
        """Return a mock LockManager whose acquire returns a handle or None."""
        mock_handle = MagicMock()
        mock_handle.release = AsyncMock()
        mock_mgr = MagicMock()
        mock_mgr.acquire = AsyncMock(
            return_value=mock_handle if lock_acquired else None
        )
        return mock_mgr

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.pipelines.get_lock_manager")
    async def test_require_corpus_ready_raises_409_when_build_in_progress(
        self, mock_get_lock_manager
    ):
        """require_corpus_ready should raise 409 if the corpus build lock is held."""
        mock_get_lock_manager.return_value = self._make_lock_manager(
            lock_acquired=False
        )

        from app.api.v1.endpoints.pipelines import require_corpus_ready

        with pytest.raises(HTTPException) as exc_info:
            await require_corpus_ready()

        assert exc_info.value.status_code == 409
        assert "in progress" in exc_info.value.detail

    @pytest.mark.asyncio
    @patch(
        "app.api.v1.endpoints.pipelines.has_completed_corpus_build",
        new_callable=AsyncMock,
    )
    @patch("app.api.v1.endpoints.pipelines.get_data_client_instance")
    @patch("app.api.v1.endpoints.pipelines.get_lock_manager")
    async def test_require_corpus_ready_raises_409_when_not_ready(
        self, mock_get_lock_manager, mock_get_client, mock_has_complete
    ):
        """require_corpus_ready should raise 409 when no successful build exists."""
        mock_get_lock_manager.return_value = self._make_lock_manager(lock_acquired=True)
        mock_get_client.return_value = MagicMock()
        mock_has_complete.return_value = False

        from app.api.v1.endpoints.pipelines import require_corpus_ready

        with pytest.raises(HTTPException) as exc_info:
            await require_corpus_ready()

        assert exc_info.value.status_code == 409
        assert "build_corpus" in exc_info.value.detail

    @pytest.mark.asyncio
    @patch(
        "app.api.v1.endpoints.pipelines.has_completed_corpus_build",
        new_callable=AsyncMock,
    )
    @patch("app.api.v1.endpoints.pipelines.get_data_client_instance")
    @patch("app.api.v1.endpoints.pipelines.get_lock_manager")
    async def test_require_corpus_ready_passes_when_ready(
        self, mock_get_lock_manager, mock_get_client, mock_has_complete
    ):
        """require_corpus_ready should not raise when a COMPLETE build exists."""
        mock_get_lock_manager.return_value = self._make_lock_manager(lock_acquired=True)
        mock_get_client.return_value = MagicMock()
        mock_has_complete.return_value = True

        from app.api.v1.endpoints.pipelines import require_corpus_ready

        # Should not raise
        await require_corpus_ready()

    @pytest.mark.asyncio
    @patch(
        "app.api.v1.endpoints.pipelines.feature_flag_service.is_enabled",
        new_callable=AsyncMock,
        return_value=False,
    )
    async def test_require_corpus_ready_skips_when_v21_ff_off(self, _mock_ff):
        """require_corpus_ready should be a no-op when the v2.1 FF is off."""
        from app.api.v1.endpoints.pipelines import require_corpus_ready

        # Should not raise and should not touch lock or data service
        await require_corpus_ready()


class TestRequireCorpusReadyForDeniedClaims:
    """Tests for the denied-claims corpus gating helper."""

    @pytest.mark.asyncio
    @patch(
        "app.api.v1.endpoints.pipelines.require_cms_coverage_ready",
        new_callable=AsyncMock,
    )
    @patch(
        "app.api.v1.endpoints.pipelines.require_corpus_ready",
        new_callable=AsyncMock,
    )
    async def test_helper_runs_corpus_gate_when_queue_service_enabled(
        self,
        mock_require_corpus_ready,
        mock_require_cms_coverage_ready,
    ):
        """Denied claims should always preserve corpus gating."""
        from app.api.v1.endpoints.pipelines import (
            require_corpus_ready_for_denied_claims,
        )

        await require_corpus_ready_for_denied_claims()

        mock_require_corpus_ready.assert_awaited_once()
        mock_require_cms_coverage_ready.assert_awaited_once()


class TestRequireCMSCoverageReady:
    """Tests for the require_cms_coverage_ready helper."""

    def _make_lock_manager(self, lock_acquired: bool):
        """Return a mock LockManager whose acquire returns a handle or None."""
        mock_handle = MagicMock()
        mock_handle.release = AsyncMock()
        mock_mgr = MagicMock()
        mock_mgr.acquire = AsyncMock(
            return_value=mock_handle if lock_acquired else None
        )
        return mock_mgr

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.pipelines.get_lock_manager")
    async def test_require_cms_coverage_ready_raises_422_when_build_in_progress(
        self, mock_get_lock_manager
    ):
        """Raise 422 when CMS coverage collection lock is held."""
        mock_get_lock_manager.return_value = self._make_lock_manager(
            lock_acquired=False
        )

        from app.api.v1.endpoints.pipelines import require_cms_coverage_ready

        with pytest.raises(HTTPException) as exc_info:
            await require_cms_coverage_ready()

        assert exc_info.value.status_code == 422
        assert "in progress" in exc_info.value.detail
        mock_get_lock_manager.return_value.acquire.assert_awaited_once_with(
            "cms_coverage_collection_build",
            ttl_s=1,
        )

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.pipelines.get_lock_manager")
    async def test_require_cms_coverage_ready_raises_503_when_lock_fails(
        self, mock_get_lock_manager
    ):
        """Redis lock failures should be reported as service unavailable."""
        mock_mgr = MagicMock()
        mock_mgr.acquire = AsyncMock(side_effect=RedisLockError("redis down"))
        mock_get_lock_manager.return_value = mock_mgr

        from app.api.v1.endpoints.pipelines import require_cms_coverage_ready

        with pytest.raises(HTTPException) as exc_info:
            await require_cms_coverage_ready()

        assert exc_info.value.status_code == 503
        assert "lock is unavailable" in exc_info.value.detail
        mock_mgr.acquire.assert_awaited_once_with(
            "cms_coverage_collection_build",
            ttl_s=1,
        )

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.pipelines.DataServiceClient")
    @patch("app.api.v1.endpoints.pipelines.get_latest_completed_cms_build")
    @patch("app.api.v1.endpoints.pipelines.get_lock_manager")
    async def test_require_cms_coverage_ready_raises_422_when_metadata_missing(
        self,
        mock_get_lock_manager,
        mock_get_latest_completed_cms_build,
        mock_ds_cls,
    ):
        """Raise 422 when CMS coverage has no completed metadata build."""
        mock_get_lock_manager.return_value = self._make_lock_manager(lock_acquired=True)
        mock_get_latest_completed_cms_build.return_value = None
        mock_client = create_autospec(DataServiceClient, instance=True)
        mock_client.close = AsyncMock()
        mock_ds_cls.return_value = mock_client

        from app.api.v1.endpoints.pipelines import require_cms_coverage_ready

        with pytest.raises(HTTPException) as exc_info:
            await require_cms_coverage_ready()

        assert exc_info.value.status_code == 422
        assert "cms_coverage_collection" in exc_info.value.detail
        mock_client.search_docs.assert_not_awaited()
        mock_client.close.assert_awaited_once()

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.pipelines.DataServiceClient")
    @patch("app.api.v1.endpoints.pipelines.get_cms_rerun_reason")
    @patch("app.api.v1.endpoints.pipelines.get_latest_completed_cms_build")
    @patch("app.api.v1.endpoints.pipelines.get_lock_manager")
    async def test_require_cms_coverage_ready_raises_422_when_metadata_is_stale(
        self,
        mock_get_lock_manager,
        mock_get_latest_completed_cms_build,
        mock_get_cms_rerun_reason,
        mock_ds_cls,
    ):
        """Raise 422 when latest CMS coverage metadata requires rerun."""
        mock_get_lock_manager.return_value = self._make_lock_manager(lock_acquired=True)
        mock_get_latest_completed_cms_build.return_value = {
            "_id": "meta-1",
            "_source": {"schema_revision": "old"},
        }
        mock_get_cms_rerun_reason.return_value = "schema_revision"
        mock_client = create_autospec(DataServiceClient, instance=True)
        mock_client.close = AsyncMock()
        mock_ds_cls.return_value = mock_client

        from app.api.v1.endpoints.pipelines import require_cms_coverage_ready

        with pytest.raises(HTTPException) as exc_info:
            await require_cms_coverage_ready()

        assert exc_info.value.status_code == 422
        assert "stale" in exc_info.value.detail
        mock_client.search_docs.assert_not_awaited()
        mock_client.close.assert_awaited_once()

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.pipelines.DataServiceClient")
    @patch("app.api.v1.endpoints.pipelines.get_cms_rerun_reason")
    @patch("app.api.v1.endpoints.pipelines.get_latest_completed_cms_build")
    @patch("app.api.v1.endpoints.pipelines.get_lock_manager")
    async def test_require_cms_coverage_ready_raises_422_when_active_docs_missing(
        self,
        mock_get_lock_manager,
        mock_get_latest_completed_cms_build,
        mock_get_cms_rerun_reason,
        mock_ds_cls,
    ):
        """Raise 422 when metadata exists but no active CMS articles are present."""
        mock_get_lock_manager.return_value = self._make_lock_manager(lock_acquired=True)
        mock_get_latest_completed_cms_build.return_value = {
            "_id": "meta-1",
            "_source": {"schema_revision": CMS_COVERAGE_SCHEMA_REVISION},
        }
        mock_get_cms_rerun_reason.return_value = None
        mock_client = create_autospec(DataServiceClient, instance=True)
        mock_client.search_docs = AsyncMock(return_value={"hits": {"hits": []}})
        mock_client.close = AsyncMock()
        mock_ds_cls.return_value = mock_client

        from app.api.v1.endpoints.pipelines import require_cms_coverage_ready

        with pytest.raises(HTTPException) as exc_info:
            await require_cms_coverage_ready()

        assert exc_info.value.status_code == 422
        assert "cms_coverage_collection" in exc_info.value.detail
        mock_client.close.assert_awaited_once()

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.pipelines.DataServiceClient")
    @patch("app.api.v1.endpoints.pipelines.get_cms_rerun_reason")
    @patch("app.api.v1.endpoints.pipelines.get_latest_completed_cms_build")
    @patch("app.api.v1.endpoints.pipelines.get_lock_manager")
    async def test_require_cms_coverage_ready_passes_when_ready(
        self,
        mock_get_lock_manager,
        mock_get_latest_completed_cms_build,
        mock_get_cms_rerun_reason,
        mock_ds_cls,
    ):
        """Do not raise when active CMS coverage articles exist."""
        mock_get_lock_manager.return_value = self._make_lock_manager(lock_acquired=True)
        mock_get_latest_completed_cms_build.return_value = {
            "_id": "meta-1",
            "_source": {"schema_revision": CMS_COVERAGE_SCHEMA_REVISION},
        }
        mock_get_cms_rerun_reason.return_value = None
        mock_client = create_autospec(DataServiceClient, instance=True)
        mock_client.search_docs = AsyncMock(
            return_value={"hits": {"hits": [{"_id": "article-1"}]}}
        )
        mock_client.close = AsyncMock()
        mock_ds_cls.return_value = mock_client

        from app.api.v1.endpoints.pipelines import require_cms_coverage_ready

        await require_cms_coverage_ready()

        mock_get_lock_manager.return_value.acquire.assert_awaited_once_with(
            "cms_coverage_collection_build",
            ttl_s=1,
        )
        mock_client.search_docs.assert_awaited_once()
        mock_client.close.assert_awaited_once()


class TestRequireIcd10CorpusReady:
    """Tests for the require_icd10_corpus_ready helper."""

    def _make_lock_manager(self, lock_acquired: bool):
        """Return a mock LockManager whose acquire returns a handle or None."""
        mock_handle = MagicMock()
        mock_handle.release = AsyncMock()
        mock_mgr = MagicMock()
        mock_mgr.acquire = AsyncMock(
            return_value=mock_handle if lock_acquired else None
        )
        return mock_mgr

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.pipelines.get_lock_manager")
    async def test_require_icd10_corpus_ready_raises_422_when_build_in_progress(
        self, mock_get_lock_manager
    ):
        """Raise 422 when ICD-10 collection lock is held."""
        mock_get_lock_manager.return_value = self._make_lock_manager(
            lock_acquired=False
        )

        from app.api.v1.endpoints.pipelines import require_icd10_corpus_ready

        with pytest.raises(HTTPException) as exc_info:
            await require_icd10_corpus_ready(fiscal_year="2026")

        assert exc_info.value.status_code == 422
        assert "in progress" in exc_info.value.detail
        mock_get_lock_manager.return_value.acquire.assert_awaited_once_with(
            "icd10_collection_build:2026",
            ttl_s=1,
        )

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.pipelines.get_lock_manager")
    async def test_require_icd10_corpus_ready_raises_503_when_lock_fails(
        self, mock_get_lock_manager
    ):
        """Redis lock failures should not masquerade as build-in-progress."""
        mock_mgr = MagicMock()
        mock_mgr.acquire = AsyncMock(side_effect=RedisLockError("redis down"))
        mock_get_lock_manager.return_value = mock_mgr

        from app.api.v1.endpoints.pipelines import require_icd10_corpus_ready

        with pytest.raises(HTTPException) as exc_info:
            await require_icd10_corpus_ready(fiscal_year="2026")

        assert exc_info.value.status_code == 503
        assert "lock is unavailable" in exc_info.value.detail
        mock_mgr.acquire.assert_awaited_once_with(
            "icd10_collection_build:2026",
            ttl_s=1,
        )

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.pipelines.DataServiceClient")
    @patch("app.api.v1.endpoints.pipelines.get_lock_manager")
    async def test_require_icd10_corpus_ready_raises_422_when_not_ready(
        self, mock_get_lock_manager, mock_ds_cls
    ):
        """Raise 422 when no active ICD-10 corpus exists for the fiscal year."""
        mock_get_lock_manager.return_value = self._make_lock_manager(lock_acquired=True)
        mock_client = create_autospec(DataServiceClient, instance=True)
        mock_client.search_docs = AsyncMock(return_value={"hits": {"hits": []}})
        mock_client.close = AsyncMock()
        mock_ds_cls.return_value = mock_client

        from app.api.v1.endpoints.pipelines import require_icd10_corpus_ready

        with pytest.raises(HTTPException) as exc_info:
            await require_icd10_corpus_ready(fiscal_year="2026")

        assert exc_info.value.status_code == 422
        assert "icd10_collection" in exc_info.value.detail

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.pipelines.DataServiceClient")
    @patch("app.api.v1.endpoints.pipelines.get_latest_completed_build")
    @patch("app.api.v1.endpoints.pipelines.get_lock_manager")
    async def test_require_icd10_corpus_ready_raises_422_when_metadata_is_stale(
        self,
        mock_get_lock_manager,
        mock_get_latest_completed_build,
        mock_ds_cls,
    ):
        """Raise 422 when the latest completed metadata doc requires rerun."""
        mock_get_lock_manager.return_value = self._make_lock_manager(lock_acquired=True)
        mock_get_latest_completed_build.return_value = {
            "_id": "meta-1",
            "_source": {"rerun_required": True, "rerun_reason": "elapsed_time"},
        }
        mock_client = create_autospec(DataServiceClient, instance=True)
        mock_client.close = AsyncMock()
        mock_ds_cls.return_value = mock_client

        from app.api.v1.endpoints.pipelines import require_icd10_corpus_ready

        with pytest.raises(HTTPException) as exc_info:
            await require_icd10_corpus_ready(fiscal_year="2026")

        assert exc_info.value.status_code == 422
        assert "stale" in exc_info.value.detail
        mock_client.search_docs.assert_not_awaited()

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.pipelines.DataServiceClient")
    @patch("app.api.v1.endpoints.pipelines.get_latest_completed_build")
    @patch("app.api.v1.endpoints.pipelines.get_lock_manager")
    async def test_require_icd10_corpus_ready_passes_when_ready(
        self,
        mock_get_lock_manager,
        mock_get_latest_completed_build,
        mock_ds_cls,
    ):
        """Do not raise when the active fiscal-year ICD-10 corpus exists."""
        mock_get_lock_manager.return_value = self._make_lock_manager(lock_acquired=True)
        mock_get_latest_completed_build.return_value = {
            "_id": "meta-1",
            "_source": {"rerun_required": False, "schema_revision": "2"},
        }
        mock_client = create_autospec(DataServiceClient, instance=True)
        mock_client.search_docs = AsyncMock(
            return_value={"hits": {"hits": [{"_id": "doc-1"}]}}
        )
        mock_client.close = AsyncMock()
        mock_ds_cls.return_value = mock_client

        from app.api.v1.endpoints.pipelines import require_icd10_corpus_ready

        await require_icd10_corpus_ready(fiscal_year="2026")
        mock_get_lock_manager.return_value.acquire.assert_awaited_once_with(
            "icd10_collection_build:2026",
            ttl_s=1,
        )


class TestDeniedClaimsRemediationTaskFailedStatus:
    """Tests for the inner _run_pipeline coroutine in run_denied_claims_remediation."""

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.pipelines.get_denied_claims_runtime_coordinator")
    @patch("app.api.v1.endpoints.pipelines.execution_context")
    @patch(
        "app.api.v1.endpoints.pipelines.get_pipeline",
        new_callable=AsyncMock,
    )
    @patch("app.api.v1.endpoints.pipelines.asyncio.create_task")
    async def test_run_pipeline_raises_runtime_error_when_status_failed(
        self,
        mock_create_task,
        mock_pipeline_class,
        mock_execution_context,
        mock_runtime_coordinator,
    ):
        """_run_pipeline should raise RuntimeError when result status is failed."""
        mock_pipeline = AsyncMock()
        mock_pipeline.run = AsyncMock(
            return_value={"status": "failed", "message": "Pipeline error"}
        )
        mock_pipeline_class.return_value = mock_pipeline
        mock_runtime_coordinator.return_value.claim_running = AsyncMock(
            return_value=MagicMock(
                accepted=True,
                record=MagicMock(owner_token="workflow-owner", execution_id="exec123"),
            )
        )
        mock_runtime_coordinator.return_value.release = AsyncMock()

        mock_execution_context.return_value.__aenter__ = AsyncMock(return_value=None)
        mock_execution_context.return_value.__aexit__ = AsyncMock(return_value=False)

        captured_coro = None

        def capture_task(coro):
            nonlocal captured_coro
            if getattr(coro, "cr_code", None) is not None and (
                coro.cr_code.co_name == "_denied_claims_runtime_heartbeat"
            ):
                return asyncio.get_running_loop().create_task(coro)
            captured_coro = coro
            task = MagicMock()
            task.add_done_callback = MagicMock()
            return task

        mock_create_task.side_effect = capture_task

        from app.api.v1.endpoints.pipelines import run_denied_claims_remediation

        body = DeniedClaimsRemediationRequest(
            connection_id="conn123",
            org_id="org123",
            execution_id="exec123",
            executor_handoff_token="handoff-1",
        )
        await run_denied_claims_remediation(body)

        # Now actually run the captured background coroutine
        # to exercise the "failed" status branch (lines 148-155)
        assert captured_coro is not None
        with pytest.raises(RuntimeError, match="Pipeline error"):
            await captured_coro

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.pipelines.get_denied_claims_runtime_coordinator")
    @patch("app.api.v1.endpoints.pipelines.execution_context")
    @patch(
        "app.api.v1.endpoints.pipelines.get_pipeline",
        new_callable=AsyncMock,
    )
    @patch("app.api.v1.endpoints.pipelines.asyncio.create_task")
    async def test_run_pipeline_does_not_raise_when_status_success(
        self,
        mock_create_task,
        mock_pipeline_class,
        mock_execution_context,
        mock_runtime_coordinator,
    ):
        """_run_pipeline should complete without raising when status is success."""
        mock_pipeline = AsyncMock()
        mock_pipeline.run = AsyncMock(return_value={"status": "success"})
        mock_pipeline_class.return_value = mock_pipeline
        mock_runtime_coordinator.return_value.claim_running = AsyncMock(
            return_value=MagicMock(
                accepted=True,
                record=MagicMock(owner_token="workflow-owner", execution_id="exec123"),
            )
        )
        mock_runtime_coordinator.return_value.release = AsyncMock()

        mock_execution_context.return_value.__aenter__ = AsyncMock(return_value=None)
        mock_execution_context.return_value.__aexit__ = AsyncMock(return_value=False)

        captured_coro = None

        def capture_task(coro):
            nonlocal captured_coro
            if getattr(coro, "cr_code", None) is not None and (
                coro.cr_code.co_name == "_denied_claims_runtime_heartbeat"
            ):
                return asyncio.get_running_loop().create_task(coro)
            captured_coro = coro
            task = MagicMock()
            task.add_done_callback = MagicMock()
            return task

        mock_create_task.side_effect = capture_task

        from app.api.v1.endpoints.pipelines import run_denied_claims_remediation

        body = DeniedClaimsRemediationRequest(
            connection_id="conn123",
            org_id="org123",
            execution_id="exec123",
            executor_handoff_token="handoff-1",
        )
        await run_denied_claims_remediation(body)

        # Successful path should not raise
        assert captured_coro is not None
        await captured_coro  # should complete without raising


class TestDeniedClaimsRemediationConcurrency:
    """Tests denied-claims runtime admission instead of workflow-side queueing."""

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.pipelines.get_denied_claims_runtime_coordinator")
    async def test_direct_execution_without_handoff_token_is_rejected(
        self,
        mock_runtime_coordinator,
    ):
        """Denied claims must be started via executor handoff only."""
        mock_runtime_coordinator.return_value.release = AsyncMock()

        from app.api.v1.endpoints.pipelines import run_denied_claims_remediation

        body = DeniedClaimsRemediationRequest(
            connection_id="conn123",
            org_id="org123",
            execution_id="exec123",
        )

        with pytest.raises(HTTPException) as exc_info:
            await run_denied_claims_remediation(body)

        assert exc_info.value.status_code == 409

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.pipelines.get_denied_claims_runtime_coordinator")
    async def test_runtime_conflict_returns_409(
        self,
        mock_runtime_coordinator,
    ):
        """Workflow rejects a denied-claims call when executor handoff is invalid."""
        mock_runtime_coordinator.return_value.claim_running = AsyncMock(
            return_value=MagicMock(
                accepted=False,
                reason="invalid_state",
                record=None,
            )
        )
        mock_runtime_coordinator.return_value.release = AsyncMock()

        from app.api.v1.endpoints.pipelines import run_denied_claims_remediation

        body = DeniedClaimsRemediationRequest(
            connection_id="conn123",
            org_id="org123",
            execution_id="exec123",
            executor_handoff_token="handoff-1",
        )

        with pytest.raises(HTTPException) as exc_info:
            await run_denied_claims_remediation(body)

        assert exc_info.value.status_code == 409

class TestRunCMSCoverageCollection:
    """Tests for the run_cms_coverage_collection API endpoint."""

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.pipelines.launch_background_pipeline")
    async def test_run_cms_coverage_collection_success(self, mock_launch):
        """run_cms_coverage_collection should call launch_background_pipeline."""
        from app.models.pipelines import PipelineResponse

        mock_launch.return_value = PipelineResponse(
            pipeline="cms_coverage_collection",
            answer=json.dumps({"status": "accepted"}),
        )

        from app.api.v1.endpoints.pipelines import run_cms_coverage_collection
        from app.models.pipelines import CMSCoverageCollectionRequest

        result = await run_cms_coverage_collection(
            body=CMSCoverageCollectionRequest(
                force_refresh=False,
                state_ids=["TX", "CA"],
            )
        )

        assert result.pipeline == "cms_coverage_collection"
        answer = json.loads(result.answer)
        assert answer["status"] == "accepted"
        mock_launch.assert_awaited_once()

        kwargs = mock_launch.await_args.kwargs
        assert kwargs["pipeline_name"] == "cms_coverage_collection"
        assert "run_fn" in kwargs

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.pipelines.launch_background_pipeline")
    @patch("app.api.v1.endpoints.pipelines.get_pipeline", new_callable=AsyncMock)
    async def test_run_cms_coverage_collection_inner_run_fn(
        self, mock_get_pipeline, mock_launch
    ):
        """Test the run_fn passed to background pipeline works correctly."""
        from app.models.cms_coverage_collection import CMSCoverageCollectionResult
        from app.models.pipelines import CMSCoverageCollectionRequest

        mock_pipeline = AsyncMock()
        mock_pipeline.run = AsyncMock(
            return_value=CMSCoverageCollectionResult(
                success=True,
                skipped=0,
            )
        )
        mock_get_pipeline.return_value = mock_pipeline
        mock_launch.return_value = MagicMock()

        from app.api.v1.endpoints.pipelines import run_cms_coverage_collection

        await run_cms_coverage_collection(
            body=CMSCoverageCollectionRequest(force_refresh=False, state_ids=["TX"])
        )

        run_fn = mock_launch.await_args.kwargs["run_fn"]
        await run_fn()

        mock_get_pipeline.assert_awaited_once_with("cms_coverage_collection")
        mock_pipeline.run.assert_awaited_once_with(
            force_refresh=False,
            state_ids=["TX"],
        )

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.pipelines.launch_background_pipeline")
    @patch("app.api.v1.endpoints.pipelines.get_pipeline", new_callable=AsyncMock)
    async def test_run_cms_coverage_collection_inner_run_fn_error(
        self, mock_get_pipeline, mock_launch
    ):
        """Test the run_fn raises RuntimeError on failure."""
        from app.models.cms_coverage_collection import CMSCoverageCollectionResult
        from app.models.pipelines import CMSCoverageCollectionRequest

        mock_pipeline = AsyncMock()
        mock_pipeline.run = AsyncMock(
            return_value=CMSCoverageCollectionResult(
                success=False,
                error_message="failed to download CMS data",
                skipped=0,
            )
        )
        mock_get_pipeline.return_value = mock_pipeline
        mock_launch.return_value = MagicMock()

        from app.api.v1.endpoints.pipelines import run_cms_coverage_collection

        await run_cms_coverage_collection(
            body=CMSCoverageCollectionRequest(force_refresh=False, state_ids=["TX"])
        )

        run_fn = mock_launch.await_args.kwargs["run_fn"]
        with pytest.raises(RuntimeError, match="failed to download CMS data"):
            await run_fn()

class TestRunDeniedClaimsRemediationTaskError:
    """Test denied claims remediation error handling."""
    
    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.pipelines.get_pipeline", new_callable=AsyncMock)
    @patch("app.api.v1.endpoints.pipelines.get_denied_claims_runtime_coordinator")
    @patch("app.api.v1.endpoints.pipelines.asyncio.create_task")
    async def test_run_denied_claims_remediation_task_creation_error(
        self,
        mock_create_task,
        mock_runtime_coordinator,
        mock_pipeline_class,
    ):
        """Task creation failure should release running claim and return 500."""
        from unittest.mock import MagicMock

        from app.models.denied_claims import DeniedClaimsRemediationRequest
        
        mock_runtime_coordinator.return_value.claim_running = AsyncMock(
            return_value=MagicMock(
                accepted=True,
                record=MagicMock(owner_token="workflow-owner", execution_id="exec123"),
            )
        )
        mock_runtime_coordinator.return_value.release = AsyncMock()
        mock_create_task.side_effect = Exception("Could not create task")
        
        from app.api.v1.endpoints.pipelines import run_denied_claims_remediation
        body = DeniedClaimsRemediationRequest(
            connection_id="conn123",
            org_id="org123",
            execution_id="exec123",
            executor_handoff_token="handoff-1",
        )
        with pytest.raises(HTTPException):
            await run_denied_claims_remediation(body)
            
        mock_runtime_coordinator.return_value.release.assert_awaited_once_with(
            "org123", owner_token="workflow-owner"
        )

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.pipelines.launch_background_pipeline")
    @patch("app.api.v1.endpoints.pipelines.get_pipeline", new_callable=AsyncMock)
    async def test_run_icd10_collection_inner_run_fn_error(
        self, mock_get_pipeline, mock_launch
    ):
        """Test the run_fn raises RuntimeError on failure."""
        from app.models.icd10_collection import ICD10CollectionResult
        from app.models.pipelines import ICD10CollectionRequest
        
        mock_pipeline = AsyncMock()
        mock_pipeline.run = AsyncMock(
            return_value=ICD10CollectionResult(
                success=False, error_message="Pipeline failed", fiscal_year="2026"
            )
        )
        mock_get_pipeline.return_value = mock_pipeline
        
        from app.api.v1.endpoints.pipelines import run_icd10_collection
        body = ICD10CollectionRequest(fiscal_year="2026")
        await run_icd10_collection(body)
        
        run_fn = mock_launch.await_args.kwargs["run_fn"]
        
        with pytest.raises(RuntimeError, match="Pipeline failed"):
            await run_fn()


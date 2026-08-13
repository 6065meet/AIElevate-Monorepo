"""Tests for pipelines API endpoint."""

import json
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi import HTTPException

from app.models.denied_claims import DeniedClaimsRemediationRequest
from app.models.pipelines import (
    PipelineRequest,
    PipelineResponse,
    UnifiedClaimProcessRequest,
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
    async def test_run_denied_claims_remediation_success(self, mock_pipeline_class):
        """Test running denied claims remediation pipeline successfully."""
        mock_pipeline = AsyncMock()
        mock_pipeline.run = AsyncMock()
        mock_pipeline_class.return_value = mock_pipeline

        from app.api.v1.endpoints.pipelines import run_denied_claims_remediation

        body = DeniedClaimsRemediationRequest(
            connection_id="conn123",
            org_id="org123",
            run_by_timestamp="2023-01-01T00:00:00",
            is_notes="false",
            execution_id="exec123",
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
    async def test_run_denied_claims_remediation_generates_execution_id(
        self, mock_pipeline_class, mock_initialize_execution
    ):
        """Test denied claims remediation returns generated execution_id when absent."""
        mock_pipeline = AsyncMock()
        mock_pipeline.run = AsyncMock()
        mock_pipeline_class.return_value = mock_pipeline

        async def _initialize_execution(context):
            context.execution_id = "generated-exec-123"
            return context.execution_id

        mock_initialize_execution.side_effect = _initialize_execution

        from app.api.v1.endpoints.pipelines import run_denied_claims_remediation

        body = DeniedClaimsRemediationRequest(
            connection_id="conn123",
            org_id="org123",
            run_by_timestamp="2023-01-01T00:00:00",
            is_notes="false",
            execution_id=None,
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
    @patch("app.api.v1.endpoints.pipelines.logger")
    async def test_run_denied_claims_remediation_failure(
        self, mock_logger, mock_pipeline_class
    ):
        """Test denied claims remediation pipeline failure."""
        mock_pipeline_class.side_effect = Exception("Pipeline initialization failed")

        from app.api.v1.endpoints.pipelines import run_denied_claims_remediation

        body = DeniedClaimsRemediationRequest(
            connection_id="conn123", org_id="org123", execution_id="exec123"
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

    @pytest.mark.asyncio
    @patch(
        "app.api.v1.endpoints.pipelines.get_pipeline",
        new_callable=AsyncMock,
    )
    @patch("app.api.v1.endpoints.pipelines.asyncio.create_task")
    async def test_run_build_corpus_success(self, mock_create_task, mock_get_pipeline):
        """run_build_corpus should fire pipeline in background and return accepted."""
        mock_pipeline = AsyncMock()
        mock_pipeline.run = AsyncMock()
        mock_get_pipeline.return_value = mock_pipeline

        mock_task = MagicMock()
        mock_task.add_done_callback = MagicMock()

        def _create_task(coro):
            coro.close()
            return mock_task

        mock_create_task.side_effect = _create_task

        from app.api.v1.endpoints.pipelines import run_build_corpus

        result = await run_build_corpus()

        assert result.pipeline == "build_corpus"
        answer = json.loads(result.answer)
        assert answer["status"] == "accepted"
        mock_create_task.assert_called_once()
        mock_task.add_done_callback.assert_called_once()

    @pytest.mark.asyncio
    @patch(
        "app.api.v1.endpoints.pipelines.get_pipeline",
        new_callable=AsyncMock,
    )
    @patch("app.api.v1.endpoints.pipelines.asyncio.create_task")
    async def test_run_build_corpus_default_params(
        self, mock_create_task, mock_get_pipeline
    ):
        """run_build_corpus should return accepted status."""
        mock_pipeline = AsyncMock()
        mock_pipeline.run = AsyncMock()
        mock_get_pipeline.return_value = mock_pipeline

        mock_task = MagicMock()
        mock_task.add_done_callback = MagicMock()

        def _create_task(coro):
            coro.close()
            return mock_task

        mock_create_task.side_effect = _create_task

        from app.api.v1.endpoints.pipelines import run_build_corpus

        result = await run_build_corpus()

        answer = json.loads(result.answer)
        assert answer["status"] == "accepted"

    @pytest.mark.asyncio
    @patch(
        "app.api.v1.endpoints.pipelines.get_pipeline",
        new_callable=AsyncMock,
    )
    async def test_run_build_corpus_pipeline_init_error_raises_500(
        self, mock_get_pipeline
    ):
        """If get_pipeline raises, run_build_corpus should return 500."""
        mock_get_pipeline.side_effect = Exception("Registry not ready")

        from app.api.v1.endpoints.pipelines import run_build_corpus

        with pytest.raises(HTTPException) as exc_info:
            await run_build_corpus()

        assert exc_info.value.status_code == 500
        assert "Failed to start pipeline" in str(exc_info.value.detail)

    @pytest.mark.asyncio
    @patch(
        "app.api.v1.endpoints.pipelines.get_pipeline",
        new_callable=AsyncMock,
    )
    @patch("app.api.v1.endpoints.pipelines.asyncio.create_task")
    @patch("app.api.v1.endpoints.pipelines.logger")
    async def test_run_build_corpus_task_failure_is_logged(
        self, mock_logger, mock_create_task, mock_get_pipeline
    ):
        """A failed background task should log the error via the done callback."""
        mock_pipeline = AsyncMock()
        mock_get_pipeline.return_value = mock_pipeline

        mock_task = MagicMock()
        exception = Exception("Corpus build failed")
        mock_task.exception.return_value = exception

        def _create_task(coro):
            coro.close()
            return mock_task

        mock_create_task.side_effect = _create_task

        import app.api.v1.endpoints.pipelines as pipelines_module
        from app.api.v1.endpoints.pipelines import run_build_corpus

        with patch.object(pipelines_module.logger, "error") as mock_error:
            await run_build_corpus()

            callback = mock_task.add_done_callback.call_args[0][0]
            callback(mock_task)

            mock_error.assert_called()

    @pytest.mark.asyncio
    @patch(
        "app.api.v1.endpoints.pipelines.get_pipeline",
        new_callable=AsyncMock,
    )
    @patch("app.api.v1.endpoints.pipelines.asyncio.create_task")
    async def test_run_build_corpus_inner_pipeline_runs_to_completion(
        self, mock_create_task, mock_get_pipeline
    ):
        """The captured _run_pipeline coroutine should call pipeline.run."""
        from app.models.build_corpus import IndexingResult

        mock_pipeline = AsyncMock()
        mock_pipeline.run = AsyncMock(
            return_value=IndexingResult(
                indexed_count=42, failed_count=0, status="SUCCESS"
            )
        )
        mock_get_pipeline.return_value = mock_pipeline

        captured_coro = None

        def capture_task(coro):
            nonlocal captured_coro
            captured_coro = coro
            task = MagicMock()
            task.add_done_callback = MagicMock()
            return task

        mock_create_task.side_effect = capture_task

        from app.api.v1.endpoints.pipelines import run_build_corpus

        await run_build_corpus()

        # Run the captured background coroutine to cover lines 329-333
        assert captured_coro is not None
        await captured_coro

        mock_pipeline.run.assert_awaited_once_with(fetch_limit=None)


class TestDeniedClaimsRemediationTaskFailedStatus:
    """Tests for the inner _run_pipeline coroutine in run_denied_claims_remediation."""

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.pipelines.execution_context")
    @patch(
        "app.api.v1.endpoints.pipelines.get_pipeline",
        new_callable=AsyncMock,
    )
    @patch("app.api.v1.endpoints.pipelines.asyncio.create_task")
    async def test_run_pipeline_raises_runtime_error_when_status_failed(
        self, mock_create_task, mock_pipeline_class, mock_execution_context
    ):
        """_run_pipeline should raise RuntimeError when result status is failed."""
        mock_pipeline = AsyncMock()
        mock_pipeline.run = AsyncMock(
            return_value={"status": "failed", "message": "Pipeline error"}
        )
        mock_pipeline_class.return_value = mock_pipeline

        mock_execution_context.return_value.__aenter__ = AsyncMock(return_value=None)
        mock_execution_context.return_value.__aexit__ = AsyncMock(return_value=False)

        captured_coro = None

        def capture_task(coro):
            nonlocal captured_coro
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
        )
        await run_denied_claims_remediation(body)

        # Now actually run the captured background coroutine
        # to exercise the "failed" status branch (lines 148-155)
        assert captured_coro is not None
        with pytest.raises(RuntimeError, match="Pipeline error"):
            await captured_coro

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.pipelines.execution_context")
    @patch(
        "app.api.v1.endpoints.pipelines.get_pipeline",
        new_callable=AsyncMock,
    )
    @patch("app.api.v1.endpoints.pipelines.asyncio.create_task")
    async def test_run_pipeline_does_not_raise_when_status_success(
        self, mock_create_task, mock_pipeline_class, mock_execution_context
    ):
        """_run_pipeline should complete without raising when status is success."""
        mock_pipeline = AsyncMock()
        mock_pipeline.run = AsyncMock(return_value={"status": "success"})
        mock_pipeline_class.return_value = mock_pipeline

        mock_execution_context.return_value.__aenter__ = AsyncMock(return_value=None)
        mock_execution_context.return_value.__aexit__ = AsyncMock(return_value=False)

        captured_coro = None

        def capture_task(coro):
            nonlocal captured_coro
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
        )
        await run_denied_claims_remediation(body)

        # Successful path should not raise
        assert captured_coro is not None
        await captured_coro  # should complete without raising


class TestDeniedClaimsRemediationConcurrency:
    """Tests that PIPELINE_SEMAPHORE queues excess concurrent pipeline invocations."""

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.pipelines.execution_context")
    @patch(
        "app.api.v1.endpoints.pipelines.get_pipeline",
        new_callable=AsyncMock,
    )
    @patch("app.api.v1.endpoints.pipelines.asyncio.create_task")
    async def test_background_task_blocked_when_semaphore_locked(
        self, mock_create_task, mock_get_pipeline, mock_execution_context
    ):
        """pipeline.run is not called when PIPELINE_SEMAPHORE has no free slots."""
        import asyncio

        mock_pipeline = AsyncMock()
        mock_pipeline.run = AsyncMock(return_value={})
        mock_get_pipeline.return_value = mock_pipeline

        mock_execution_context.return_value.__aenter__ = AsyncMock(return_value=None)
        mock_execution_context.return_value.__aexit__ = AsyncMock(return_value=False)

        captured_coro = None

        def capture_task(coro):
            nonlocal captured_coro
            captured_coro = coro
            task = MagicMock()
            task.add_done_callback = MagicMock()
            return task

        mock_create_task.side_effect = capture_task

        from app.api.v1.endpoints.pipelines import run_denied_claims_remediation

        body = DeniedClaimsRemediationRequest(
            connection_id="conn123", org_id="org123", execution_id="exec123"
        )

        # Fully locked semaphore simulates all slots occupied by concurrent runs.
        locked_semaphore = asyncio.Semaphore(0)
        with patch(
            "app.api.v1.endpoints.pipelines.PIPELINE_SEMAPHORE", locked_semaphore
        ):
            result = await run_denied_claims_remediation(body)

            # HTTP 202 is still returned immediately despite the locked semaphore.
            assert result.pipeline == "denied_claims_remediation"
            answer = json.loads(result.answer)
            assert answer["status"] == "accepted"

            # Schedule the background coroutine and yield — it must block at
            # semaphore acquisition and must NOT reach pipeline.run.
            assert captured_coro is not None
            task = asyncio.ensure_future(captured_coro)
            await asyncio.sleep(0)  # let the task attempt semaphore acquisition

            mock_pipeline.run.assert_not_awaited()
            task.cancel()
            with pytest.raises(asyncio.CancelledError):
                await task

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.pipelines.execution_context")
    @patch(
        "app.api.v1.endpoints.pipelines.get_pipeline",
        new_callable=AsyncMock,
    )
    @patch("app.api.v1.endpoints.pipelines.asyncio.create_task")
    async def test_third_invocation_queues_and_runs_after_slot_freed(
        self, mock_create_task, mock_get_pipeline, mock_execution_context
    ):
        """Third concurrent call queues behind Semaphore(2) and runs once a slot frees.

        Verifies that only 2 pipelines run simultaneously and the third runs after.
        """
        import asyncio

        pipeline_blocker = asyncio.Event()
        run_count = 0

        async def controlled_run(**kwargs):
            nonlocal run_count
            run_count += 1
            await pipeline_blocker.wait()
            return {}

        mock_pipeline = AsyncMock()
        mock_pipeline.run.side_effect = controlled_run
        mock_get_pipeline.return_value = mock_pipeline

        mock_execution_context.return_value.__aenter__ = AsyncMock(return_value=None)
        mock_execution_context.return_value.__aexit__ = AsyncMock(return_value=False)

        captured_coros: list = []

        def capture_task(coro):
            captured_coros.append(coro)
            task = MagicMock()
            task.add_done_callback = MagicMock()
            return task

        mock_create_task.side_effect = capture_task

        from app.api.v1.endpoints.pipelines import run_denied_claims_remediation

        body = DeniedClaimsRemediationRequest(
            connection_id="conn123", org_id="org123", execution_id="exec123"
        )

        test_semaphore = asyncio.Semaphore(2)
        with patch("app.api.v1.endpoints.pipelines.PIPELINE_SEMAPHORE", test_semaphore):
            await run_denied_claims_remediation(body)  # invocation 1
            await run_denied_claims_remediation(body)  # invocation 2
            await run_denied_claims_remediation(body)  # invocation 3

            assert len(captured_coros) == 3

            # Run all 3 background tasks concurrently.
            tasks = [asyncio.ensure_future(c) for c in captured_coros]

            # Yield to the event loop so invocations 1 and 2 can acquire their
            # semaphore slots and reach the blocker. Invocation 3 should remain
            # parked waiting for a slot.
            for _ in range(10):
                await asyncio.sleep(0)

            assert run_count == 2  # only 2 running simultaneously; 1 queued

            # Release the blocker — invocations 1 and 2 finish, freeing slots.
            # Invocation 3 then acquires a slot and runs.
            pipeline_blocker.set()
            await asyncio.gather(*tasks, return_exceptions=True)

        assert run_count == 3  # all 3 eventually ran

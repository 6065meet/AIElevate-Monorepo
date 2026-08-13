"""Tests for pipelines API endpoint."""

import json
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi import HTTPException

from app.models.denied_claims import DeniedClaimsRemediationRequest
from app.models.pipelines import (
    MasterSchemaRequest,
    PipelineRequest,
    PipelineResponse,
    ProcessSingleClaimRequest,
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

    def test_master_schema_request_model(self):
        """Test creating a MasterSchemaRequest."""
        req = MasterSchemaRequest(
            claim_id="123", trans_id="456", connection_id="conn-123", org_id="org-123"
        )
        assert req.claim_id == "123"
        assert req.trans_id == "456"
        assert req.connection_id == "conn-123"
        assert req.org_id == "org-123"

    def test_process_single_claim_request_model(self):
        """Test creating a ProcessSingleClaimRequest."""
        req = ProcessSingleClaimRequest(claim_id="claim-123", organization_id="org-456")
        assert req.claim_id == "claim-123"
        assert req.organization_id == "org-456"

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

        def _create_task(task_coroutine):
            task_coroutine.close()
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
    @patch("app.api.v1.endpoints.pipelines.MasterSchemaPipeline")
    async def test_run_master_schema_success(self, mock_pipeline_class):
        """Test running master schema pipeline successfully."""
        mock_pipeline = AsyncMock()
        mock_pipeline.run.return_value = {
            "output_formatter": {
                "claim_id": "claim123",
                "elastic_write_result": {
                    "doc_id": "123",
                    "index": "test_index",
                    "result": "created",
                    "version": 1,
                },
            }
        }
        mock_pipeline_class.return_value = mock_pipeline

        from app.api.v1.endpoints.pipelines import run_master_schema

        body = MasterSchemaRequest(
            claim_id="claim123",
            trans_id="trans123",
            connection_id="conn123",
            org_id="org123",
        )

        result = await run_master_schema(body)

        assert result.pipeline == "master_schema"
        answer_data = json.loads(result.answer)
        assert answer_data["status"] == "success"
        assert answer_data["claim_id"] == "claim123"
        assert answer_data["document_id"] == "123"
        assert answer_data["index"] == "test_index"
        assert answer_data["result"] == "created"

        mock_pipeline.run.assert_called_once_with(
            claim_id="claim123",
            trans_id="trans123",
            connection_id="conn123",
            org_id="org123",
        )

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.pipelines.MasterSchemaPipeline")
    async def test_run_master_schema_failure(self, mock_pipeline_class):
        """Test master schema pipeline failure."""
        mock_pipeline = AsyncMock()
        mock_pipeline.run.side_effect = Exception("Database connection failed")
        mock_pipeline_class.return_value = mock_pipeline

        from app.api.v1.endpoints.pipelines import run_master_schema

        body = MasterSchemaRequest(
            claim_id="claim123",
            trans_id="trans123",
            connection_id="conn123",
            org_id="org123",
        )

        with pytest.raises(HTTPException) as exc_info:
            await run_master_schema(body)

        assert exc_info.value.status_code == 500
        assert "Master schema pipeline failed" in str(exc_info.value.detail)

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.pipelines.DeniedClaimsRemediationPipeline")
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
        )

        result = await run_denied_claims_remediation(body)

        assert result.pipeline == "denied_claims_remediation"
        answer_data = json.loads(result.answer)
        assert answer_data["status"] == "accepted"
        assert answer_data["message"] == "Denied claims remediation pipeline started"
        assert answer_data["org_id"] == "org123"

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.pipelines.DeniedClaimsRemediationPipeline")
    @patch("app.api.v1.endpoints.pipelines.logger")
    async def test_run_denied_claims_remediation_failure(
        self, mock_logger, mock_pipeline_class
    ):
        """Test denied claims remediation pipeline failure."""
        mock_pipeline_class.side_effect = Exception("Pipeline initialization failed")

        from app.api.v1.endpoints.pipelines import run_denied_claims_remediation

        body = DeniedClaimsRemediationRequest(connection_id="conn123", org_id="org123")

        with pytest.raises(HTTPException) as exc_info:
            await run_denied_claims_remediation(body)

        assert exc_info.value.status_code == 500
        assert "Failed to start pipeline" in str(exc_info.value.detail)
        mock_logger.error.assert_called()

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.pipelines.execution_context")
    @patch("app.api.v1.endpoints.pipelines.ProcessSingleClaimPipeline")
    async def test_run_process_single_claim_success(
        self, mock_pipeline_class, mock_execution_context
    ):
        """Test running process single claim pipeline successfully."""
        # Mock execution_context as an async context manager that does nothing
        mock_execution_context.return_value.__aenter__ = AsyncMock(return_value=None)
        mock_execution_context.return_value.__aexit__ = AsyncMock(return_value=False)

        mock_pipeline = AsyncMock()
        mock_pipeline.run_async.return_value = {
            "save_processed_claim": {
                "save_result": {
                    "doc_id": "claim_doc_123",
                    "index": "claims_index",
                    "result": "updated",
                    "_id": "alt_id_123",
                }
            }
        }
        mock_pipeline_class.return_value = mock_pipeline

        from app.api.v1.endpoints.pipelines import run_process_single_claim

        body = ProcessSingleClaimRequest(claim_id="claim123", organization_id="org456")

        result = await run_process_single_claim(body)

        assert result.pipeline == "process_single_claim"
        answer_data = json.loads(result.answer)
        assert answer_data["status"] == "success"
        assert answer_data["claim_id"] == "claim123"
        assert answer_data["document_id"] == "claim_doc_123"
        assert answer_data["index"] == "claims_index"
        assert answer_data["result"] == "updated"

        mock_pipeline.run_async.assert_called_once_with(
            claim_id="claim123", organization_id="org456"
        )

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.pipelines.execution_context")
    @patch("app.api.v1.endpoints.pipelines.ProcessSingleClaimPipeline")
    async def test_run_process_single_claim_with_alt_id(
        self, mock_pipeline_class, mock_execution_context
    ):
        """Test process single claim pipeline with alternative _id field."""
        # Mock execution_context as an async context manager that does nothing
        mock_execution_context.return_value.__aenter__ = AsyncMock(return_value=None)
        mock_execution_context.return_value.__aexit__ = AsyncMock(return_value=False)

        mock_pipeline = AsyncMock()
        mock_pipeline.run_async.return_value = {
            "save_processed_claim": {
                "save_result": {
                    "_id": "alt_id_123",  # No doc_id, only _id
                    "index": "claims_index",
                    "result": "created",
                }
            }
        }
        mock_pipeline_class.return_value = mock_pipeline

        from app.api.v1.endpoints.pipelines import run_process_single_claim

        body = ProcessSingleClaimRequest(claim_id="claim123", organization_id="org456")

        result = await run_process_single_claim(body)

        answer_data = json.loads(result.answer)
        assert answer_data["document_id"] == "alt_id_123"

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.pipelines.execution_context")
    @patch("app.api.v1.endpoints.pipelines.ProcessSingleClaimPipeline")
    @patch("app.api.v1.endpoints.pipelines.logger")
    async def test_run_process_single_claim_failure(
        self, mock_logger, mock_pipeline_class, mock_execution_context
    ):
        """Test process single claim pipeline failure."""
        # Mock execution_context as an async context manager that does nothing
        mock_execution_context.return_value.__aenter__ = AsyncMock(return_value=None)
        mock_execution_context.return_value.__aexit__ = AsyncMock(return_value=False)

        mock_pipeline = AsyncMock()
        mock_pipeline.run_async.side_effect = Exception("Claim processing failed")
        mock_pipeline_class.return_value = mock_pipeline

        from app.api.v1.endpoints.pipelines import run_process_single_claim

        body = ProcessSingleClaimRequest(claim_id="claim123", organization_id="org456")

        with pytest.raises(HTTPException) as exc_info:
            await run_process_single_claim(body)

        assert exc_info.value.status_code == 500
        assert "Claim processing failed" in str(exc_info.value.detail)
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

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.pipelines.MasterSchemaPipeline")
    async def test_run_master_schema_empty_es_result(self, mock_pipeline_class):
        """Test master schema pipeline with empty Elasticsearch result."""
        mock_pipeline = AsyncMock()
        mock_pipeline.run.return_value = {
            "elasticsearch_pusher": {"save_result": {}}  # Empty result
        }
        mock_pipeline_class.return_value = mock_pipeline

        from app.api.v1.endpoints.pipelines import run_master_schema

        body = MasterSchemaRequest(
            claim_id="claim123",
            trans_id="trans123",
            connection_id="conn123",
            org_id="org123",
        )

        result = await run_master_schema(body)

        answer_data = json.loads(result.answer)
        assert answer_data["document_id"] is None
        assert answer_data["index"] is None

"""Tests for pipelines API endpoint."""

import json
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi import HTTPException

from app.api.v1.endpoints.pipelines import run_writeoff_workflow
from app.models.pipelines import PipelineRequest, PipelineResponse


class TestPipelineEndpoint:
    """Test the pipelines API endpoint."""

    def test_pipeline_request_model(self):
        """Test creating a PipelineRequest."""
        req = PipelineRequest(query="test query")
        assert req.query == "test query"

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

    @pytest.mark.asyncio
    @patch("app.api.v1.endpoints.pipelines.get_pipeline")
    async def test_run_rag_pipeline_unknown(self, mock_get_pipeline):
        """Test running unknown RAG pipeline raises error."""
        mock_get_pipeline.side_effect = KeyError("Unknown workflow")

        from app.api.v1.endpoints.pipelines import run_rag_pipeline

        with pytest.raises(HTTPException) as exc_info:
            await run_rag_pipeline("unknown", PipelineRequest(query="test"))

        assert exc_info.value.status_code == 404

    @patch("app.api.v1.endpoints.pipelines.get_writeoff_ratio_pipeline")
    def test_run_writeoff_workflow_success(self, mock_get_pipeline):
        """Test running writeoff workflow successfully."""
        mock_pipeline = MagicMock()
        mock_pipeline.run.return_value = {
            "writeoff_compute": {"writeoff_ratios": {"claim_1": 25.5}},
        }
        mock_get_pipeline.return_value = mock_pipeline

        # run_writeoff_workflow is now synchronous
        result = run_writeoff_workflow()

        assert result.pipeline == "writeoff_ratio"
        assert json.loads(result.answer) == {"claim_1": 25.5}

    @patch("app.api.v1.endpoints.pipelines.get_writeoff_ratio_pipeline")
    def test_run_writeoff_workflow_empty_results(self, mock_get_pipeline):
        """Test running writeoff workflow with no results."""
        mock_pipeline = MagicMock()
        mock_pipeline.run.return_value = {
            "writeoff_compute": {"writeoff_ratios": {}},
        }
        mock_get_pipeline.return_value = mock_pipeline

        result = run_writeoff_workflow()

        assert result.pipeline == "writeoff_ratio"
        assert json.loads(result.answer) == {}

    @patch("app.api.v1.endpoints.pipelines.get_writeoff_ratio_pipeline")
    def test_run_writeoff_workflow_multiple_claims(self, mock_get_pipeline):
        """Test running writeoff workflow with multiple claims."""
        mock_pipeline = MagicMock()
        mock_pipeline.run.return_value = {
            "writeoff_compute": {
                "writeoff_ratios": {
                    "claim_1": 10.0,
                    "claim_2": 20.5,
                    "claim_3": 35.75,
                }
            },
        }
        mock_get_pipeline.return_value = mock_pipeline

        result = run_writeoff_workflow()

        assert result.pipeline == "writeoff_ratio"
        assert json.loads(result.answer) == {
            "claim_1": 10.0,
            "claim_2": 20.5,
            "claim_3": 35.75,
        }

    @patch("app.api.v1.endpoints.pipelines.get_writeoff_ratio_pipeline")
    def test_run_writeoff_workflow_unexpected_shape(self, mock_get_pipeline):
        """Test running writeoff workflow with unexpected result shape."""
        mock_pipeline = MagicMock()
        mock_pipeline.run.return_value = {"unexpected": "shape"}
        mock_get_pipeline.return_value = mock_pipeline

        result = run_writeoff_workflow()

        assert result.pipeline == "writeoff_ratio"
        # For unexpected shape, the whole result is JSON-dumped
        assert json.loads(result.answer) == {"unexpected": "shape"}

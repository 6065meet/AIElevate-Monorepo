"""Tests for pipeline models."""

import pytest
from pydantic import ValidationError

from app.models.pipelines import (
    PipelineRequest,
    PipelineResponse,
    ProcessSingleClaimRequest,
)


class TestPipelineRequest:
    """Test the PipelineRequest model."""

    def test_pipeline_request_basic(self):
        """Test creating a PipelineRequest with required fields."""
        req = PipelineRequest(query="test query")
        assert req.query == "test query"
        assert req.params is None

    def test_pipeline_request_with_params(self):
        """Test creating a PipelineRequest with optional params."""
        params = {"key1": "value1", "key2": "value2"}
        req = PipelineRequest(query="test query", params=params)
        assert req.query == "test query"
        assert req.params == params

    def test_pipeline_request_empty_params(self):
        """Test creating a PipelineRequest with empty params dict."""
        req = PipelineRequest(query="test", params={})
        assert req.params == {}

    def test_pipeline_request_missing_query(self):
        """Test that PipelineRequest requires query field."""
        with pytest.raises(ValidationError):
            PipelineRequest()

    def test_pipeline_request_query_must_be_string(self):
        """Test that query field must be a string."""
        with pytest.raises(ValidationError):
            PipelineRequest(query=123)

    def test_pipeline_request_params_can_be_nested(self):
        """Test that params can contain nested dictionaries."""
        params = {"nested": {"key": "value"}}
        req = PipelineRequest(query="test", params=params)
        assert req.params["nested"]["key"] == "value"


class TestPipelineResponse:
    """Test the PipelineResponse model."""

    def test_pipeline_response_basic(self):
        """Test creating a PipelineResponse."""
        resp = PipelineResponse(pipeline="test_pipeline", answer="test answer")
        assert resp.pipeline == "test_pipeline"
        assert resp.answer == "test answer"

    def test_pipeline_response_missing_pipeline(self):
        """Test that PipelineResponse requires pipeline field."""
        with pytest.raises(ValidationError):
            PipelineResponse(answer="test")

    def test_pipeline_response_missing_answer(self):
        """Test that PipelineResponse requires answer field."""
        with pytest.raises(ValidationError):
            PipelineResponse(pipeline="test")

    def test_pipeline_response_pipeline_must_be_string(self):
        """Test that pipeline field must be a string."""
        with pytest.raises(ValidationError):
            PipelineResponse(pipeline=123, answer="test")

    def test_pipeline_response_answer_must_be_string(self):
        """Test that answer field must be a string."""
        with pytest.raises(ValidationError):
            PipelineResponse(pipeline="test", answer=123)

    def test_pipeline_response_with_json_answer(self):
        """Test that answer can be a JSON string."""
        import json

        data = {"key": "value"}
        answer = json.dumps(data)
        resp = PipelineResponse(pipeline="test", answer=answer)
        assert resp.answer == answer


class TestProcessSingleClaimRequest:
    """Test the ProcessSingleClaimRequest model."""

    def test_process_single_claim_request_basic(self):
        """Test creating a ProcessSingleClaimRequest with required fields."""
        req = ProcessSingleClaimRequest(
            claim_id="CLM-001",
            organization_id="ORG-001",
        )
        assert req.claim_id == "CLM-001"
        assert req.organization_id == "ORG-001"

    def test_process_single_claim_request_missing_fields(self):
        """Test that ProcessSingleClaimRequest requires all fields."""
        with pytest.raises(ValidationError):
            ProcessSingleClaimRequest(claim_id="CLM-001")

    def test_process_single_claim_request_invalid_types(self):
        """Test that ProcessSingleClaimRequest enforces string types."""
        with pytest.raises(ValidationError):
            ProcessSingleClaimRequest(claim_id=123, organization_id="ORG-001")

"""Unit tests for the Activities models."""

import pytest
from pydantic import ValidationError

from app.models.activities import CreateActivityRequest


def test_create_activity_request_valid():
    """Test valid CreateActivityRequest instantiation."""
    request = CreateActivityRequest(
        claim_id="12345", workflow_id="wf-001", run_id="run-001"
    )
    assert request.claim_id == "12345"
    assert request.workflow_id == "wf-001"
    assert request.run_id == "run-001"


def test_create_activity_request_with_aliases():
    """Test CreateActivityRequest with field aliases."""
    request = CreateActivityRequest(
        claimId="12345", workflowId="wf-001", runId="run-001"
    )
    assert request.claim_id == "12345"
    assert request.workflow_id == "wf-001"
    assert request.run_id == "run-001"


def test_create_activity_request_missing_fields():
    """Test CreateActivityRequest fails with missing required fields."""
    with pytest.raises(ValidationError):
        CreateActivityRequest()

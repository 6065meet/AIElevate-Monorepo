"""Tests for the Activities API."""

from unittest.mock import AsyncMock, patch

import pytest
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)

try:
    from pydantic_generated_models.claim_log_event import ClaimLogEvent
except ImportError:
    pytest.skip("Generated models not available", allow_module_level=True)


@pytest.fixture
def sample_claim_log_event():
    """Fixture for a sample ClaimLogEvent."""
    from datetime import datetime, timezone

    return ClaimLogEvent(
        id="abc123",
        workflow_id="wf1",
        claim_id="cl1",
        status="succeeded",
        started_at=datetime(2025, 7, 17, 12, 0, 0, tzinfo=timezone.utc),
        ended_at=datetime(2025, 7, 17, 12, 1, 0, tzinfo=timezone.utc),
        title="Node A",
    )


@patch("app.api.v1.endpoints.activities.activity_manager")
def test_get_activity_detail_success(mock_manager, sample_claim_log_event):
    """Test successful GET /activities/claims/{claim_id}."""
    mock_manager.get_trace_details_by_claim_id = AsyncMock(
        return_value=[sample_claim_log_event]
    )

    response = client.get("/api/v1/activities/claims/cl1")

    assert response.status_code == 200
    assert isinstance(response.json(), list)
    assert response.json()[0]["workflow_id"] == "wf1"
    assert response.json()[0]["claim_id"] == "cl1"
    assert response.json()[0]["status"] == "succeeded"


@patch("app.api.v1.endpoints.activities.activity_manager")
def test_get_activity_detail_not_found(mock_manager):
    """Test GET /activities/claims/{claim_id} when claim not found."""
    mock_manager.get_trace_details_by_claim_id = AsyncMock(
        side_effect=ValueError("No trace details found for claim_id: nonexistent")
    )

    response = client.get("/api/v1/activities/claims/nonexistent")

    assert response.status_code == 404
    assert "No trace details found" in response.json()["detail"]


@patch("app.api.v1.endpoints.activities.activity_manager")
def test_get_activity_detail_failure(mock_manager):
    """Test failure to GET /activities/claims/{claim_id}."""
    mock_manager.get_trace_details_by_claim_id = AsyncMock(
        side_effect=Exception("detail failed")
    )

    response = client.get("/api/v1/activities/claims/broken")

    assert response.status_code == 500
    assert "Failed to fetch trace details" in response.json()["detail"]


def test_get_by_id_bad_uri_fails():
    """Test failure to GET /activities/{id}."""
    response = client.get("/api/v1/activities/bad")
    assert response.status_code == 404  # Not 500
    assert "Not Found" in response.text


@patch("app.api.v1.endpoints.activities.activity_manager")
def test_create_activity_by_claim_id_success(mock_manager):
    """Test successful POST /activities/claims."""
    mock_manager.create_activity_logs = AsyncMock(return_value={"success": True})

    request_data = {"claimId": "cl1", "workflowId": "wf-001", "runId": "run-001"}

    response = client.post("/api/v1/activities/claims", json=request_data)

    assert response.status_code == 201
    response_data = response.json()
    assert response_data["success"] is True
    mock_manager.create_activity_logs.assert_called_once_with(
        "cl1", "wf-001", "run-001"
    )


@patch("app.api.v1.endpoints.activities.activity_manager")
def test_create_activity_by_claim_id_failure(mock_manager):
    """Test failure to POST /activities/claims."""
    mock_manager.create_activity_logs = AsyncMock(
        side_effect=Exception("create failed")
    )

    request_data = {"claimId": "cl1", "workflowId": "wf-001", "runId": "run-001"}

    response = client.post("/api/v1/activities/claims", json=request_data)

    assert response.status_code == 500
    assert "Failed to create activity log" in response.json()["detail"]


@patch("app.api.v1.endpoints.activities.activity_manager")
def test_create_activity_by_claim_id_not_found(mock_manager):
    """Test POST /activities/claims when workflow/run not found."""
    mock_manager.create_activity_logs = AsyncMock(
        side_effect=ValueError("Workflow wf-001 or run run-001 not found")
    )

    request_data = {"claimId": "cl1", "workflowId": "wf-001", "runId": "run-001"}

    response = client.post("/api/v1/activities/claims", json=request_data)

    assert response.status_code == 404
    assert "Workflow wf-001 or run run-001 not found" in response.json()["detail"]


def test_invalid_request_format():
    """Test POST /activities/claims with invalid request format."""
    invalid_request = {"invalid": "data"}

    response = client.post("/api/v1/activities/claims", json=invalid_request)

    assert response.status_code == 422  # Validation error

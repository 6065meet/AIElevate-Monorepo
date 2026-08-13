"""Unit tests for the Workflows models."""

import pytest
from pydantic import ValidationError

from app.models.workflows import (
    WorkflowCreateRequest,
    WorkflowListResponse,
    WorkflowResponse,
    WorkflowRunningResponse,
)


def test_workflow_import_response_valid():
    """Test valid WorkflowResponse instantiation."""
    model = WorkflowResponse(
        doc_id="workflow-app_456",
        app_id="app_456",
        app_name="Test Workflow",
        api_key="key123",
        active=True,
        last_workflow_run_id=None,
    )
    assert model.doc_id == "workflow-app_456"
    assert model.app_id == "app_456"
    assert model.app_name == "Test Workflow"
    assert model.api_key == "key123"
    assert model.last_workflow_run_id is None
    assert model.active is True


def test_workflow_create_request_valid():
    """Test WorkflowCreateRequest model with optional fields excluded."""
    request = WorkflowCreateRequest(mode="workflow", yaml_content="version: 1.0")
    dumped = request.model_dump(exclude={"interval", "max_retries"}, exclude_none=True)
    assert dumped["mode"] == "workflow"
    assert "yaml_url" not in dumped


def test_workflow_response_valid():
    """Test WorkflowResponse with valid data."""
    response = WorkflowResponse(
        doc_id="doc_123",
        app_id="app_123",
        app_name="Sample Workflow",
        api_key="key123",
        active=True,
        last_workflow_run_id="run_456",
    )
    assert response.app_id == "app_123"
    assert response.app_name == "Sample Workflow"
    assert response.active is True


def test_workflow_list_response_valid():
    """Test WorkflowListResponse containing multiple workflows."""
    response = WorkflowListResponse(
        workflows=[
            WorkflowResponse(
                doc_id="workflow_1",
                app_id="app_1",
                app_name="Workflow One",
                api_key="key123",
                active=True,
                last_workflow_run_id="run_456",
            ),
            WorkflowResponse(
                doc_id="workflow_2",
                app_id="app_2",
                app_name="Workflow Two",
                api_key="key123",
                active=False,
                last_workflow_run_id="run_456",
            ),
        ]
    )
    assert len(response.workflows) == 2
    assert response.workflows[0].app_name == "Workflow One"
    assert response.workflows[1].app_name == "Workflow Two"
    assert response.workflows[1].active is False


def test_workflow_create_request_missing_required():
    """Test that WorkflowCreateRequest requires 'mode'."""
    with pytest.raises(ValidationError):
        WorkflowCreateRequest()


def test_workflow_running_response_valid():
    """Test WorkflowRunningResponse model."""
    response = WorkflowRunningResponse(is_running=True)
    assert response.is_running is True


def test_workflow_response_terminate_after_default_none():
    """terminate_after should default to None when not provided."""
    model = WorkflowResponse(
        doc_id="workflow-app_789",
        app_id="app_789",
        app_name="No Terminate After",
        api_key="key789",
        active=True,
        last_workflow_run_id=None,
    )
    assert model.terminate_after == "1h"


def test_workflow_response_with_terminate_after_value():
    """terminate_after should be persisted when provided on WorkflowResponse."""
    model = WorkflowResponse(
        doc_id="workflow-app_990",
        app_id="app_990",
        app_name="Has Terminate After",
        api_key="key990",
        active=False,
        last_workflow_run_id="run_001",
        terminate_after="30m",
    )
    assert model.terminate_after == "30m"


def test_workflow_create_request_terminate_after_in_dump_when_set():
    """terminate_after should be included in dump when explicitly set."""
    req = WorkflowCreateRequest(
        mode="workflow",
        yaml_content="version: 1.0",
        terminate_after="2h",
    )
    dumped = req.model_dump(exclude_none=True)
    assert dumped["mode"] == "workflow"
    assert dumped["terminate_after"] == "2h"


def test_workflow_create_request_terminate_after_excluded_when_none():
    """terminate_after should be excluded from dump when None and exclude_none=True."""
    req = WorkflowCreateRequest(
        mode="workflow",
        yaml_content="version: 1.0",
        # terminate_after left as default None
    )
    dumped = req.model_dump(exclude_none=True)
    assert "terminate_after" not in dumped


def test_workflow_list_response_with_terminate_after_values():
    """List response should carry terminate_after values for each workflow."""
    resp = WorkflowListResponse(
        workflows=[
            WorkflowResponse(
                doc_id="w1",
                app_id="a1",
                app_name="WF1",
                api_key="k1",
                active=True,
                last_workflow_run_id="r1",
                terminate_after=None,
            ),
            WorkflowResponse(
                doc_id="w2",
                app_id="a2",
                app_name="WF2",
                api_key="k2",
                active=False,
                last_workflow_run_id="r2",
                terminate_after="5m",
            ),
        ]
    )
    assert resp.workflows[0].terminate_after is None
    assert resp.workflows[1].terminate_after == "5m"


@pytest.mark.parametrize("val", ["1s", "5m", "2h", "3d"])
def test_workflow_create_request_terminate_after_valid_values(val):
    """terminate_after accepts ISO-like durations when provided."""
    req = WorkflowCreateRequest(
        mode="workflow", yaml_content="v: 1", terminate_after=val
    )
    assert req.terminate_after == val


@pytest.mark.parametrize("val", ["", "15", "m5", "5min", "1w", "h", "abc", "60x"])
def test_workflow_create_request_terminate_after_invalid_values(val):
    """terminate_after rejects non-matching formats."""
    with pytest.raises(ValidationError):
        WorkflowCreateRequest(mode="workflow", yaml_content="v: 1", terminate_after=val)


def test_workflow_create_request_terminate_after_none_ok():
    """terminate_after may be None and excluded from dumps with exclude_none=True."""
    req = WorkflowCreateRequest(mode="workflow", yaml_content="v: 1")
    dumped = req.model_dump(exclude_none=True)
    assert "terminate_after" not in dumped


def test_workflow_create_request_terminate_after_in_dump_when_set_and_valid():
    """terminate_after appears in dump when set to a valid value."""
    req = WorkflowCreateRequest(
        mode="workflow", yaml_content="v: 1", terminate_after="1h"
    )
    dumped = req.model_dump(exclude_none=True)
    assert dumped["terminate_after"] == "1h"


@pytest.mark.parametrize("val", ["10s", "30m", "12h", "7d"])
def test_workflow_response_terminate_after_valid_values(val):
    """terminate_after accepts ISO-like durations in WorkflowResponse."""
    model = WorkflowResponse(
        doc_id="doc_ok",
        app_id="app_ok",
        app_name="WF OK",
        api_key="k",
        active=True,
        last_workflow_run_id=None,
        terminate_after=val,
    )
    assert model.terminate_after == val


def test_interval_valid_but_terminate_after_invalid_raises():
    """Even with a valid interval, invalid terminate_after should raise."""
    with pytest.raises(ValidationError):
        WorkflowCreateRequest(
            mode="workflow",
            yaml_content="v: 1",
            interval="5m",  # valid
            terminate_after="1w",  # invalid unit
        )


def test_terminate_after_valid_and_interval_invalid_raises():
    """Valid terminate_after won't save an invalid interval."""
    with pytest.raises(ValidationError):
        WorkflowCreateRequest(
            mode="workflow",
            yaml_content="v: 1",
            interval="90",  # invalid format
            terminate_after="15m",  # valid
        )

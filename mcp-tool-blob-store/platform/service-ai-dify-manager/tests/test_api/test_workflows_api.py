"""Tests for the Workflows API."""

from unittest.mock import AsyncMock, patch

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.models.workflows import (
    WorkflowListResponse,
    WorkflowResponse,
)

client = TestClient(app)


@pytest.fixture
def valid_workflow_response():
    """WorkflowResponse with valid data."""
    return WorkflowResponse(
        doc_id="doc123",
        app_id="app123",
        app_name="Test Workflow",
        api_key="key123",
        active=True,
        last_workflow_run_id="run_456",
    )


@pytest.fixture
def valid_workflow_list_response(valid_workflow_response):
    """WorkflowListResponse with valid data."""
    return WorkflowListResponse(workflows=[valid_workflow_response])


@patch("app.api.v1.endpoints.workflows.workflow_manager")
def test_import_workflow_success(mock_manager, valid_workflow_response):
    """Test successful import, confirmation, publish, and indexing of a workflow."""
    # Setup mocks
    mock_manager.import_workflow = AsyncMock(
        return_value=WorkflowResponse(
            doc_id="doc123",
            app_id="app123",
            app_name="Test Workflow",
            api_key="key123",
            active=True,
            last_workflow_run_id=None,
        )
    )
    mock_manager.get_workflow = AsyncMock(return_value=valid_workflow_response)

    response = client.post(
        "/api/v1/workflow-config",
        json={
            "mode": "workflow",
            "yaml_content": "name: test-workflow\ndescription: A test workflow",
        },
    )

    assert response.status_code == 200
    assert response.json()["app_id"] == "app123"
    assert response.json()["app_name"] == "Test Workflow"


@patch("app.api.v1.endpoints.workflows.workflow_manager")
def test_import_workflow_failure(mock_manager):
    """Test failure to import a workflow."""
    mock_manager.import_workflow = AsyncMock(side_effect=Exception("import failed"))

    response = client.post(
        "/api/v1/workflow-config",
        json={"mode": "workflow", "yaml_content": "fail: true"},
    )

    assert response.status_code == 400
    assert "import failed" in response.text


@patch("app.api.v1.endpoints.workflows.workflow_manager")
def test_get_workflow_success(mock_manager, valid_workflow_response):
    """Test successful retrieval of a workflow."""
    mock_manager.get_workflow = AsyncMock(return_value=valid_workflow_response)

    response = client.get("/api/v1/workflow-config/app123")

    assert response.status_code == 200
    assert response.json()["app_id"] == "app123"
    assert response.json()["app_name"] == "Test Workflow"


@patch("app.api.v1.endpoints.workflows.workflow_manager")
def test_get_workflow_not_found(mock_manager):
    """Test failure to retrieve a workflow."""
    mock_manager.get_workflow = AsyncMock(side_effect=Exception("not found"))

    response = client.get("/api/v1/workflow-config/bad-id")

    assert response.status_code == 404
    assert "Workflow not found" in response.text


@patch("app.api.v1.endpoints.workflows.workflow_manager")
def test_get_all_workflows_success(mock_manager, valid_workflow_list_response):
    """Test successful retrieval of all workflows."""
    mock_manager.get_all_workflows = AsyncMock(
        return_value=valid_workflow_list_response
    )

    response = client.get("/api/v1/workflow-config")

    assert response.status_code == 200
    assert isinstance(response.json()["workflows"], list)
    assert response.json()["workflows"][0]["app_id"] == "app123"
    assert response.json()["workflows"][0]["app_name"] == "Test Workflow"


@patch("app.api.v1.endpoints.workflows.workflow_manager")
def test_get_all_workflows_failure(mock_manager):
    """Test failure to retrieve all workflows."""
    mock_manager.get_all_workflows = AsyncMock(side_effect=Exception("boom"))

    response = client.get("/api/v1/workflow-config")

    assert response.status_code == 500
    assert "Internal server error" in response.text


@patch("app.api.v1.endpoints.workflows.workflow_manager")
def test_toggle_workflow_status_activate(mock_manager, valid_workflow_response):
    """Test activating an inactive workflow."""
    # Simulate the return of an active workflow, regardless of current state
    mock_manager.toggle_workflow_status = AsyncMock(
        return_value=valid_workflow_response
    )

    response = client.put("/api/v1/workflow-config/doc123/status/true")

    assert response.status_code == 200
    assert response.json()["active"] is True
    mock_manager.toggle_workflow_status.assert_awaited_once_with("doc123", True)


@patch("app.api.v1.endpoints.workflows.workflow_manager")
def test_toggle_workflow_status_deactivate(mock_manager):
    """Test deactivating an active workflow."""
    inactive_response = WorkflowResponse(
        doc_id="doc123",
        app_name="Test Workflow",
        app_id="app123",
        api_key="key123",
        active=False,
        last_workflow_run_id=None,
    )
    mock_manager.toggle_workflow_status = AsyncMock(return_value=inactive_response)

    response = client.put("/api/v1/workflow-config/app123/status/false")

    assert response.status_code == 200
    assert response.json()["active"] is False
    mock_manager.toggle_workflow_status.assert_awaited_once_with("app123", False)


@patch("app.api.v1.endpoints.workflows.workflow_manager")
def test_toggle_workflow_status_not_found(mock_manager):
    """Test toggling a workflow that doesn't exist."""
    mock_manager.toggle_workflow_status = AsyncMock(side_effect=ValueError("not found"))

    response = client.put("/api/v1/workflow-config/missing-id/status/true")

    assert response.status_code == 404
    assert "Workflow not found" in response.text


@patch("app.api.v1.endpoints.workflows.workflow_manager")
def test_toggle_workflow_status_error(mock_manager):
    """Test unexpected error while toggling status."""
    mock_manager.toggle_workflow_status = AsyncMock(side_effect=Exception("kaboom"))

    response = client.put("/api/v1/workflow-config/app123/status/true")

    assert response.status_code == 500
    assert "Failed to update workflow status" in response.text


@patch("app.api.v1.endpoints.workflows.workflow_manager")
def test_is_workflow_running_true(mock_manager):
    """Test response when workflow is running."""
    mock_manager.is_workflow_running = AsyncMock(return_value=True)

    response = client.get("/api/v1/workflow-config/app123/run/123")

    assert response.status_code == 200
    assert response.json() == {"is_running": True}
    mock_manager.is_workflow_running.assert_awaited_once_with("app123", "123")


@patch("app.api.v1.endpoints.workflows.workflow_manager")
def test_is_workflow_running_false(mock_manager):
    """Test response when workflow is not running."""
    mock_manager.is_workflow_running = AsyncMock(return_value=False)

    response = client.get("/api/v1/workflow-config/app123/run/123")

    assert response.status_code == 200
    assert response.json() == {"is_running": False}
    mock_manager.is_workflow_running.assert_awaited_once_with("app123", "123")


@patch("app.api.v1.endpoints.workflows.workflow_manager")
def test_is_workflow_running_failure(mock_manager):
    """Test failure during workflow running check."""
    mock_manager.is_workflow_running = AsyncMock(side_effect=Exception("fail"))

    response = client.get("/api/v1/workflow-config/app123/run/123")

    assert response.status_code == 500
    assert "Internal server error" in response.text

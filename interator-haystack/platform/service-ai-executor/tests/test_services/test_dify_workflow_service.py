"""Unit tests for the WorkflowService client."""

import re
from unittest.mock import AsyncMock, MagicMock

import httpx
import pytest

from app.services.dify_workflow import DifyWorkflowService


@pytest.fixture
def mock_client():
    """Mock the underlying APIClient."""
    return AsyncMock()


@pytest.fixture
def workflow_service(mock_client):
    """WorkflowService with injected mock client."""
    service = DifyWorkflowService()
    service.client = mock_client
    return service


@pytest.mark.asyncio
async def test_import_workflow_success(workflow_service, mock_client):
    """Should POST to import workflow and return parsed JSON."""
    mock_response = MagicMock()
    expected = {"doc_id": "doc123", "app_id": "app123", "active": True}
    mock_response.json.return_value = expected
    mock_client.post.return_value = mock_response

    body = {"mode": "workflow", "yaml_content": "name: test"}
    result = await workflow_service.import_workflow(body)

    mock_client.post.assert_called_once_with("workflow-config", data=body)
    assert result == expected


@pytest.mark.asyncio
async def test_import_workflow_failure_logs_and_raises(
    workflow_service, mock_client, caplog
):
    """Should log and re-raise on import failure."""
    caplog.set_level("ERROR", logger="service-ai-executor")
    mock_client.post.side_effect = Exception("import failed")

    with pytest.raises(Exception, match="import failed"):
        await workflow_service.import_workflow({"mode": "workflow"})

    # Allow for structured-logger spacing
    assert re.search(
        r"WorkflowService\.import_workflow failed:\s+import failed",
        caplog.text,
    )


@pytest.mark.asyncio
async def test_toggle_workflow_status_success_true(workflow_service, mock_client):
    """Should PUT to toggle status to true and return parsed JSON."""
    mock_response = MagicMock()
    expected = {"doc_id": "doc123", "active": True}
    mock_response.json.return_value = expected
    mock_client.put.return_value = mock_response

    result = await workflow_service.toggle_workflow_status("doc123", True)

    mock_client.put.assert_called_once_with(
        "workflow-config/doc123/status/true", data={}
    )
    assert result == expected


@pytest.mark.asyncio
async def test_toggle_workflow_status_success_false(workflow_service, mock_client):
    """Should PUT to toggle status to false and return parsed JSON."""
    mock_response = MagicMock()
    expected = {"doc_id": "doc123", "active": False}
    mock_response.json.return_value = expected
    mock_client.put.return_value = mock_response

    result = await workflow_service.toggle_workflow_status("doc123", False)

    mock_client.put.assert_called_once_with(
        "workflow-config/doc123/status/false", data={}
    )
    assert result == expected


@pytest.mark.asyncio
async def test_toggle_workflow_status_failure_logs_and_raises(
    workflow_service, mock_client, caplog
):
    """Should log and re-raise on toggle failure."""
    caplog.set_level("ERROR", logger="service-ai-executor")
    mock_client.put.side_effect = Exception("toggle failed")

    with pytest.raises(Exception, match="toggle failed"):
        await workflow_service.toggle_workflow_status("doc123", True)

    assert re.search(
        r"WorkflowService\.toggle_workflow_status failed:\s+toggle failed",
        caplog.text,
    )


@pytest.mark.asyncio
async def test_get_workflow_success(workflow_service, mock_client):
    """Should GET a single workflow and return parsed JSON."""
    mock_response = MagicMock()
    expected = {"doc_id": "doc123", "app_id": "app123"}
    mock_response.json.return_value = expected
    mock_client.get.return_value = mock_response

    result = await workflow_service.get_workflow("doc123")

    mock_client.get.assert_called_once_with("workflow-config/doc123")
    assert result == expected


@pytest.mark.asyncio
async def test_get_workflow_failure_logs_and_raises(
    workflow_service, mock_client, caplog
):
    """Should log and re-raise on get failure."""
    caplog.set_level("ERROR", logger="service-ai-executor")
    mock_client.get.side_effect = Exception("not found")

    with pytest.raises(Exception, match="not found"):
        await workflow_service.get_workflow("missing")

    assert re.search(
        r"WorkflowService\.get_workflow failed:\s+not found",
        caplog.text,
    )


@pytest.mark.asyncio
async def test_get_all_workflows_success_with_size(workflow_service, mock_client):
    """Should GET all workflows with explicit size and return parsed JSON."""
    mock_response = MagicMock()
    expected = {"workflows": [{"doc_id": "d1"}, {"doc_id": "d2"}]}
    mock_response.json.return_value = expected
    mock_client.get.return_value = mock_response

    result = await workflow_service.get_all_workflows(size=25)

    mock_client.get.assert_called_once_with("workflow-config?size=25")
    assert result == expected


@pytest.mark.asyncio
async def test_get_all_workflows_failure_logs_and_raises(
    workflow_service, mock_client, caplog
):
    """Should log and re-raise on list failure."""
    caplog.set_level("ERROR", logger="service-ai-executor")
    mock_client.get.side_effect = Exception("boom")

    with pytest.raises(Exception, match="boom"):
        await workflow_service.get_all_workflows(size=5)

    assert re.search(
        r"WorkflowService\.get_all_workflows failed:\s+boom",
        caplog.text,
    )


@pytest.mark.asyncio
async def test_is_workflow_running_true(workflow_service, mock_client):
    """Should return True when API reports is_running=True."""
    mock_response = MagicMock()
    mock_response.json.return_value = {"is_running": True}
    mock_client.get.return_value = mock_response

    result = await workflow_service.is_workflow_running("doc123", "123")

    mock_client.get.assert_called_once_with("workflow-config/doc123/run/123")
    assert result is True


@pytest.mark.asyncio
async def test_is_workflow_running_false(workflow_service, mock_client):
    """Should return False when API reports is_running=False."""
    mock_response = MagicMock()
    mock_response.json.return_value = {"is_running": False}
    mock_client.get.return_value = mock_response

    result = await workflow_service.is_workflow_running("doc123", "123")

    mock_client.get.assert_called_once_with("workflow-config/doc123/run/123")
    assert result is False


@pytest.mark.asyncio
async def test_is_workflow_running_failure_logs_and_raises(
    workflow_service, mock_client, caplog
):
    """Should log and re-raise on status check failure."""
    caplog.set_level("ERROR", logger="service-ai-executor")
    mock_client.get.side_effect = Exception("status failed")

    with pytest.raises(Exception, match="status failed"):
        await workflow_service.is_workflow_running("doc123", "123")

    assert re.search(
        r"WorkflowService\.is_workflow_running failed:\s+status failed",
        caplog.text,
    )


@pytest.mark.asyncio
async def test_is_workflow_running_connection_error_returns_false(
    workflow_service, mock_client, caplog
):
    """Should return False and log warning on connection error."""
    caplog.set_level("WARNING", logger="service-ai-executor")
    mock_client.get.side_effect = httpx.ConnectError("Connection failed")

    result = await workflow_service.is_workflow_running("doc123", "123")

    mock_client.get.assert_called_once_with("workflow-config/doc123/run/123")
    assert result is False
    assert "Workflow service connection error" in caplog.text
    assert "assuming not running" in caplog.text


@pytest.mark.asyncio
async def test_is_workflow_running_other_exceptions_still_raise(
    workflow_service, mock_client, caplog
):
    """Should still raise non-connection exceptions."""
    caplog.set_level("ERROR", logger="service-ai-executor")
    mock_client.get.side_effect = ValueError("Some other error")

    with pytest.raises(ValueError, match="Some other error"):
        await workflow_service.is_workflow_running("doc123", "123")

    mock_client.get.assert_called_once_with("workflow-config/doc123/run/123")
    assert "WorkflowService.is_workflow_running failed" in caplog.text

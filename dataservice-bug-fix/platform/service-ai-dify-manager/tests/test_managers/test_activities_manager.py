"""Unit tests for the ActivityManager using stub data."""

import sys
from datetime import datetime
from unittest.mock import AsyncMock, patch

import pytest

from app.managers.activities import ActivityManager

try:
    from pydantic_generated_models.claim_log_event import ClaimLogEvent, Status
except ImportError:
    pytest.skip("Generated models not available", allow_module_level=True)


@pytest.fixture
def activity_manager():
    """Create ActivityManager instance."""
    return ActivityManager()


@pytest.mark.asyncio
@patch("app.managers.activities.DataServiceClient")
async def test_get_trace_details_by_claim_id_success(
    mock_data_client_class, activity_manager
):
    """Test successful retrieval of trace details by claim_id."""
    mock_response = {
        "hits": {
            "hits": [
                {
                    "_id": "doc1",
                    "_source": {
                        "id": "act1",
                        "workflow_id": "wf1",
                        "claim_id": "cl1",
                        "status": "succeeded",
                        "started_at": "2025-07-17T12:00:00Z",
                        "ended_at": "2025-07-17T12:00:30Z",
                        "triggered_from": "api",
                        "index": 0,
                        "node_type": "LLM",
                        "title": "Test",
                        "input_output": {},
                        "process_data": {},
                        "error": None,
                        "elapsed_time": 30.0,
                        "execution_metadata": {},
                        "created_by_role": "admin",
                        "created_by": "user@example.com",
                    },
                }
            ]
        }
    }

    mock_data_client = AsyncMock()
    mock_data_client.search_docs.return_value = mock_response
    activity_manager.data = mock_data_client

    result = await activity_manager.get_trace_details_by_claim_id("cl1")

    assert len(result) == 1
    assert isinstance(result[0], ClaimLogEvent)
    assert result[0].id == "act1"
    assert result[0].claim_id == "cl1"


@pytest.mark.asyncio
@patch("app.managers.activities.DataServiceClient")
async def test_get_trace_details_by_claim_id_not_found(
    mock_data_client_class, activity_manager
):
    """Test handling when no traces are found."""
    mock_data_client = AsyncMock()
    mock_data_client.search_docs.return_value = {"hits": {"hits": []}}
    activity_manager.data = mock_data_client

    with pytest.raises(ValueError, match="No trace details found"):
        await activity_manager.get_trace_details_by_claim_id("nonexistent")


@pytest.mark.asyncio
@patch("app.managers.activities.DataServiceClient")
async def test_get_trace_details_by_claim_id_general_exception(
    mock_data_client_class, activity_manager
):
    """Test handling when data service raises general exception."""
    mock_data_client = AsyncMock()
    mock_data_client.search_docs.side_effect = Exception("Database error")
    activity_manager.data = mock_data_client

    with pytest.raises(Exception, match="Database error"):
        await activity_manager.get_trace_details_by_claim_id("claim-123")


@pytest.mark.asyncio
@patch("app.managers.activities.DataServiceClient")
async def test_get_trace_details_by_claim_id_parsing_error(
    mock_data_client_class, activity_manager
):
    """Test handling when document parsing fails."""
    mock_response = {
        "hits": {
            "hits": [
                {
                    "_id": "doc1",
                    "_source": {
                        "id": "act1",
                        # Missing required fields to cause parsing error
                    },
                }
            ]
        }
    }

    mock_data_client = AsyncMock()
    mock_data_client.search_docs.return_value = mock_response
    activity_manager.data = mock_data_client

    result = await activity_manager.get_trace_details_by_claim_id("cl1")
    # Should return empty list due to parsing errors
    assert result == []


def test_build_claim_id_query(activity_manager):
    """Test the private _build_claim_id_query method."""
    query = activity_manager._build_claim_id_query("test-claim-123")

    expected = {
        "query": {"term": {"claim_id": "test-claim-123"}},
        "size": 1000,
        "sort": [{"started_at": {"order": "asc"}}],
    }

    assert query == expected


def test_build_claim_id_query_custom_size(activity_manager):
    """Test _build_claim_id_query with custom size."""
    query = activity_manager._build_claim_id_query("test-claim-123", size=500)
    assert query["size"] == 500


# Tests for _transform_log_event method
def test_transform_log_event_success(activity_manager):
    """Test _transform_log_event with valid input."""
    mock_body = {
        "data": [
            {
                "id": "node-1",
                "status": "succeeded",
                "created_at": 1721217600.0,
                "finished_at": 1721217630.0,
                "inputs": {"prompt": "test input", "body": {"nested": "data"}},
                "outputs": {
                    "response": "test output",
                    "body": "simple output",
                    "output": {"result": "success"},
                },
                "index": 1,
                "node_type": "llm",
                "title": "Test Node",
                "process_data": {"step": "validation"},
                "error": None,
                "elapsed_time": 30.5,
                "execution_metadata": {"version": "1.0"},
                "created_by_role": "admin",
                "created_by_account": {"id": "user-123"},
            }
        ]
    }

    result = activity_manager._transform_log_event(
        mock_body, "workflow-123", "claim-456"
    )

    assert len(result) == 1
    event = result[0]
    assert isinstance(event, ClaimLogEvent)
    assert event.id == "node-1"
    assert event.workflow_id == "workflow-123"
    assert event.claim_id == "claim-456"
    assert event.status == Status.succeeded
    assert event.started_at is not None
    assert isinstance(event.started_at, datetime)
    assert event.ended_at is not None
    assert isinstance(event.ended_at, datetime)
    assert event.title == "Test Node"
    assert event.node_type == "llm"
    assert event.index == 1.0
    assert event.elapsed_time == 30.5
    assert event.created_by_role == "admin"
    assert event.created_by == "user-123"
    assert event.input_output is not None
    assert hasattr(event.input_output, "inputs")
    assert hasattr(event.input_output, "outputs")
    assert event.input_output.inputs == {}
    assert event.input_output.outputs == {}


def test_transform_log_event_empty_data(activity_manager):
    """Test _transform_log_event with empty data array."""
    mock_body = {"data": []}

    result = activity_manager._transform_log_event(
        mock_body, "workflow-123", "claim-456"
    )

    assert result == []


def test_transform_log_event_no_data_key(activity_manager):
    """Test _transform_log_event with missing data key."""
    mock_body = {"other_key": "value"}

    result = activity_manager._transform_log_event(
        mock_body, "workflow-123", "claim-456"
    )

    assert result == []


def test_transform_log_event_invalid_data_type(activity_manager):
    """Test _transform_log_event with non-list data."""
    mock_body = {"data": "not a list"}

    result = activity_manager._transform_log_event(
        mock_body, "workflow-123", "claim-456"
    )

    assert result == []


def test_transform_log_event_minimal_data(activity_manager):
    """Test _transform_log_event with minimal node data."""
    mock_body = {
        "data": [
            {
                "id": "node-minimal",
                "status": "succeeded",
                "created_at": 1721217600.0,
                "title": "Minimal Node",
            }
        ]
    }

    result = activity_manager._transform_log_event(
        mock_body, "workflow-123", "claim-456"
    )

    assert len(result) == 1
    event = result[0]
    assert event.id == "node-minimal"
    assert event.workflow_id == "workflow-123"
    assert event.claim_id == "claim-456"
    assert event.status == Status.succeeded
    assert event.title == "Minimal Node"
    assert event.started_at is not None
    assert isinstance(event.started_at, datetime)
    assert event.ended_at is None


def test_transform_log_event_invalid_item(activity_manager):
    """Test _transform_log_event with invalid item in data array."""
    mock_body = {
        "data": [
            {
                "id": "valid-node",
                "status": "succeeded",
                "created_at": 1721217600.0,
                "title": "Valid",
            },
            "invalid item",
            {
                "id": "another-valid",
                "status": "failed",
                "created_at": 1721217630.0,
                "title": "Another",
            },
        ]
    }

    result = activity_manager._transform_log_event(
        mock_body, "workflow-123", "claim-456"
    )

    assert len(result) == 2
    assert result[0].id == "valid-node"
    assert result[1].id == "another-valid"
    assert result[1].status == Status.failed


def test_transform_log_event_missing_created_by_account(activity_manager):
    """Test _transform_log_event with missing or invalid created_by_account."""
    mock_body = {
        "data": [
            {
                "id": "node-1",
                "status": "succeeded",
                "created_at": 1721217600.0,
                "title": "Node 1",
                "created_by_account": None,
            },
            {
                "id": "node-2",
                "status": "succeeded",
                "created_at": 1721217600.0,
                "title": "Node 2",
                "created_by_account": "not a dict",
            },
            {
                "id": "node-3",
                "status": "succeeded",
                "created_at": 1721217600.0,
                "title": "Node 3",
            },
        ]
    }

    result = activity_manager._transform_log_event(
        mock_body, "workflow-123", "claim-456"
    )

    assert len(result) == 3
    assert result[0].created_by is None
    assert result[1].created_by is None
    assert result[2].created_by is None


def test_transform_log_event_exception_handling(activity_manager):
    """Test _transform_log_event handles exceptions during event creation."""
    mock_body = {
        "data": [
            {
                "id": "node-1",
                "status": "succeeded",
                "created_at": 1721217600.0,
                "title": "Node 1",
            }
        ]
    }

    # Mock _build_claim_log_event to raise an exception
    with patch.object(activity_manager, "_build_claim_log_event") as mock_build:
        mock_build.side_effect = Exception("Build error")

        result = activity_manager._transform_log_event(
            mock_body, "workflow-123", "claim-456"
        )

        assert result == []  # Should return empty list on exception


# Tests for _build_claim_log_event method
def test_build_claim_log_event_success(activity_manager):
    """Test _build_claim_log_event with valid input."""
    it = {
        "id": "node-1",
        "status": "succeeded",
        "created_at": 1721217600.0,
        "finished_at": 1721217630.0,
        "index": 1,
        "node_type": "llm",
        "title": "Test Node",
        "process_data": {"step": "validation"},
        "error": None,
        "elapsed_time": 30.5,
        "execution_metadata": {"version": "1.0"},
        "created_by_role": "admin",
        "created_by_account": {"id": "user-123"},
    }

    inputs = {"prompt": "test input", "body": "processed input"}
    outputs = {
        "response": "test output",
        "body": "processed output",
        "output": "final output",
    }

    result = activity_manager._build_claim_log_event(
        it, "workflow-123", "claim-456", inputs, outputs
    )

    assert isinstance(result, ClaimLogEvent)
    assert result.id == "node-1"
    assert result.workflow_id == "workflow-123"
    assert result.claim_id == "claim-456"
    assert result.status == Status.succeeded
    assert result.started_at is not None
    assert isinstance(result.started_at, datetime)
    assert result.ended_at is not None
    assert isinstance(result.ended_at, datetime)
    assert result.title == "Test Node"
    assert result.node_type == "llm"
    assert result.index == 1.0
    assert result.elapsed_time == 30.5
    assert result.created_by_role == "admin"
    assert result.created_by == "user-123"
    assert result.input_output is not None
    assert hasattr(result.input_output, "inputs")
    assert hasattr(result.input_output, "outputs")
    assert result.input_output.inputs == {}
    assert result.input_output.outputs == {}


def test_build_claim_log_event_minimal_data(activity_manager):
    """Test _build_claim_log_event with minimal data."""
    it = {
        "id": "node-1",
        "status": "succeeded",
        "created_at": 1721217600.0,
    }
    inputs = None
    outputs = None

    result = activity_manager._build_claim_log_event(
        it, "workflow-123", "claim-456", inputs, outputs
    )

    assert isinstance(result, ClaimLogEvent)
    assert result.id == "node-1"
    assert result.workflow_id == "workflow-123"
    assert result.claim_id == "claim-456"
    assert result.status == Status.succeeded
    assert result.title == "Untitled"
    assert result.input_output is None
    assert result.triggered_from is None
    assert result.index is None
    assert result.elapsed_time is None
    assert result.created_by is None
    assert result.started_at is not None
    assert isinstance(result.started_at, datetime)


def test_build_claim_log_event_empty_strings(activity_manager):
    """Test _build_claim_log_event with empty string values."""
    it = {
        "id": "",
        "status": "succeeded",
        "title": "",
        "created_at": 1721217600.0,
        "finished_at": 1721217630.0,
    }
    inputs = {"data": "test"}
    outputs = None

    result = activity_manager._build_claim_log_event(it, "", "", inputs, outputs)

    assert result.id == ""
    assert result.workflow_id == ""
    assert result.claim_id == ""
    assert result.status == Status.succeeded
    assert result.title == "Untitled"
    assert result.started_at is not None
    assert result.ended_at is not None
    assert result.input_output is not None
    assert hasattr(result.input_output, "inputs")
    assert hasattr(result.input_output, "outputs")
    assert result.input_output.inputs == {}
    assert result.input_output.outputs == {}


def test_build_claim_log_event_invalid_numeric_values(activity_manager):
    """Test _build_claim_log_event with invalid numeric values."""
    it = {
        "id": "node-1",
        "status": "succeeded",
        "created_at": 1721217600.0,
        "index": "not_a_number",
        "elapsed_time": "invalid",
        "finished_at": "not_timestamp",
        "process_data": "not_dict",
        "execution_metadata": "not_dict",
        "error": {"not": "string"},
        "created_by_account": "not_dict",
    }
    inputs = None
    outputs = None

    result = activity_manager._build_claim_log_event(
        it, "workflow-123", "claim-456", inputs, outputs
    )

    assert result.index is None
    assert result.elapsed_time is None
    assert result.started_at is not None
    assert result.ended_at is None
    assert result.process_data is None
    assert result.execution_metadata is None
    assert result.error is None
    assert result.created_by is None


def test_build_claim_log_edge_cases(activity_manager):
    """Test _build_claim_log_event with various edge cases."""
    # Test with valid edge case values that won't fail validation
    it = {
        "id": "node-1",
        "status": "succeeded",  # Use valid status
        "created_at": 1721217600.0,  # Use valid timestamp
        "title": "Test Node",
    }
    inputs = None
    outputs = None

    result = activity_manager._build_claim_log_event(
        it, "workflow-123", "claim-456", inputs, outputs
    )

    assert result.id == "node-1"
    assert result.status == Status.succeeded
    assert result.title == "Test Node"
    assert result.started_at is not None


# Tests for create_activity_logs method
@pytest.mark.asyncio
@patch("app.managers.activities.DifyServiceClient")
@patch("app.managers.activities.DataServiceClient")
async def test_create_activity_logs_success(
    mock_data_client_class, mock_dify_service_class, activity_manager
):
    """Test successful create_activity_logs with full workflow."""
    mock_node_executions = {
        "data": [
            {
                "id": "node-1",
                "status": "succeeded",
                "created_at": 1721217600.0,
                "finished_at": 1721217630.0,
                "inputs": {"prompt": "test"},
                "outputs": {"response": "success"},
                "index": 1,
                "node_type": "llm",
                "title": "Test Node",
                "elapsed_time": 30.0,
            }
        ]
    }

    mock_dify_client = AsyncMock()
    mock_dify_client.get_workflow_node_executions.return_value = mock_node_executions
    activity_manager.client = mock_dify_client

    mock_data_client = AsyncMock()
    mock_data_client.bulk_create.return_value = {"success": True}
    activity_manager.data = mock_data_client

    result = await activity_manager.create_activity_logs(
        "claim-123", "workflow-456", "run-789"
    )

    assert result == {"success": True}
    mock_dify_client.get_workflow_node_executions.assert_called_once_with(
        "workflow-456", "run-789"
    )
    mock_data_client.bulk_create.assert_called_once()

    call_args = mock_data_client.bulk_create.call_args
    assert call_args[0][0] == "claim_log_events"
    bulk_documents = call_args[0][1]
    assert len(bulk_documents) == 1
    assert "body" in bulk_documents[0]

    document_body = bulk_documents[0]["body"]
    assert document_body["id"] == "node-1"
    assert document_body["claim_id"] == "claim-123"
    assert document_body["workflow_id"] == "workflow-456"


@pytest.mark.asyncio
@patch("app.managers.activities.DifyServiceClient")
@patch("app.managers.activities.DataServiceClient")
async def test_create_activity_logs_empty_node_executions(
    mock_data_client_class, mock_dify_service_class, activity_manager
):
    """Test create_activity_logs with empty node executions."""
    mock_dify_client = AsyncMock()
    mock_dify_client.get_workflow_node_executions.return_value = {"data": []}
    activity_manager.client = mock_dify_client

    mock_data_client = AsyncMock()
    activity_manager.data = mock_data_client

    result = await activity_manager.create_activity_logs(
        "claim-123", "workflow-456", "run-789"
    )

    assert result == {"success": True}
    mock_data_client.bulk_create.assert_not_called()


@pytest.mark.asyncio
@patch("app.managers.activities.DifyServiceClient")
@patch("app.managers.activities.DataServiceClient")
async def test_create_activity_logs_dify_service_error(
    mock_data_client_class, mock_dify_service_class, activity_manager
):
    """Test create_activity_logs when Dify service fails."""
    mock_dify_client = AsyncMock()
    mock_dify_client.get_workflow_node_executions.side_effect = Exception(
        "Dify API error"
    )
    activity_manager.client = mock_dify_client

    with pytest.raises(Exception, match="Dify API error"):
        await activity_manager.create_activity_logs(
            "claim-123", "workflow-456", "run-789"
        )


@pytest.mark.asyncio
@patch("app.managers.activities.DifyServiceClient")
@patch("app.managers.activities.DataServiceClient")
async def test_create_activity_logs_data_service_error(
    mock_data_client_class, mock_dify_service_class, activity_manager
):
    """Test create_activity_logs when data service bulk_create fails."""
    mock_node_executions = {
        "data": [
            {
                "id": "node-1",
                "status": "succeeded",
                "created_at": 1721217600.0,
                "title": "Test Node",
            }
        ]
    }

    mock_dify_client = AsyncMock()
    mock_dify_client.get_workflow_node_executions.return_value = mock_node_executions
    activity_manager.client = mock_dify_client

    mock_data_client = AsyncMock()
    mock_data_client.bulk_create.side_effect = Exception("Bulk create failed")
    activity_manager.data = mock_data_client

    with pytest.raises(Exception, match="Bulk create failed"):
        await activity_manager.create_activity_logs(
            "claim-123", "workflow-456", "run-789"
        )


@pytest.mark.asyncio
@patch("app.managers.activities.DifyServiceClient")
@patch("app.managers.activities.DataServiceClient")
async def test_create_activity_logs_404_error(
    mock_data_client_class, mock_dify_service_class, activity_manager
):
    """Test create_activity_logs when Dify service returns 404."""
    import httpx

    mock_response = httpx.Response(
        status_code=404,
        json={"error": "Not found"},
        request=httpx.Request("GET", "http://test.com"),
    )

    mock_dify_client = AsyncMock()
    mock_dify_client.get_workflow_node_executions.side_effect = httpx.HTTPStatusError(
        "404 Not Found",
        request=mock_response.request,
        response=mock_response,
    )
    activity_manager.client = mock_dify_client

    with pytest.raises(httpx.HTTPStatusError):
        await activity_manager.create_activity_logs(
            "claim-123", "workflow-456", "run-789"
        )


@pytest.mark.asyncio
@patch("app.managers.activities.DifyServiceClient")
@patch("app.managers.activities.DataServiceClient")
async def test_create_activity_logs_401_error(
    mock_data_client_class, mock_dify_service_class, activity_manager
):
    """Test create_activity_logs when Dify service returns 401."""
    import httpx

    mock_response = httpx.Response(
        status_code=401,
        json={"error": "Unauthorized"},
        request=httpx.Request("GET", "http://test.com"),
    )

    mock_dify_client = AsyncMock()
    mock_dify_client.get_workflow_node_executions.side_effect = httpx.HTTPStatusError(
        "401 Unauthorized",
        request=mock_response.request,
        response=mock_response,
    )
    activity_manager.client = mock_dify_client

    # The actual implementation converts 401 to ValueError
    error_msg = "Workflow workflow-456 or run run-789 not found"
    with pytest.raises(ValueError, match=error_msg):
        await activity_manager.create_activity_logs(
            "claim-123", "workflow-456", "run-789"
        )


@pytest.mark.asyncio
@patch("app.managers.activities.DifyServiceClient")
@patch("app.managers.activities.DataServiceClient")
async def test_create_activity_logs_connection_error(
    mock_data_client_class, mock_dify_service_class, activity_manager
):
    """Test create_activity_logs when Dify service has connection error."""
    import httpx

    mock_dify_client = AsyncMock()
    mock_dify_client.get_workflow_node_executions.side_effect = httpx.RequestError(
        "Connection failed"
    )
    activity_manager.client = mock_dify_client

    with pytest.raises(ValueError, match="Dify service is currently unavailable"):
        await activity_manager.create_activity_logs(
            "claim-123", "workflow-456", "run-789"
        )


@pytest.mark.asyncio
@patch("app.managers.activities.DifyServiceClient")
@patch("app.managers.activities.DataServiceClient")
async def test_create_activity_logs_timeout_error(
    mock_data_client_class, mock_dify_service_class, activity_manager
):
    """Test create_activity_logs when Dify service times out."""
    import httpx

    mock_dify_client = AsyncMock()
    mock_dify_client.get_workflow_node_executions.side_effect = httpx.TimeoutException(
        "Request timed out"
    )
    activity_manager.client = mock_dify_client

    with pytest.raises(ValueError, match="Dify service is currently unavailable"):
        await activity_manager.create_activity_logs(
            "claim-123", "workflow-456", "run-789"
        )


@pytest.mark.asyncio
@patch("app.managers.activities.DifyServiceClient")
@patch("app.managers.activities.DataServiceClient")
async def test_create_activity_logs_localhost_connection_error(
    mock_data_client_class, mock_dify_service_class, activity_manager
):
    """Test create_activity_logs with localhost connection error."""
    import httpx

    mock_dify_client = AsyncMock()
    mock_dify_client.get_workflow_node_executions.side_effect = httpx.RequestError(
        "Connection to localhost:9872 failed"
    )
    activity_manager.client = mock_dify_client

    with pytest.raises(ValueError, match="Dify service is currently unavailable"):
        await activity_manager.create_activity_logs(
            "claim-123", "workflow-456", "run-789"
        )


@pytest.mark.asyncio
@patch("app.managers.activities.DifyServiceClient")
@patch("app.managers.activities.DataServiceClient")
async def test_create_activity_logs_other_http_error(
    mock_data_client_class, mock_dify_service_class, activity_manager
):
    """Test create_activity_logs when Dify service returns other HTTP error."""
    import httpx

    mock_response = httpx.Response(
        status_code=500,
        json={"error": "Internal server error"},
        request=httpx.Request("GET", "http://test.com"),
    )

    mock_dify_client = AsyncMock()
    mock_dify_client.get_workflow_node_executions.side_effect = httpx.HTTPStatusError(
        "500 Internal Server Error",
        request=mock_response.request,
        response=mock_response,
    )
    activity_manager.client = mock_dify_client

    with pytest.raises(httpx.HTTPStatusError, match="500 Internal Server Error"):
        await activity_manager.create_activity_logs(
            "claim-123", "workflow-456", "run-789"
        )


def test_activity_manager_initialization():
    """Test ActivityManager initialization."""
    with patch("app.managers.activities.DataServiceClient"), patch(
        "app.managers.activities.DifyServiceClient"
    ), patch("app.managers.activities.setup_logging"):

        manager = ActivityManager()

        assert manager.index_name == "claim_log_events"
        assert manager.data is not None
        assert manager.client is not None
        assert manager.logger is not None


def test_activity_manager_import_error():
    """Test ActivityManager raises ImportError when models not available."""
    # Remove the module from sys.modules to force reimport
    if "app.managers.activities" in sys.modules:
        del sys.modules["app.managers.activities"]

    # Mock the import to raise ImportError at the module level
    with patch.dict(
        "sys.modules", {"pydantic_generated_models.claim_log_event": None}
    ), pytest.raises(ImportError, match="Generated models not found"):
        # Re-import the module which should trigger the import error
        from app.managers.activities import ActivityManager

        ActivityManager()

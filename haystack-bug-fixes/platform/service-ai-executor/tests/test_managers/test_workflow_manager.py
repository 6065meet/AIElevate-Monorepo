"""Unit tests for the WorkflowManager."""

import asyncio
from datetime import datetime, timezone
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from library_ai_executions.execution_recorder import ExecutionContext

from app.managers.workflow_manager import WorkflowManager


@pytest.fixture
def execution_context():
    """Create an ExecutionContext for testing."""
    return ExecutionContext(
        organization_id="org123",
        pipeline_name="denied_claims_remediation",
    )


@pytest.fixture
def workflow_manager():
    """Create a fresh WorkflowManager instance for each test."""
    # Reset the singleton
    WorkflowManager._instance = None
    WorkflowManager._initialized = False
    return WorkflowManager()


def test_execution_context_creation(execution_context):
    """Test ExecutionContext is created with correct attributes."""
    assert execution_context.organization_id == "org123"
    assert execution_context.pipeline_name == "denied_claims_remediation"
    assert execution_context.execution_id is None


def test_execution_context_with_execution_id():
    """Test ExecutionContext can be created with execution_id."""
    context = ExecutionContext(
        organization_id="org456",
        pipeline_name="test_pipeline",
        execution_id="exec789",
    )
    assert context.execution_id == "exec789"


@pytest.mark.asyncio
async def test_workflow_manager_singleton(workflow_manager):
    """Test that WorkflowManager follows singleton pattern."""
    manager2 = WorkflowManager()
    assert workflow_manager is manager2


@pytest.mark.asyncio
async def test_initialize_creates_services(workflow_manager):
    """Test initialize method creates service clients."""
    with patch("app.managers.workflow_manager.DataServiceClient") as mock_data, patch(
        "app.managers.workflow_manager.ConnectionsServiceClient"
    ) as mock_conn, patch("app.managers.workflow_manager.APIClient") as mock_api:

        mock_data_instance = AsyncMock()
        mock_conn_instance = AsyncMock()
        mock_api_instance = AsyncMock()

        mock_data.return_value = mock_data_instance
        mock_conn.return_value = mock_conn_instance
        mock_api.return_value = mock_api_instance

        await workflow_manager.initialize()

        assert workflow_manager.data_service == mock_data_instance
        assert workflow_manager.connections_service == mock_conn_instance
        assert workflow_manager.api_client == mock_api_instance


@pytest.mark.asyncio
async def test_cleanup_closes_services(workflow_manager):
    """Test cleanup method closes all services."""
    data_service_mock = AsyncMock()
    conn_service_mock = AsyncMock()
    api_client_mock = AsyncMock()

    workflow_manager.data_service = data_service_mock
    workflow_manager.connections_service = conn_service_mock
    workflow_manager.api_client = api_client_mock

    await workflow_manager.cleanup()

    data_service_mock.close.assert_awaited_once()
    conn_service_mock.close.assert_awaited_once()
    api_client_mock.close.assert_awaited_once()

    assert workflow_manager.data_service is None
    assert workflow_manager.connections_service is None
    assert workflow_manager.api_client is None


@pytest.mark.asyncio
async def test_parse_datetime_with_iso_format():
    """Test _parse_datetime with ISO format string."""
    manager = WorkflowManager()

    # ISO format with microseconds and Z
    result = manager._parse_datetime("2025-01-15T10:30:45.123456Z")
    assert result.year == 2025
    assert result.month == 1
    assert result.day == 15
    assert result.hour == 10
    assert result.minute == 30
    assert result.second == 45

    # ISO format with timezone offset
    result = manager._parse_datetime("2025-01-15T10:30:45+00:00")
    assert result.year == 2025
    assert result.month == 1


@pytest.mark.asyncio
async def test_parse_datetime_with_space_format():
    """Test _parse_datetime with space-separated format."""
    manager = WorkflowManager()

    result = manager._parse_datetime("2025-01-15 10:30:45")
    assert result.year == 2025
    assert result.month == 1
    assert result.day == 15
    assert result.hour == 10


@pytest.mark.asyncio
async def test_parse_datetime_empty_string():
    """Test _parse_datetime with empty string returns current time."""
    manager = WorkflowManager()

    before = datetime.now(timezone.utc)
    result = manager._parse_datetime("")
    after = datetime.now(timezone.utc)

    assert before <= result <= after


@pytest.mark.asyncio
async def test_should_skip_due_to_frequency_hourly():
    """Test frequency check for hourly frequency."""
    manager = WorkflowManager()

    # Same hour - should skip
    now = datetime.now(timezone.utc)
    same_hour = now.replace(minute=0, second=0, microsecond=0).isoformat()
    result = await manager._should_skip_due_to_frequency(same_hour, "hourly")
    assert result is True

    # Different hour - should not skip
    different_hour = now.replace(hour=(now.hour - 1) % 24).isoformat()
    result = await manager._should_skip_due_to_frequency(different_hour, "hourly")
    assert result is False


@pytest.mark.asyncio
async def test_should_skip_due_to_frequency_daily():
    """Test frequency check for daily frequency."""
    manager = WorkflowManager()

    # Same day - should skip
    now = datetime.now(timezone.utc)
    same_day = now.replace(hour=0, minute=0, second=0, microsecond=0).isoformat()
    result = await manager._should_skip_due_to_frequency(same_day, "daily")
    assert result is True


@pytest.mark.asyncio
async def test_should_skip_due_to_frequency_12_hours():
    """Test frequency check for 12-hour frequency."""
    manager = WorkflowManager()

    # Within last 12 hours - should skip
    now = datetime.now(timezone.utc)
    within_12h = now.replace(hour=(now.hour - 6) % 24).isoformat()
    result = await manager._should_skip_due_to_frequency(within_12h, "every 12 hours")
    assert result is True


@pytest.mark.asyncio
async def test_should_skip_due_to_frequency_unknown():
    """Test frequency check with unknown frequency."""
    manager = WorkflowManager()

    # Unknown frequency - should not skip
    now = datetime.now(timezone.utc)
    result = await manager._should_skip_due_to_frequency(now.isoformat(), "unknown")
    assert result is False


@pytest.mark.asyncio
async def test_test_connection_success(workflow_manager):
    """Test _test_connection with successful connection."""
    workflow_manager.connections_service = AsyncMock()
    workflow_manager.connections_service.test_connection = AsyncMock(
        return_value={"success": True, "message": "Connected"}
    )

    result = await workflow_manager._test_connection("org123", "conn123")

    assert result is True
    workflow_manager.connections_service.test_connection.assert_awaited_once_with(
        "org123", "conn123"
    )


@pytest.mark.asyncio
async def test_test_connection_failure(workflow_manager):
    """Test _test_connection with failed connection."""
    workflow_manager.connections_service = AsyncMock()
    workflow_manager.connections_service.test_connection = AsyncMock(
        return_value={"success": False}
    )

    result = await workflow_manager._test_connection("org123", "conn123")

    assert result is False


@pytest.mark.asyncio
async def test_update_last_processed(workflow_manager):
    """Test _update_last_processed updates timestamp."""
    workflow_manager.data_service = AsyncMock()
    workflow_manager.data_service.update_document = AsyncMock()

    await workflow_manager._update_last_processed("conn123", "org123")

    workflow_manager.data_service.update_document.assert_awaited_once()
    call_args = workflow_manager.data_service.update_document.await_args
    assert call_args[0][0] == "connections"
    assert call_args[0][1] == "conn123"
    assert "last_processed_at" in call_args[0][2]


@pytest.mark.asyncio
async def test_get_run_by_timestamp_low_claims(workflow_manager):
    """Test _get_run_by_timestamp with low claims count."""
    workflow_manager.data_service = AsyncMock()
    workflow_manager.data_service.search_docs = AsyncMock(
        return_value={"hits": {"total": {"value": 5}}}
    )

    result = await workflow_manager._get_run_by_timestamp("", "org123")

    assert result == "2025-06-01 00:00:00.000"


@pytest.mark.asyncio
async def test_get_run_by_timestamp_high_claims(workflow_manager):
    """Test _get_run_by_timestamp with high claims count."""
    workflow_manager.data_service = AsyncMock()
    workflow_manager.data_service.search_docs = AsyncMock(
        return_value={"hits": {"total": {"value": 20}}}
    )

    last_processed = "2025-01-15T10:30:45Z"
    result = await workflow_manager._get_run_by_timestamp(last_processed, "org123")

    assert "2025-01-15" in result


@pytest.mark.asyncio
async def test_trigger_haystack_pipeline_success(workflow_manager):
    """Test _trigger_haystack_pipeline with successful trigger."""
    workflow_manager.api_client = AsyncMock()
    workflow_manager.data_service = AsyncMock()
    mock_response = MagicMock()
    mock_response.status_code = 200
    workflow_manager.api_client.post = AsyncMock(return_value=mock_response)

    # Mock ExecutionRecorder
    with patch(
        "app.managers.workflow_manager.ExecutionRecorder"
    ) as mock_recorder_class:
        mock_recorder = AsyncMock()
        mock_recorder.start_execution = AsyncMock(return_value="exec123")
        mock_recorder.record_step_started = AsyncMock()
        mock_recorder_class.return_value = mock_recorder

        result = await workflow_manager._trigger_haystack_pipeline(
            "conn123", "org123", True, "2025-01-15 10:00:00.000"
        )

        assert result is True
        mock_recorder.start_execution.assert_awaited_once()
        mock_recorder.record_step_started.assert_awaited_once()
        workflow_manager.api_client.post.assert_awaited_once()


@pytest.mark.asyncio
async def test_trigger_haystack_pipeline_failure(workflow_manager):
    """Test _trigger_haystack_pipeline with failed trigger."""
    workflow_manager.api_client = AsyncMock()
    workflow_manager.data_service = AsyncMock()
    workflow_manager.api_client.post = AsyncMock(side_effect=Exception("API error"))

    with patch(
        "app.managers.workflow_manager.ExecutionRecorder"
    ) as mock_recorder_class:
        mock_recorder = AsyncMock()
        mock_recorder.start_execution = AsyncMock(return_value="exec123")
        mock_recorder.record_step_started = AsyncMock()
        mock_recorder_class.return_value = mock_recorder

        result = await workflow_manager._trigger_haystack_pipeline(
            "conn123", "org123", True, "2025-01-15 10:00:00.000"
        )

        assert result is False


@pytest.mark.asyncio
async def test_trigger_haystack_pipeline_execution_context(
    workflow_manager, execution_context
):
    """Test _trigger_haystack_pipeline passes ExecutionContext correctly."""
    workflow_manager.api_client = AsyncMock()
    workflow_manager.data_service = AsyncMock()
    mock_response = MagicMock()
    mock_response.status_code = 200
    workflow_manager.api_client.post = AsyncMock(return_value=mock_response)

    with patch(
        "app.managers.workflow_manager.ExecutionRecorder"
    ) as mock_recorder_class, patch(
        "app.managers.workflow_manager.ExecutionContext"
    ) as mock_context_class:
        mock_context_instance = MagicMock()
        mock_context_class.return_value = mock_context_instance

        mock_recorder = AsyncMock()
        mock_recorder.start_execution = AsyncMock(return_value="exec123")
        mock_recorder.record_step_started = AsyncMock()
        mock_recorder_class.return_value = mock_recorder

        await workflow_manager._trigger_haystack_pipeline(
            "conn123", "org123", True, "2025-01-15 10:00:00.000"
        )

        # Verify ExecutionContext was created with correct parameters
        mock_context_class.assert_called_once_with(
            organization_id="org123",
            pipeline_name="denied_claims_remediation",
        )

        # Verify ExecutionRecorder was created with context and data_client
        mock_recorder_class.assert_called_once_with(
            data_client=workflow_manager.data_service, context=mock_context_instance
        )


@pytest.mark.asyncio
async def test_trigger_haystack_pipeline_execution_id_in_request(workflow_manager):
    """Test _trigger_haystack_pipeline includes execution_id in request body."""
    workflow_manager.api_client = AsyncMock()
    workflow_manager.data_service = AsyncMock()
    mock_response = MagicMock()
    mock_response.status_code = 200
    workflow_manager.api_client.post = AsyncMock(return_value=mock_response)

    with patch(
        "app.managers.workflow_manager.ExecutionRecorder"
    ) as mock_recorder_class:
        mock_recorder = AsyncMock()
        test_execution_id = "exec_test_id_12345"
        mock_recorder.start_execution = AsyncMock(return_value=test_execution_id)
        mock_recorder.record_step_started = AsyncMock()
        mock_recorder_class.return_value = mock_recorder

        await workflow_manager._trigger_haystack_pipeline(
            "conn123", "org123", True, "2025-01-15 10:00:00.000"
        )

        # Verify the execution_id was included in the API request
        call_args = workflow_manager.api_client.post.call_args
        request_body = call_args.kwargs.get("data")
        assert request_body["execution_id"] == test_execution_id


@pytest.mark.asyncio
async def test_trigger_haystack_pipeline_step_recording(workflow_manager):
    """Test _trigger_haystack_pipeline records step with correct parameters."""
    workflow_manager.api_client = AsyncMock()
    workflow_manager.data_service = AsyncMock()
    mock_response = MagicMock()
    mock_response.status_code = 200
    workflow_manager.api_client.post = AsyncMock(return_value=mock_response)

    with patch(
        "app.managers.workflow_manager.ExecutionRecorder"
    ) as mock_recorder_class:
        mock_recorder = AsyncMock()
        mock_recorder.start_execution = AsyncMock(return_value="exec123")
        mock_recorder.record_step_started = AsyncMock()
        mock_recorder_class.return_value = mock_recorder

        await workflow_manager._trigger_haystack_pipeline(
            "conn123", "org123", False, "2025-01-15 10:00:00.000"
        )

        # Verify step_started was called with correct parameters
        mock_recorder.record_step_started.assert_awaited_once_with(
            step_name="trigger_haystack_pipeline",
            step_uuid="None",
            component_name="ExecutionService",
            execution_status="dispatched",
        )


@pytest.mark.asyncio
async def test_fetch_connections_success(workflow_manager):
    """Test _fetch_connections retrieves connections."""
    workflow_manager.data_service = AsyncMock()
    workflow_manager.data_service.search_docs = AsyncMock(
        return_value={
            "hits": {
                "hits": [
                    {
                        "_id": "org123",
                        "_source": {"connection_id": "conn123", "notes": False},
                    }
                ],
                "total": {"value": 1},
            }
        }
    )

    with patch.object(
        workflow_manager,
        "_get_connection_details",
        return_value={
            "frequency": "daily",
            "last_processed_at": "2025-01-15T10:30:45Z",
        },
    ):
        connections = await workflow_manager._fetch_connections()

    assert len(connections) == 1
    assert connections[0]["connection_id"] == "conn123"
    assert connections[0]["org_id"] == "org123"


@pytest.mark.asyncio
async def test_run_workflows_no_connections(workflow_manager):
    """Test run_workflows with no connections."""
    workflow_manager.data_service = AsyncMock()
    workflow_manager.connections_service = AsyncMock()
    workflow_manager.api_client = AsyncMock()
    workflow_manager.data_service.search_docs = AsyncMock(
        return_value={"hits": {"hits": [], "total": {"value": 0}}}
    )

    await workflow_manager.run_workflows()

    # Should complete without error


@pytest.mark.asyncio
async def test_run_workflows_with_connections(workflow_manager):
    """Test run_workflows processes connections."""
    workflow_manager.data_service = AsyncMock()
    workflow_manager.connections_service = AsyncMock()
    workflow_manager.api_client = AsyncMock()

    # Mock fetch_connections
    workflow_manager.data_service.search_docs = AsyncMock(
        return_value={
            "hits": {
                "hits": [
                    {
                        "_id": "org123",
                        "_source": {"connection_id": "conn123", "notes": False},
                    }
                ],
                "total": {"value": 1},
            }
        }
    )

    with patch.object(
        workflow_manager,
        "_fetch_connections",
        return_value=[
            {
                "org_id": "org123",
                "connection_id": "conn123",
                "is_notes": False,
                "frequency": "daily",
                "last_processed_at": "2025-01-15T10:30:45Z",
            }
        ],
    ), patch.object(workflow_manager, "_process_connection", return_value=True):

        await workflow_manager.run_workflows()

        # Should complete successfully


@pytest.mark.asyncio
async def test_get_connection_details_success(workflow_manager):
    """Test _get_connection_details retrieves connection data."""
    workflow_manager.data_service = AsyncMock()
    workflow_manager.data_service.search_docs = AsyncMock(
        return_value={
            "hits": {
                "hits": [
                    {
                        "_source": {
                            "frequency": "daily",
                            "last_processed_at": "2025-01-15T10:30:45Z",
                        }
                    }
                ]
            }
        }
    )

    result = await workflow_manager._get_connection_details("conn123")

    assert result["frequency"] == "daily"


@pytest.mark.asyncio
async def test_get_connection_details_not_found(workflow_manager):
    """Test _get_connection_details when connection not found."""
    workflow_manager.data_service = AsyncMock()
    workflow_manager.data_service.search_docs = AsyncMock(
        return_value={"hits": {"hits": []}}
    )

    result = await workflow_manager._get_connection_details("conn123")

    assert result == {}


@pytest.mark.asyncio
async def test_get_connection_details_error(workflow_manager):
    """Test _get_connection_details handles exceptions."""
    workflow_manager.data_service = AsyncMock()
    workflow_manager.data_service.search_docs = AsyncMock(
        side_effect=Exception("search error")
    )

    result = await workflow_manager._get_connection_details("conn123")

    assert result == {}


@pytest.mark.asyncio
async def test_process_connection_frequency_skip(workflow_manager):
    """Test _process_connection skips due to frequency."""
    workflow_manager.connections_service = AsyncMock()

    with patch.object(
        workflow_manager, "_should_skip_due_to_frequency", return_value=True
    ):
        result = await workflow_manager._process_connection(
            {
                "connection_id": "conn123",
                "org_id": "org123",
                "is_notes": False,
                "frequency": "daily",
                "last_processed_at": "2025-01-15T10:30:45Z",
            },
            asyncio.Semaphore(5),
        )

    assert result is False


@pytest.mark.asyncio
async def test_process_connection_connection_test_fails(workflow_manager):
    """Test _process_connection when connection test fails."""
    workflow_manager.connections_service = AsyncMock()

    with patch.object(
        workflow_manager, "_should_skip_due_to_frequency", return_value=False
    ), patch.object(workflow_manager, "_test_connection", return_value=False):
        result = await workflow_manager._process_connection(
            {
                "connection_id": "conn123",
                "org_id": "org123",
                "is_notes": False,
                "frequency": "daily",
                "last_processed_at": "2025-01-15T10:30:45Z",
            },
            asyncio.Semaphore(5),
        )

    assert result is False


@pytest.mark.asyncio
async def test_process_connection_success(workflow_manager):
    """Test _process_connection succeeds end-to-end."""
    workflow_manager.connections_service = AsyncMock()
    workflow_manager.data_service = AsyncMock()

    with patch.object(
        workflow_manager, "_should_skip_due_to_frequency", return_value=False
    ), patch.object(
        workflow_manager, "_test_connection", return_value=True
    ), patch.object(
        workflow_manager, "_update_last_processed", return_value=None
    ), patch.object(
        workflow_manager,
        "_get_run_by_timestamp",
        return_value="2025-01-15 10:00:00.000",
    ), patch.object(
        workflow_manager, "_trigger_haystack_pipeline", return_value=True
    ):
        result = await workflow_manager._process_connection(
            {
                "connection_id": "conn123",
                "org_id": "org123",
                "is_notes": False,
                "frequency": "daily",
                "last_processed_at": "2025-01-15T10:30:45Z",
            },
            asyncio.Semaphore(5),
        )

    assert result is True


@pytest.mark.asyncio
async def test_process_connection_haystack_fails(workflow_manager):
    """Test _process_connection when Haystack pipeline fails."""
    workflow_manager.connections_service = AsyncMock()
    workflow_manager.data_service = AsyncMock()

    with patch.object(
        workflow_manager, "_should_skip_due_to_frequency", return_value=False
    ), patch.object(
        workflow_manager, "_test_connection", return_value=True
    ), patch.object(
        workflow_manager, "_update_last_processed", return_value=None
    ), patch.object(
        workflow_manager,
        "_get_run_by_timestamp",
        return_value="2025-01-15 10:00:00.000",
    ), patch.object(
        workflow_manager, "_trigger_haystack_pipeline", return_value=False
    ):
        result = await workflow_manager._process_connection(
            {
                "connection_id": "conn123",
                "org_id": "org123",
                "is_notes": False,
                "frequency": "daily",
                "last_processed_at": "2025-01-15T10:30:45Z",
            },
            asyncio.Semaphore(5),
        )

    assert result is False


@pytest.mark.asyncio
async def test_process_connection_exception(workflow_manager):
    """Test _process_connection handles exceptions gracefully."""
    with patch.object(
        workflow_manager,
        "_should_skip_due_to_frequency",
        side_effect=Exception("error"),
    ):
        result = await workflow_manager._process_connection(
            {
                "connection_id": "conn123",
                "org_id": "org123",
                "is_notes": False,
                "frequency": "daily",
                "last_processed_at": "2025-01-15T10:30:45Z",
            },
            asyncio.Semaphore(5),
        )

    assert result is False


@pytest.mark.asyncio
async def test_parse_datetime_microseconds_truncation():
    """Test _parse_datetime handles microseconds correctly."""
    manager = WorkflowManager()

    # More than 6 digits should be truncated
    result = manager._parse_datetime("2025-01-15T10:30:45.1234567Z")
    assert result.microsecond == 123456


@pytest.mark.asyncio
async def test_fetch_connections_pagination(workflow_manager):
    """Test _fetch_connections handles pagination."""
    workflow_manager.data_service = AsyncMock()

    # First call returns 1000 results, second returns 500
    workflow_manager.data_service.search_docs = AsyncMock(
        side_effect=[
            {
                "hits": {
                    "hits": [
                        {
                            "_id": f"org{i}",
                            "_source": {"connection_id": f"conn{i}", "notes": False},
                        }
                        for i in range(1000)
                    ],
                    "total": {"value": 1500},
                }
            },
            {
                "hits": {
                    "hits": [
                        {
                            "_id": f"org{1000+i}",
                            "_source": {
                                "connection_id": f"conn{1000+i}",
                                "notes": False,
                            },
                        }
                        for i in range(500)
                    ],
                    "total": {"value": 1500},
                }
            },
        ]
    )

    with patch.object(
        workflow_manager,
        "_get_connection_details",
        return_value={
            "frequency": "daily",
            "last_processed_at": "2025-01-15T10:30:45Z",
        },
    ):
        connections = await workflow_manager._fetch_connections()

    assert len(connections) == 1500


@pytest.mark.asyncio
async def test_get_run_by_timestamp_error(workflow_manager):
    """Test _get_run_by_timestamp handles exceptions."""
    workflow_manager.data_service = AsyncMock()
    workflow_manager.data_service.search_docs = AsyncMock(
        side_effect=Exception("search error")
    )

    result = await workflow_manager._get_run_by_timestamp("", "org123")

    assert result == "2025-06-01 00:00:00.000"


@pytest.mark.asyncio
async def test_fetch_connections_skip_missing_connection_id(workflow_manager):
    """Test _fetch_connections skips entries with missing connection_id."""
    workflow_manager.data_service = AsyncMock()

    workflow_manager.data_service.search_docs = AsyncMock(
        return_value={
            "hits": {
                "hits": [
                    {
                        "_id": "org123",
                        "_source": {
                            "notes": False
                            # Missing connection_id
                        },
                    },
                    {
                        "_id": "org124",
                        "_source": {"connection_id": "conn124", "notes": False},
                    },
                ],
                "total": {"value": 2},
            }
        }
    )

    with patch.object(
        workflow_manager,
        "_get_connection_details",
        return_value={
            "frequency": "daily",
            "last_processed_at": "2025-01-15T10:30:45Z",
        },
    ):
        connections = await workflow_manager._fetch_connections()

    # Should only return 1 connection (the one with connection_id)
    assert len(connections) == 1
    assert connections[0]["connection_id"] == "conn124"


@pytest.mark.asyncio
async def test_run_workflows_error_handling(workflow_manager):
    """Test run_workflows handles errors during normal workflow execution."""
    workflow_manager.feature_flag_service = AsyncMock()
    workflow_manager.feature_flag_service.is_enabled = MagicMock(return_value=False)

    with patch.object(
        workflow_manager,
        "_run_normal_workflow",
        side_effect=Exception("workflow error"),
    ), pytest.raises(Exception, match="workflow error"):
        await workflow_manager.run_workflows()


# ============================================================================
# Tests for Unified Pipeline Feature Flag Functionality
# ============================================================================


@pytest.mark.asyncio
async def test_fetch_latest_organization_success(workflow_manager):
    """Test _fetch_latest_organization retrieves the latest organization."""
    workflow_manager.data_service = AsyncMock()
    workflow_manager.data_service.search_docs = AsyncMock(
        return_value={
            "hits": {
                "hits": [
                    {
                        "_id": "org_latest_id",
                        "_source": {
                            "connection_id": "conn_latest",
                            "notes": False,
                            "created_at": "2025-01-20T10:30:45Z",
                        },
                    }
                ]
            }
        }
    )

    result = await workflow_manager._fetch_latest_organization()

    assert result is not None
    assert result["org_id"] == "org_latest_id"
    assert result["connection_id"] == "conn_latest"
    assert result["is_notes"] is False


@pytest.mark.asyncio
async def test_fetch_latest_organization_not_found(workflow_manager):
    """Test _fetch_latest_organization returns None when no org found."""
    workflow_manager.data_service = AsyncMock()
    workflow_manager.data_service.search_docs = AsyncMock(
        return_value={"hits": {"hits": []}}
    )

    result = await workflow_manager._fetch_latest_organization()

    assert result is None


@pytest.mark.asyncio
async def test_fetch_latest_organization_error(workflow_manager):
    """Test _fetch_latest_organization handles exceptions."""
    workflow_manager.data_service = AsyncMock()
    workflow_manager.data_service.search_docs = AsyncMock(
        side_effect=Exception("search error")
    )

    result = await workflow_manager._fetch_latest_organization()

    assert result is None


@pytest.mark.asyncio
async def test_trigger_unified_pipeline_success(workflow_manager):
    """Test _trigger_unified_pipeline succeeds."""
    workflow_manager.api_client = AsyncMock()
    mock_response = MagicMock()
    mock_response.status_code = 200
    workflow_manager.api_client.post = AsyncMock(return_value=mock_response)

    result = await workflow_manager._trigger_unified_pipeline(
        org_id="org123",
        connection_id="conn123",
        is_notes=False,
    )

    assert result is True
    workflow_manager.api_client.post.assert_awaited_once()
    call_args = workflow_manager.api_client.post.call_args
    assert call_args[0][0] == "/api/v1/workflows/compute/unified_claim_process"


@pytest.mark.asyncio
async def test_trigger_unified_pipeline_request_body(workflow_manager):
    """Test _trigger_unified_pipeline sends correct request body."""
    from app.managers.workflow_manager import (
        UNIFIED_PIPELINE_CLAIM_ID,
        UNIFIED_PIPELINE_TRANS_ID,
    )

    workflow_manager.api_client = AsyncMock()
    mock_response = MagicMock()
    mock_response.status_code = 200
    workflow_manager.api_client.post = AsyncMock(return_value=mock_response)

    await workflow_manager._trigger_unified_pipeline(
        org_id="org123",
        connection_id="conn123",
        is_notes=True,
    )

    call_args = workflow_manager.api_client.post.call_args
    request_body = call_args.kwargs.get("data")

    assert request_body["claim_id"] == UNIFIED_PIPELINE_CLAIM_ID
    assert request_body["org_id"] == "org123"
    assert request_body["trans_id"] == UNIFIED_PIPELINE_TRANS_ID
    assert request_body["connection_id"] == "conn123"
    assert request_body["is_notes"] == "true"


@pytest.mark.asyncio
async def test_trigger_unified_pipeline_failure(workflow_manager):
    """Test _trigger_unified_pipeline handles failure."""
    workflow_manager.api_client = AsyncMock()
    workflow_manager.api_client.post = AsyncMock(side_effect=Exception("API error"))

    result = await workflow_manager._trigger_unified_pipeline(
        org_id="org123",
        connection_id="conn123",
        is_notes=False,
    )

    assert result is False


@pytest.mark.asyncio
async def test_run_workflows_unified_pipeline_enabled(workflow_manager):
    """Test run_workflows uses unified pipeline when flag is enabled."""
    workflow_manager.data_service = AsyncMock()
    workflow_manager.connections_service = AsyncMock()
    workflow_manager.api_client = AsyncMock()
    workflow_manager.feature_flag_service = AsyncMock()
    workflow_manager.feature_flag_service.is_enabled = MagicMock(return_value=True)

    # Mock the unified pipeline flow
    with patch.object(
        workflow_manager,
        "_run_unified_pipeline_workflow",
        return_value=None,
    ) as mock_unified:
        await workflow_manager.run_workflows()
        mock_unified.assert_awaited_once()


@pytest.mark.asyncio
async def test_run_workflows_normal_pipeline_disabled(workflow_manager):
    """Test run_workflows uses normal pipeline when flag is disabled."""
    workflow_manager.data_service = AsyncMock()
    workflow_manager.connections_service = AsyncMock()
    workflow_manager.api_client = AsyncMock()
    workflow_manager.feature_flag_service = AsyncMock()
    workflow_manager.feature_flag_service.is_enabled = MagicMock(return_value=False)

    # Mock the normal pipeline flow
    with patch.object(
        workflow_manager,
        "_run_normal_workflow",
        return_value=None,
    ) as mock_normal:
        await workflow_manager.run_workflows()
        mock_normal.assert_awaited_once()


@pytest.mark.asyncio
async def test_run_unified_pipeline_workflow_success(workflow_manager):
    """Test _run_unified_pipeline_workflow executes successfully."""
    latest_org = {
        "org_id": "org123",
        "connection_id": "conn123",
        "is_notes": False,
    }

    with patch.object(
        workflow_manager,
        "_fetch_latest_organization",
        return_value=latest_org,
    ), patch.object(
        workflow_manager,
        "_trigger_unified_pipeline",
        return_value=True,
    ) as mock_trigger:
        await workflow_manager._run_unified_pipeline_workflow()
        mock_trigger.assert_awaited_once_with(
            org_id="org123",
            connection_id="conn123",
            is_notes=False,
        )


@pytest.mark.asyncio
async def test_run_unified_pipeline_workflow_no_org(workflow_manager):
    """Test _run_unified_pipeline_workflow handles no organization found."""
    with patch.object(
        workflow_manager,
        "_fetch_latest_organization",
        return_value=None,
    ), patch.object(
        workflow_manager,
        "_trigger_unified_pipeline",
    ) as mock_trigger:
        await workflow_manager._run_unified_pipeline_workflow()
        # Should not call trigger if no org found
        mock_trigger.assert_not_awaited()


@pytest.mark.asyncio
async def test_run_unified_pipeline_workflow_trigger_fails(workflow_manager):
    """Test _run_unified_pipeline_workflow when unified pipeline trigger fails."""
    latest_org = {
        "org_id": "org123",
        "connection_id": "conn123",
        "is_notes": False,
    }

    with patch.object(
        workflow_manager,
        "_fetch_latest_organization",
        return_value=latest_org,
    ), patch.object(
        workflow_manager,
        "_trigger_unified_pipeline",
        return_value=False,
    ):
        await workflow_manager._run_unified_pipeline_workflow()
        # Should complete without raising (just logs error)


@pytest.mark.asyncio
async def test_run_unified_pipeline_skips_when_pipeline_running(workflow_manager):
    """Test _run_unified_pipeline_workflow skips when pipeline already running."""
    latest_org = {
        "org_id": "org123",
        "connection_id": "conn123",
        "is_notes": False,
    }

    with patch.object(
        workflow_manager,
        "_fetch_latest_organization",
        return_value=latest_org,
    ), patch.object(
        workflow_manager,
        "_is_pipeline_running_for_org",
        return_value=True,
    ) as mock_is_running, patch.object(
        workflow_manager,
        "_trigger_unified_pipeline",
    ) as mock_trigger:
        await workflow_manager._run_unified_pipeline_workflow()

        # Check should be called
        mock_is_running.assert_awaited_once_with("org123")
        # Trigger should not be called
        mock_trigger.assert_not_awaited()


@pytest.mark.asyncio
async def test_run_unified_pipeline_proceeds_when_pipeline_not_running(
    workflow_manager,
):
    """Test _run_unified_pipeline_workflow proceeds when pipeline not running."""
    latest_org = {
        "org_id": "org123",
        "connection_id": "conn123",
        "is_notes": False,
    }

    with patch.object(
        workflow_manager,
        "_fetch_latest_organization",
        return_value=latest_org,
    ), patch.object(
        workflow_manager,
        "_is_pipeline_running_for_org",
        return_value=False,
    ), patch.object(
        workflow_manager,
        "_trigger_unified_pipeline",
        return_value=True,
    ) as mock_trigger:
        await workflow_manager._run_unified_pipeline_workflow()

        # Trigger should be called
        mock_trigger.assert_awaited_once()


@pytest.mark.asyncio
async def test_run_normal_workflow_with_connections(workflow_manager):
    """Test _run_normal_workflow processes connections normally."""
    workflow_manager.data_service = AsyncMock()

    connections = [
        {
            "org_id": "org123",
            "connection_id": "conn123",
            "is_notes": False,
            "frequency": "daily",
            "last_processed_at": "2025-01-15T10:30:45Z",
        }
    ]

    with patch.object(
        workflow_manager,
        "_fetch_connections",
        return_value=connections,
    ), patch.object(
        workflow_manager,
        "_process_connection",
        return_value=True,
    ) as mock_process:
        await workflow_manager._run_normal_workflow()
        assert mock_process.call_count == 1


@pytest.mark.asyncio
async def test_run_normal_workflow_no_connections(workflow_manager):
    """Test _run_normal_workflow handles no connections."""
    with patch.object(
        workflow_manager,
        "_fetch_connections",
        return_value=[],
    ), patch.object(
        workflow_manager,
        "_process_connection",
    ) as mock_process:
        await workflow_manager._run_normal_workflow()
        mock_process.assert_not_awaited()


@pytest.mark.asyncio
async def test_feature_flag_service_initialization(workflow_manager):
    """Test feature flag service is initialized in initialize()."""
    with patch("app.managers.workflow_manager.FeatureFlagService") as mock_ffs_class:
        mock_ffs_instance = MagicMock()
        mock_ffs_class.return_value = mock_ffs_instance

        await workflow_manager.initialize()

        mock_ffs_class.assert_called_once()
        assert workflow_manager.feature_flag_service == mock_ffs_instance


@pytest.mark.asyncio
async def test_feature_flag_checked_with_correct_parameters(workflow_manager):
    """Test feature flag is checked with correct parameters."""
    from app.managers.workflow_manager import UNIFIED_PIPELINE_FLAG

    workflow_manager.feature_flag_service = AsyncMock()
    workflow_manager.feature_flag_service.is_enabled = MagicMock(return_value=False)

    with patch.object(
        workflow_manager,
        "_run_normal_workflow",
        return_value=None,
    ):
        await workflow_manager.run_workflows()

        workflow_manager.feature_flag_service.is_enabled.assert_called_once()
        call_args = workflow_manager.feature_flag_service.is_enabled.call_args
        assert call_args[0][0] == UNIFIED_PIPELINE_FLAG
        assert call_args.kwargs.get("default") is False
        assert call_args.kwargs.get("service_name") == "service-ai-executor"


# Tests for pipeline running check feature


@pytest.mark.asyncio
async def test_is_pipeline_running_for_org_with_started_status(workflow_manager):
    """Test _is_pipeline_running_for_org returns True for 'started' status."""
    workflow_manager.data_service = AsyncMock()

    # Mock response with running execution (status: started)
    mock_response = {
        "hits": {
            "hits": [
                {
                    "_id": "exec123",
                    "_source": {
                        "organization_id": "org123",
                        "status": "started",
                        "start_time": "2026-02-05T19:31:43.680857Z",
                    },
                }
            ]
        }
    }
    workflow_manager.data_service.search_docs = AsyncMock(return_value=mock_response)

    result = await workflow_manager._is_pipeline_running_for_org("org123")

    assert result is True
    workflow_manager.data_service.search_docs.assert_awaited_once_with(
        "executions",
        {
            "query": {"term": {"organization_id.keyword": "org123"}},
            "sort": [{"start_time": {"order": "desc"}}],
            "size": 1,
        },
    )


@pytest.mark.asyncio
async def test_is_pipeline_running_for_org_with_dispatched_status(workflow_manager):
    """Test _is_pipeline_running_for_org returns True for 'dispatched' status."""
    workflow_manager.data_service = AsyncMock()

    # Mock response with running execution (status: dispatched)
    mock_response = {
        "hits": {
            "hits": [
                {
                    "_id": "exec456",
                    "_source": {
                        "organization_id": "org123",
                        "status": "dispatched",
                        "start_time": "2026-02-05T19:31:43.680857Z",
                    },
                }
            ]
        }
    }
    workflow_manager.data_service.search_docs = AsyncMock(return_value=mock_response)

    result = await workflow_manager._is_pipeline_running_for_org("org123")

    assert result is True


@pytest.mark.asyncio
async def test_is_pipeline_running_for_org_with_completed_status(workflow_manager):
    """Test _is_pipeline_running_for_org returns False for completed status."""
    workflow_manager.data_service = AsyncMock()

    # Mock response with completed execution (status: success)
    mock_response = {
        "hits": {
            "hits": [
                {
                    "_id": "exec789",
                    "_source": {
                        "organization_id": "org123",
                        "status": "success",
                        "start_time": "2026-02-05T19:31:43.680857Z",
                        "end_time": "2026-02-05T19:45:00.000000Z",
                    },
                }
            ]
        }
    }
    workflow_manager.data_service.search_docs = AsyncMock(return_value=mock_response)

    result = await workflow_manager._is_pipeline_running_for_org("org123")

    assert result is False


@pytest.mark.asyncio
async def test_is_pipeline_running_for_org_not_running(workflow_manager):
    """Test _is_pipeline_running_for_org returns False when no execution exists."""
    workflow_manager.data_service = AsyncMock()

    # Mock response with no hits
    mock_response = {"hits": {"hits": []}}
    workflow_manager.data_service.search_docs = AsyncMock(return_value=mock_response)

    result = await workflow_manager._is_pipeline_running_for_org("org123")

    assert result is False


@pytest.mark.asyncio
async def test_is_pipeline_running_for_org_gets_latest_execution(workflow_manager):
    """Test _is_pipeline_running_for_org gets latest execution by start_time."""
    workflow_manager.data_service = AsyncMock()

    # Mock response with multiple executions (should only check the latest one)
    # The sort should ensure we only get the most recent
    mock_response = {
        "hits": {
            "hits": [
                {
                    "_id": "latest_exec",
                    "_source": {
                        "organization_id": "org123",
                        "status": "success",  # Latest is completed
                        "start_time": "2026-02-06T10:00:00.000000Z",
                    },
                }
            ]
        }
    }
    workflow_manager.data_service.search_docs = AsyncMock(return_value=mock_response)

    result = await workflow_manager._is_pipeline_running_for_org("org123")

    assert result is False
    # Verify sort is descending by start_time
    call_args = workflow_manager.data_service.search_docs.call_args
    assert call_args[0][1]["sort"] == [{"start_time": {"order": "desc"}}]


@pytest.mark.asyncio
async def test_is_pipeline_running_for_org_error_handling(workflow_manager):
    """Test _is_pipeline_running_for_org returns False on error."""
    workflow_manager.data_service = AsyncMock()
    workflow_manager.data_service.search_docs = AsyncMock(
        side_effect=Exception("Search error")
    )

    result = await workflow_manager._is_pipeline_running_for_org("org123")

    assert result is False


@pytest.mark.asyncio
async def test_run_normal_workflow_filters_orgs_with_running_pipelines(
    workflow_manager,
):
    """Test _run_normal_workflow filters out orgs with running pipelines."""
    workflow_manager.data_service = AsyncMock()
    workflow_manager.connections_service = AsyncMock()
    workflow_manager.api_client = AsyncMock()

    org1_id = "org_running"
    org2_id = "org_ready"

    connections = [
        {
            "org_id": org1_id,
            "connection_id": "conn1",
            "is_notes": False,
            "frequency": "daily",
            "last_processed_at": "2025-06-01T10:00:00.000Z",
        },
        {
            "org_id": org2_id,
            "connection_id": "conn2",
            "is_notes": False,
            "frequency": "daily",
            "last_processed_at": "2025-06-01T10:00:00.000Z",
        },
    ]

    with patch.object(
        workflow_manager,
        "_fetch_connections",
        return_value=connections,
    ), patch.object(
        workflow_manager,
        "_is_pipeline_running_for_org",
        side_effect=lambda org_id: org_id == org1_id,  # org1 has running pipeline
    ), patch.object(
        workflow_manager,
        "_process_connection",
        return_value=True,
    ) as mock_process:
        await workflow_manager._run_normal_workflow()

        # Only org2 connection should be processed
        mock_process.assert_called_once()
        called_connection = mock_process.call_args[0][0]
        assert called_connection["org_id"] == org2_id


@pytest.mark.asyncio
async def test_run_normal_workflow_with_all_orgs_running(workflow_manager):
    """Test _run_normal_workflow skips all when all orgs have running pipelines."""
    workflow_manager.data_service = AsyncMock()
    workflow_manager.connections_service = AsyncMock()

    connections = [
        {
            "org_id": "org1",
            "connection_id": "conn1",
            "is_notes": False,
            "frequency": "daily",
            "last_processed_at": "2025-06-01T10:00:00.000Z",
        },
        {
            "org_id": "org2",
            "connection_id": "conn2",
            "is_notes": False,
            "frequency": "daily",
            "last_processed_at": "2025-06-01T10:00:00.000Z",
        },
    ]

    with patch.object(
        workflow_manager,
        "_fetch_connections",
        return_value=connections,
    ), patch.object(
        workflow_manager,
        "_is_pipeline_running_for_org",
        return_value=True,  # All orgs have running pipelines
    ), patch.object(
        workflow_manager,
        "_process_connection",
        return_value=True,
    ) as mock_process:
        await workflow_manager._run_normal_workflow()

        # No connections should be processed
        mock_process.assert_not_called()


@pytest.mark.asyncio
async def test_process_connection_frequency_check_first(workflow_manager):
    """Test frequency check runs first in _process_connection."""
    workflow_manager.api_client = AsyncMock()

    # Mock pipeline not running
    with patch.object(
        workflow_manager,
        "_should_skip_due_to_frequency",
        return_value=False,
    ), patch.object(
        workflow_manager,
        "_is_pipeline_running_for_org",
        return_value=False,
    ), patch.object(
        workflow_manager,
        "_test_connection",
        return_value=True,
    ), patch.object(
        workflow_manager,
        "_get_run_by_timestamp",
        return_value="2025-06-01 00:00:00.000",
    ), patch.object(
        workflow_manager,
        "_trigger_haystack_pipeline",
        return_value=True,
    ) as mock_trigger, patch.object(
        workflow_manager,
        "_update_last_processed",
        return_value=None,
    ):
        connection = {
            "connection_id": "conn123",
            "org_id": "org123",
            "is_notes": False,
            "frequency": "daily",
            "last_processed_at": "2025-06-01T10:00:00.000Z",
        }

        semaphore = asyncio.Semaphore()
        result = await workflow_manager._process_connection(connection, semaphore)

        assert result is True
        mock_trigger.assert_awaited_once()


@pytest.mark.asyncio
async def test_run_normal_workflow_pre_check_before_frequency(workflow_manager):
    """Test _run_normal_workflow does org pre-check before frequency check."""
    workflow_manager.data_service = AsyncMock()
    workflow_manager.connections_service = AsyncMock()

    check_order = []

    async def mock_is_running(*args, **kwargs):
        check_order.append("pipeline_running_check")
        return False

    async def mock_frequency_check(*args, **kwargs):
        check_order.append("frequency_check")
        return False

    connections = [
        {
            "org_id": "org123",
            "connection_id": "conn123",
            "is_notes": False,
            "frequency": "daily",
            "last_processed_at": "2025-06-01T10:00:00.000Z",
        },
    ]

    with patch.object(
        workflow_manager,
        "_fetch_connections",
        return_value=connections,
    ), patch.object(
        workflow_manager,
        "_is_pipeline_running_for_org",
        side_effect=mock_is_running,
    ), patch.object(
        workflow_manager,
        "_should_skip_due_to_frequency",
        side_effect=mock_frequency_check,
    ), patch.object(
        workflow_manager,
        "_process_connection",
        return_value=True,
    ):
        await workflow_manager._run_normal_workflow()

        # Pipeline check should be first (at org level)
        assert check_order == ["pipeline_running_check"]

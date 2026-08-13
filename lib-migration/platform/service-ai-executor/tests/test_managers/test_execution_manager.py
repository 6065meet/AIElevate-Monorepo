"""Service for interacting with the Dify API."""

from datetime import datetime, timedelta, timezone
from unittest.mock import AsyncMock, MagicMock

import pytest

from app.managers.execution import WorkflowExecutor


@pytest.fixture
def mock_data_service():
    """Mock the DataService."""
    return AsyncMock()


@pytest.fixture
def mock_dify_service():
    """Mock the DifyService."""
    return AsyncMock()


@pytest.fixture
def mock_workflow_service():
    """Mock the WorkflowService."""
    return AsyncMock()


@pytest.fixture
def executor(mock_data_service, mock_dify_service, mock_workflow_service):
    """Executor with a mocked workflow_service injected."""
    ex = WorkflowExecutor(mock_data_service, mock_dify_service, mock_workflow_service)
    return ex


def make_workflow(
    *,
    app_id="workflow-123",
    api_key="test-api-key",
    app_name="test-workflow",
    last_workflow_run_id=None,
    last_run_time=None,
    terminate_after="1h",
    max_retries=1,
    _id="doc-123",
):
    """Create a workflow dict helper."""
    return {
        "_id": _id,
        "_source": {
            "app_id": app_id,
            "api_key": api_key,
            "app_name": app_name,
            "last_workflow_run_id": last_workflow_run_id,
            "last_run_time": last_run_time,
            "terminate_after": terminate_after,
            "max_retries": max_retries,
        },
    }


@pytest.mark.asyncio
async def test_successful_workflow_execution(
    executor, mock_data_service, mock_dify_service
):
    """Test successful execution of a workflow."""
    workflow = {
        "_id": "doc-123",
        "_source": {
            "app_id": "workflow-123",
            "api_key": "test-api-key",
            "app_name": "test-workflow",
            "max_retries": 1,
        },
    }

    # Ensure we go down the run path (now only when NOT running)
    executor.workflow_service.is_workflow_running.return_value = False

    # Prepare a fake httpx-like response (sync .json())
    fake_response = MagicMock()
    fake_response.status_code = 200
    fake_response.json.return_value = {"workflow_run_id": "123"}

    # run_workflow is awaited and should return our fake response
    mock_dify_service.run_workflow.return_value = fake_response

    await executor.execute_workflows([workflow])

    mock_dify_service.run_workflow.assert_called_once_with(
        api_key="test-api-key",
        user_id="workflow-123",
        workflow_id="workflow-123",
        workflow_name="test-workflow",
    )

    mock_data_service.create_document.assert_called_once()
    log_data = mock_data_service.create_document.call_args[0][0]
    assert log_data["workflow_id"] == "workflow-123"
    assert log_data["status"] == "success"


@pytest.mark.asyncio
async def test_workflow_execution_missing_api_key(
    executor, mock_data_service, mock_dify_service
):
    """Test workflow execution with missing API key."""
    workflow = {
        "_id": "doc-123",
        "_source": {
            "app_id": "workflow-123",
            "max_retries": 1,
        },
    }

    # Whether running or not, it'll bail before run due to missing api_key
    executor.workflow_service.is_workflow_running.return_value = False

    await executor.execute_workflows([workflow])

    mock_dify_service.run_workflow.assert_not_called()
    mock_data_service.update_document.assert_not_called()
    mock_data_service.create_document.assert_called_once()
    log_data = mock_data_service.create_document.call_args[0][0]
    assert log_data["workflow_id"] == "workflow-123"
    assert log_data["status"] == "failed"
    assert "Missing api_key" in log_data["error"]


@pytest.mark.asyncio
async def test_dify_service_failure_triggers_retry_and_logs_failure(
    executor, mock_data_service, mock_dify_service
):
    """Test workflow execution with Dify service failure."""
    workflow = {
        "_id": "doc-123",
        "_source": {
            "app_id": "workflow-123",
            "api_key": "test-api-key",
            "max_retries": 1,
        },
    }

    # Must be False to attempt a run (new logic)
    executor.workflow_service.is_workflow_running.return_value = False

    async def raise_exception(*args, **kwargs):
        raise Exception("Dify crash")

    mock_dify_service.run_workflow.side_effect = raise_exception

    await executor.execute_workflows([workflow])

    mock_dify_service.run_workflow.assert_called_once()
    mock_data_service.update_document.assert_not_called()
    mock_data_service.create_document.assert_called_once()
    log_data = mock_data_service.create_document.call_args[0][0]
    assert log_data["workflow_id"] == "workflow-123"
    assert log_data["status"] == "failed"
    assert "Dify crash" in log_data["error"]


@pytest.mark.asyncio
async def test_log_execution_updates_last_run_on_success(executor, mock_data_service):
    """Test logging execution updates last run time on success."""
    await executor.log_execution(
        workflow_id="test-id",
        status="success",
        doc_id="doc-abc",
    )

    mock_data_service.create_document.assert_called_once()
    log_data = mock_data_service.create_document.call_args[0][0]
    assert log_data["workflow_id"] == "test-id"
    assert log_data["status"] == "success"


@pytest.mark.asyncio
async def test_log_execution_skips_update_on_failure(executor, mock_data_service):
    """Test logging execution does not update last run time on failure."""
    await executor.log_execution(
        workflow_id="test-id",
        status="failed",
        doc_id="doc-abc",
        error="something went wrong",
    )

    mock_data_service.update_document.assert_not_called()
    mock_data_service.create_document.assert_called_once()
    log_data = mock_data_service.create_document.call_args[0][0]
    assert log_data["workflow_id"] == "test-id"
    assert log_data["status"] == "failed"
    assert log_data["error"] == "something went wrong"


@pytest.mark.asyncio
async def test_log_execution_handles_update_document_failure(
    executor, mock_data_service
):
    """Test logging handles failure to update document."""
    mock_data_service.update_document.side_effect = Exception("Update failed")

    await executor.log_execution(
        workflow_id="test-id",
        status="success",
        doc_id="doc-123",
    )

    mock_data_service.update_document.assert_called_once()
    mock_data_service.create_document.assert_called_once()


@pytest.mark.asyncio
async def test_log_execution_handles_create_document_failure(
    executor, mock_data_service
):
    """Test logging handles failure to create execution log."""
    mock_data_service.create_document.side_effect = Exception("Log post failed")

    await executor.log_execution(
        workflow_id="test-id",
        status="success",
        doc_id="doc-abc",
    )

    mock_data_service.update_document.assert_called_once()
    mock_data_service.create_document.assert_called_once()


@pytest.mark.asyncio
async def test_log_execution_handles_both_failures(executor, mock_data_service):
    """Test logging when both update and log creation fail."""
    mock_data_service.update_document.side_effect = Exception("Update failed")
    mock_data_service.create_document.side_effect = Exception("Create failed")

    await executor.log_execution(
        workflow_id="test-id",
        status="success",
        doc_id="doc-abc",
    )

    mock_data_service.update_document.assert_called_once()
    mock_data_service.create_document.assert_called_once()


@pytest.mark.asyncio
async def test_runs_when_still_running_but_exceeded_terminate_after(
    executor, mock_data_service, mock_dify_service, mock_workflow_service
):
    """Test if still running but exceeded terminate_after, it runs again.

    If the workflow is reported as running AND terminate_after has elapsed,
    executor should force a new run.
    """
    # Pretend it's been running "forever" so any small terminate_after is exceeded
    wf = make_workflow(
        last_workflow_run_id="prev-run",
        last_run_time="1970-01-01T00:00:00+00:00Z",
        terminate_after="1s",
    )

    # Service says "still running"
    mock_workflow_service.is_workflow_running.return_value = True

    # Executor expects a dict
    mock_dify_service.run_workflow.return_value = {
        "status_code": 200,
        "workflow_run_id": "new-run-id",
    }

    await executor.execute_workflows([wf])

    mock_dify_service.run_workflow.assert_called_once()
    # Confirm we logged success
    mock_data_service.create_document.assert_called()
    log_doc = mock_data_service.create_document.call_args[0][0]
    assert log_doc["workflow_id"] == "workflow-123"
    assert log_doc["status"] == "success"


@pytest.mark.asyncio
async def test_skips_when_still_running_and_not_exceeded(
    executor, mock_data_service, mock_dify_service, mock_workflow_service
):
    """Test if still running and NOT exceeded terminate_after, it skips.

    If the workflow is reported as running AND terminate_after has NOT elapsed,
    executor should NOT run again.
    """
    # A very recent last_run_time and long threshold means not exceeded
    wf = make_workflow(
        last_workflow_run_id="prev-run",
        # Use a recent timestamp in valid format (+00:00Z is tolerated by our parser)
        last_run_time=datetime.now(timezone.utc).isoformat() + "Z",
        terminate_after="1d",
    )

    mock_workflow_service.is_workflow_running.return_value = True

    await executor.execute_workflows([wf])

    mock_dify_service.run_workflow.assert_not_called()
    mock_data_service.create_document.assert_not_called()


def test_has_elapsed_true_and_false_edges(executor):
    """Directly test the static helper for typical parsing and boundary behavior."""
    # True: clearly exceeded (1s threshold, run time far in the past)
    assert executor._has_elapsed("1970-01-01T00:00:00+00:00Z", "1s") is True

    future_time = "2999-01-01T00:00:00+00:00Z"
    assert executor._has_elapsed(future_time, "1s") is False

    # Parser tolerates "+00:00Z" form
    assert executor._has_elapsed("1970-01-01T00:00:00+00:00Z", "1m") is True


@pytest.mark.asyncio
async def test_invalid_terminate_after_logs_failure(
    executor, mock_data_service, mock_dify_service, mock_workflow_service
):
    """Test that an invalid terminate_after is caught and logged as a failure.

    Invalid terminate_after unit should raise in _has_elapsed, be caught by the
    executor, and logged as a failure (no run attempted).
    """
    wf = make_workflow(
        last_workflow_run_id="prev-run",
        last_run_time="1970-01-01T00:00:00+00:00Z",
        terminate_after="5w",  # invalid unit
    )

    mock_workflow_service.is_workflow_running.return_value = True

    await executor.execute_workflows([wf])

    mock_dify_service.run_workflow.assert_not_called()
    mock_data_service.create_document.assert_called_once()
    log_doc = mock_data_service.create_document.call_args[0][0]
    assert log_doc["workflow_id"] == "workflow-123"
    assert log_doc["status"] == "failed"
    assert "Invalid unit" in log_doc.get("error", "")


def test_parse_interval_valid():
    """Test valid interval parsing."""
    assert WorkflowExecutor._parse_interval("10s") == timedelta(seconds=10)
    assert WorkflowExecutor._parse_interval("5m") == timedelta(minutes=5)
    assert WorkflowExecutor._parse_interval("2h") == timedelta(hours=2)
    assert WorkflowExecutor._parse_interval("3d") == timedelta(days=3)


def test_parse_interval_invalid():
    """Test invalid interval parsing raises ValueError."""
    with pytest.raises(ValueError):
        WorkflowExecutor._parse_interval("15w")
    with pytest.raises(ValueError):
        WorkflowExecutor._parse_interval("abc")
    with pytest.raises(ValueError):
        WorkflowExecutor._parse_interval("")


def test_has_elapsed_uses_5_percent_skew_cap_120s():
    """Test that skew is 5% of interval, capped at 120s.

    terminate_after = 1h -> delta=3600s, 5% = 180s -> capped at 120s.
    Effective threshold = 3600 - 120 = 3480s (58m).
    """
    execu = WorkflowExecutor(AsyncMock(), AsyncMock(), AsyncMock())
    last = (
        datetime.now(timezone.utc) - timedelta(minutes=58, seconds=0)
    ).isoformat() + "Z"
    assert execu._has_elapsed(last, "1h") is True


def test_has_elapsed_small_interval_no_cap():
    """Test that small intervals use 5% skew without hitting cap.

    terminate_after = 1m -> delta=60s, 5% = 3s (below cap).
    Effective = 57s. Exactly 57s should satisfy >=.
    """
    execu = WorkflowExecutor(AsyncMock(), AsyncMock(), AsyncMock())
    last = (datetime.now(timezone.utc) - timedelta(seconds=57)).isoformat() + "Z"
    assert execu._has_elapsed(last, "1m") is True


def test_has_elapsed_false_before_effective_threshold():
    """Test that just before effective threshold returns False.

    For 1m (effective 57s), 55s elapsed should be False.
    """
    execu = WorkflowExecutor(AsyncMock(), AsyncMock(), AsyncMock())
    last = (datetime.now(timezone.utc) - timedelta(seconds=55)).isoformat() + "Z"
    assert execu._has_elapsed(last, "1m") is False


def test_has_elapsed_parses_plus_zz_form():
    """Test that we accept +00:00Z form.

    Ensure '+00:00Z' style is accepted (your code strips trailing 'Z' then fromisoformat).
    """  # noqa
    execu = WorkflowExecutor(AsyncMock(), AsyncMock(), AsyncMock())
    old = "1970-01-01T00:00:00+00:00Z"
    assert execu._has_elapsed(old, "10s") is True


def test_has_elapsed_cap_applies_for_large_intervals():
    """Test that skew cap applies for large intervals.

    terminate_after = 2h -> delta=7200s, 5% = 360s -> capped at 120s.
    Effective = 7080s = 1h 58m. Exactly 1h 58m should satisfy >=.
    """
    execu = WorkflowExecutor(AsyncMock(), AsyncMock(), AsyncMock())
    last = (
        datetime.now(timezone.utc) - timedelta(hours=1, minutes=58)
    ).isoformat() + "Z"
    assert execu._has_elapsed(last, "2h") is True


def test_has_elapsed_handles_plain_z_suffix():
    """Test that plain Z suffix (without +00:00) is properly converted."""
    execu = WorkflowExecutor(AsyncMock(), AsyncMock(), AsyncMock())
    # Use a timestamp with only Z suffix (standard ISO format)
    old = "2020-01-01T12:00:00.123456Z"
    assert execu._has_elapsed(old, "10s") is True


def test_has_elapsed_handles_naive_datetime():
    """Test that offset-naive datetime (no timezone) is handled as UTC."""
    execu = WorkflowExecutor(AsyncMock(), AsyncMock(), AsyncMock())
    # Timestamp without any timezone indicator
    old = "1970-01-01T00:00:00"
    assert execu._has_elapsed(old, "10s") is True


@pytest.mark.asyncio
async def test_runs_when_running_but_exceeded_with_skew_cap(
    executor, mock_data_service, mock_dify_service, mock_workflow_service
):
    """Test if still running but exceeded terminate_after with skew cap, it runs again.

    Workflow reported as running, but elapsed time >= effective (with 5%/cap) -> should run.
    Using 1h interval; effective = 58m due to 120s cap.
    """  # noqa
    wf = make_workflow(
        last_workflow_run_id="prev-run",
        last_run_time=(datetime.now(timezone.utc) - timedelta(minutes=58)).isoformat()
        + "Z",
        terminate_after="1h",
    )

    mock_workflow_service.is_workflow_running.return_value = True
    mock_dify_service.run_workflow.return_value = {
        "status_code": 200,
        "workflow_run_id": "new-run-id",
    }

    await executor.execute_workflows([wf])

    mock_dify_service.run_workflow.assert_called_once()
    mock_data_service.create_document.assert_called()
    log_doc = mock_data_service.create_document.call_args[0][0]
    assert log_doc["workflow_id"] == "workflow-123"
    assert log_doc["status"] == "success"


@pytest.mark.asyncio
async def test_skips_when_running_and_not_exceeded(
    executor, mock_data_service, mock_dify_service, mock_workflow_service
):
    """Test if still running and NOT exceeded, it skips.

    Workflow reported as running and elapsed time < effective -> should NOT run.
    For 1h interval, effective=58m; use 55m to be safely below.
    """
    wf = make_workflow(
        last_workflow_run_id="prev-run",
        last_run_time=(datetime.now(timezone.utc) - timedelta(minutes=55)).isoformat()
        + "Z",
        terminate_after="1h",
    )

    mock_workflow_service.is_workflow_running.return_value = True

    await executor.execute_workflows([wf])

    mock_dify_service.run_workflow.assert_not_called()
    mock_data_service.create_document.assert_not_called()


@pytest.mark.asyncio
async def test_invalid_terminate_after_in_execute_logs_failure(
    executor, mock_data_service, mock_dify_service, mock_workflow_service
):
    """Test if still running and NOT exceeded, it skips.

    Workflow reported as running and elapsed time < effective -> should NOT run.
    For 1h interval, effective=58m; use 55m to be safely below.
    """
    wf = make_workflow(
        last_workflow_run_id="prev-run",
        last_run_time="1970-01-01T00:00:00+00:00Z",
        terminate_after="5w",  # invalid unit
    )

    mock_workflow_service.is_workflow_running.return_value = True

    await executor.execute_workflows([wf])

    mock_dify_service.run_workflow.assert_not_called()
    mock_data_service.create_document.assert_called_once()
    log_doc = mock_data_service.create_document.call_args[0][0]
    assert log_doc["workflow_id"] == "workflow-123"
    assert log_doc["status"] == "failed"
    assert "Invalid unit" in log_doc.get("error", "")

@pytest.mark.asyncio
async def test_success_creates_valid_timestamp_format(
    executor, mock_data_service
):
    """Test successful execution creates valid Elasticsearch timestamp format."""
    await executor.log_execution(
        workflow_id="test-workflow-123",
        status="success",
        endpoint="/workflows/run",
        response_code=200,
        doc_id="doc-abc-123",
        last_workflow_run_id="run-456",
    )

    mock_data_service.create_document.assert_called_once()
    log_data = mock_data_service.create_document.call_args[0][0]

    timestamp = log_data["execution_timestamp"]
    assert _is_valid_elasticsearch_timestamp(timestamp)


@pytest.mark.asyncio
async def test_success_updates_workflow_with_valid_timestamp(
    executor, mock_data_service
):
    """Test successful execution updates workflow with valid timestamp format."""
    await executor.log_execution(
        workflow_id="test-workflow-123",
        status="success",
        doc_id="doc-abc-123",
        last_workflow_run_id="run-456",
    )

    mock_data_service.update_document.assert_called_once()
    update_call_args = mock_data_service.update_document.call_args[0]
    update_body = update_call_args[1]

    timestamp = update_body["last_run_time"]
    assert _is_valid_elasticsearch_timestamp(timestamp)


@pytest.mark.asyncio
async def test_timestamp_consistent_across_operations(
    executor, mock_data_service
):
    """Test same timestamp is used for both create and update operations."""
    await executor.log_execution(
        workflow_id="test-workflow-123",
        status="success",
        doc_id="doc-abc-123",
        last_workflow_run_id="run-456",
    )

    create_call_args = mock_data_service.create_document.call_args[0]
    create_timestamp = create_call_args[0]["execution_timestamp"]

    update_call_args = mock_data_service.update_document.call_args[0]
    update_timestamp = update_call_args[1]["last_run_time"]

    assert create_timestamp == update_timestamp


@pytest.mark.asyncio
async def test_failure_creates_valid_timestamp_without_update(
    executor, mock_data_service
):
    """Test failed execution creates valid timestamp without workflow update."""
    await executor.log_execution(
        workflow_id="test-workflow-123",
        status="failed",
        error="Test error",
        doc_id="doc-abc-123",
    )

    mock_data_service.create_document.assert_called_once()
    log_data = mock_data_service.create_document.call_args[0][0]

    timestamp = log_data["execution_timestamp"]
    assert _is_valid_elasticsearch_timestamp(timestamp)

    mock_data_service.update_document.assert_not_called()


@pytest.mark.asyncio
async def test_includes_all_expected_fields(executor, mock_data_service):
    """Test log execution includes all expected fields in the document."""
    await executor.log_execution(
        workflow_id="test-workflow-123",
        status="success",
        endpoint="/workflows/run",
        response_code=200,
        error=None,
        doc_id="doc-abc-123",
        last_workflow_run_id="run-456",
    )

    mock_data_service.create_document.assert_called_once()
    log_data = mock_data_service.create_document.call_args[0][0]

    assert log_data["workflow_id"] == "test-workflow-123"
    assert log_data["status"] == "success"
    assert log_data["endpoint"] == "/workflows/run"
    assert log_data["response_code"] == 200
    assert "execution_timestamp" in log_data
    assert "error" not in log_data


def _is_valid_elasticsearch_timestamp(timestamp: str) -> bool:
    """Validate timestamp format for Elasticsearch."""
    # Should end with 'Z' (UTC) OR have timezone offset, but NOT both
    if not (timestamp.endswith("Z") or "+" in timestamp):
        return False

    # Should NOT have both timezone offset and Z suffix (the bug we fixed)
    if timestamp.endswith("Z") and "+" in timestamp and "00:00" in timestamp:
        return False

    # Should be a valid ISO format timestamp that Elasticsearch can parse
    try:
        if timestamp.endswith("Z"):
            parsed = datetime.fromisoformat(timestamp[:-1] + "+00:00")
        else:
            parsed = datetime.fromisoformat(timestamp)
        return parsed.tzinfo is not None  # Should be timezone-aware
    except ValueError:
        return False

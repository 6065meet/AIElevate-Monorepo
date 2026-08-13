"""Unit tests for the queue-facing WorkflowManager facade."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from library_ai_executions.execution_recorder import ExecutionContext

from app.managers.workflow_manager import WorkflowManager
from app.models.denied_claims import ConnectionRunResult


@pytest.fixture
def execution_context() -> ExecutionContext:
    """Create an ExecutionContext for testing."""
    return ExecutionContext(
        organization_id="org123",
        pipeline_name="denied_claims_remediation",
    )


@pytest.fixture
def workflow_manager() -> WorkflowManager:
    """Create a fresh WorkflowManager instance for each test."""
    WorkflowManager._instance = None
    WorkflowManager._initialized = False
    manager = WorkflowManager()
    manager.data_service = AsyncMock()
    manager.connections_service = AsyncMock()
    manager.api_client = AsyncMock()
    manager.feature_flag_service = MagicMock()
    manager.relational_client = AsyncMock()
    manager.redis_client = None
    manager.runtime_coordinator = AsyncMock()
    return manager


def test_execution_context_creation(execution_context: ExecutionContext) -> None:
    """Test ExecutionContext creation."""
    assert execution_context.organization_id == "org123"
    assert execution_context.pipeline_name == "denied_claims_remediation"
    assert execution_context.execution_id is None


@pytest.mark.asyncio
async def test_workflow_manager_singleton(workflow_manager: WorkflowManager) -> None:
    """Test that WorkflowManager follows the existing singleton pattern."""
    assert workflow_manager is WorkflowManager()


@pytest.mark.asyncio
async def test_initialize_creates_services(workflow_manager: WorkflowManager) -> None:
    """Test initialize creates missing dependencies."""
    with (
        patch("app.managers.workflow_manager.DataServiceClient") as mock_data,
        patch("app.managers.workflow_manager.ConnectionsServiceClient") as mock_conn,
        patch("app.managers.workflow_manager.APIClient") as mock_api,
    ):
        mock_data_instance = AsyncMock()
        mock_conn_instance = AsyncMock()
        mock_api_instance = AsyncMock()
        injected_redis = AsyncMock()
        injected_redis.client = AsyncMock()
        mock_data.return_value = mock_data_instance
        mock_conn.return_value = mock_conn_instance
        mock_api.return_value = mock_api_instance
        workflow_manager.data_service = None
        workflow_manager.connections_service = None
        workflow_manager.api_client = None

        await workflow_manager.initialize(redis_client=injected_redis)

        assert workflow_manager.data_service == mock_data_instance
        assert workflow_manager.connections_service == mock_conn_instance
        assert workflow_manager.api_client == mock_api_instance
        assert workflow_manager.redis_client == injected_redis


@pytest.mark.asyncio
async def test_initialize_preserves_configured_runtime_coordinator(
    workflow_manager: WorkflowManager,
) -> None:
    """Configured runtime ownership must not be replaced during initialization."""
    configured_runtime = MagicMock()
    workflow_manager.runtime_coordinator = configured_runtime
    with patch("app.managers.workflow_manager.ExecutionRuntimeCoordinator") as runtime:
        await workflow_manager.initialize(redis_client=AsyncMock())

    assert workflow_manager.runtime_coordinator is configured_runtime
    runtime.assert_not_called()


@pytest.mark.asyncio
async def test_cleanup_closes_services(workflow_manager: WorkflowManager) -> None:
    """Test cleanup closes owned clients and clears runtime state."""
    data_service = workflow_manager.data_service
    connections_service = workflow_manager.connections_service
    api_client = workflow_manager.api_client

    await workflow_manager.cleanup()

    data_service.close.assert_awaited_once()
    connections_service.close.assert_awaited_once()
    api_client.close.assert_awaited_once()
    assert workflow_manager.data_service is None
    assert workflow_manager.connections_service is None
    assert workflow_manager.api_client is None
    assert workflow_manager.redis_client is None
    assert workflow_manager.runtime_coordinator is None


def test_parse_datetime_variants(workflow_manager: WorkflowManager) -> None:
    """Test supported datetime formats."""
    assert workflow_manager._parse_datetime("2025-01-15T10:30:45Z").tzinfo == (  # noqa: SLF001
        timezone.utc
    )
    assert (
        workflow_manager._parse_datetime(  # noqa: SLF001
            "2025-01-15T10:30:45.123456789Z"
        ).microsecond
        == 123456
    )
    assert workflow_manager._parse_datetime("2025-01-15 10:30:45").tzinfo == (  # noqa: SLF001
        timezone.utc
    )


@pytest.mark.asyncio
async def test_should_skip_due_to_frequency_rules(
    workflow_manager: WorkflowManager,
) -> None:
    """Test frequency skip policies."""
    now = datetime.now(timezone.utc)
    same_hour = now.isoformat().replace("+00:00", "Z")
    within_12h = (now - timedelta(hours=1)).isoformat().replace("+00:00", "Z")
    beyond_12h = (now - timedelta(hours=13)).isoformat().replace("+00:00", "Z")

    assert await workflow_manager._should_skip_due_to_frequency(  # noqa: SLF001
        same_hour,
        "hourly",
        "org-1",
    )
    assert await workflow_manager._should_skip_due_to_frequency(  # noqa: SLF001
        same_hour,
        "daily",
        "org-1",
    )
    assert await workflow_manager._should_skip_due_to_frequency(  # noqa: SLF001
        within_12h,
        "every 12 hours",
        "org-1",
    )
    assert not await workflow_manager._should_skip_due_to_frequency(  # noqa: SLF001
        beyond_12h,
        "every 12 hours",
        "org-1",
    )
    assert not await workflow_manager._should_skip_due_to_frequency(  # noqa: SLF001
        "",
        "",
        "org-1",
    )


@pytest.mark.asyncio
async def test_evaluate_connection_readiness_delegates(
    workflow_manager: WorkflowManager,
) -> None:
    """Readiness evaluation delegates to the denied-claims readiness service."""
    connection = {
        "org_id": "org-1",
        "connection_id": "conn-1",
        "is_notes": False,
        "frequency": "hourly",
        "last_processed_at": "2026-01-01T00:00:00Z",
    }
    readiness = SimpleNamespace(
        evaluate_connection_readiness=AsyncMock(
            return_value=ConnectionRunResult(outcome="ready")
        )
    )
    workflow_manager._readiness = MagicMock(return_value=readiness)  # noqa: SLF001

    result = await workflow_manager.evaluate_connection_readiness(connection)

    assert result.outcome == "ready"
    readiness.evaluate_connection_readiness.assert_awaited_once_with(connection)


@pytest.mark.asyncio
async def test_dispatch_ready_connection_success(
    workflow_manager: WorkflowManager,
) -> None:
    """Dispatch uses runtime handoff and returns parsed workflow execution ID."""
    response = MagicMock(status_code=202)
    response.json.return_value = {"answer": '{"execution_id":"exec-1"}'}
    workflow_manager.api_client.post = AsyncMock(return_value=response)
    workflow_manager.runtime_coordinator.mark_dispatched = AsyncMock(
        return_value=MagicMock(
            accepted=True,
            record=MagicMock(owner_token="handoff-1"),
        )
    )
    workflow_manager.runtime_coordinator.get = AsyncMock(
        return_value=MagicMock(execution_id=None)
    )

    result = await workflow_manager.dispatch_ready_connection(
        {
            "org_id": "org-1",
            "connection_id": "conn-1",
            "is_notes": False,
        }
    )

    assert result.outcome == "success"
    assert result.execution_id == "exec-1"
    workflow_manager.api_client.post.assert_awaited_once()
    assert (
        workflow_manager.api_client.post.await_args.kwargs["data"][
            "executor_handoff_token"
        ]
        == "handoff-1"
    )


@pytest.mark.asyncio
async def test_dispatch_ready_connection_blocks_without_runtime(
    workflow_manager: WorkflowManager,
) -> None:
    """Dispatch fails closed when runtime handoff cannot be created."""
    workflow_manager.runtime_coordinator = None
    workflow_manager.api_client.post = AsyncMock()
    workflow_manager._record_terminal_execution = AsyncMock()  # noqa: SLF001

    result = await workflow_manager.dispatch_ready_connection(
        {
            "org_id": "org-1",
            "connection_id": "conn-1",
            "is_notes": False,
        }
    )

    assert result.outcome == "failed"
    assert result.reason == "downstream_dispatch_failed"
    workflow_manager.api_client.post.assert_not_awaited()
    workflow_manager._record_terminal_execution.assert_awaited_once()  # noqa: SLF001


@pytest.mark.asyncio
async def test_get_latest_denied_claims_execution_state(
    workflow_manager: WorkflowManager,
) -> None:
    """Latest execution state is projected from the executions index."""
    workflow_manager.data_service.search_docs = AsyncMock(
        return_value={
            "hits": {
                "hits": [
                    {
                        "_id": "exec-1",
                        "_source": {
                            "status": "failed",
                            "start_time": "start",
                            "end_time": "end",
                            "errors": {"count": 1},
                        },
                    }
                ]
            }
        }
    )

    state = await workflow_manager.get_latest_denied_claims_execution_state("org-1")

    assert state == {
        "execution_id": "exec-1",
        "workflow_status": "failed",
        "workflow_start_time": "start",
        "workflow_end_time": "end",
        "workflow_errors": {"count": 1},
    }


@pytest.mark.asyncio
async def test_get_latest_denied_claims_execution_state_relational(
    workflow_manager: WorkflowManager, monkeypatch
) -> None:
    """Latest execution state can be read from relational-data when flagged."""
    from unittest.mock import AsyncMock

    monkeypatch.setattr(
        "app.managers.workflow_manager.use_relational_db", AsyncMock(return_value=True)
    )
    workflow_manager.relational_client.query_table = AsyncMock(
        return_value={
            "items": [
                {
                    "id": "exec-rel",
                    "data": {
                        "payload": {
                            "organization_id": "org-1",
                            "pipeline_name": "denied_claims_remediation",
                            "last_step_id": "step-1",
                            "nodes_passed": 1,
                            "last_step_name": "done",
                            "status": "success",
                            "start_time": "start",
                            "end_time": "end",
                            "errors": None,
                        }
                    },
                }
            ]
        }
    )

    state = await workflow_manager.get_latest_denied_claims_execution_state("org-1")

    assert state == {
        "execution_id": "exec-rel",
        "workflow_status": "success",
        "workflow_start_time": "start",
        "workflow_end_time": "end",
        "workflow_errors": None,
    }
    workflow_manager.data_service.search_docs.assert_not_awaited()
    workflow_manager.relational_client.query_table.assert_awaited_once_with(
        "execution",
        filters=[
            {"field": "organization_id", "operator": "eq", "value": "org-1"},
            {
                "field": "pipeline_name",
                "operator": "eq",
                "value": "denied_claims_remediation",
            },
        ],
        order_by=[{"field": "start_time", "direction": "desc"}],
        page=1,
        page_size=1,
    )


@pytest.mark.asyncio
async def test_list_candidate_orgs_relational(
    workflow_manager: WorkflowManager, monkeypatch
) -> None:
    """Candidate discovery can read organization/connection bridge rows."""
    from unittest.mock import AsyncMock

    monkeypatch.setattr(
        "app.managers.workflow_manager.use_relational_db", AsyncMock(return_value=True)
    )
    monkeypatch.setattr(
        "app.managers.organization_manager.use_relational_db",
        AsyncMock(return_value=True),
    )
    workflow_manager.relational_client.query_table = AsyncMock(
        return_value={
            "items": [
                {
                    "id": "bridge-rel",
                    "data": {
                        "organization_id": "org-rel",
                        "connection_id": "conn-rel",
                        "organization": {
                            "id": "org-rel",
                            "notes": True,
                            "created_at": "2026-01-01T00:00:00+00:00",
                        },
                        "connection": {
                            "id": "conn-rel",
                            "frequency": "daily",
                            "last_processed_at": None,
                        },
                    },
                }
            ],
            "total_pages": 1,
        }
    )

    candidates = await workflow_manager.list_candidate_orgs()

    assert candidates == [
        {
            "org_id": "org-rel",
            "connection_id": "conn-rel",
            "is_notes": True,
            "frequency": "daily",
            "last_processed_at": None,
            "created_at": "2026-01-01T00:00:00+00:00",
        }
    ]
    workflow_manager.data_service.search_docs.assert_not_awaited()

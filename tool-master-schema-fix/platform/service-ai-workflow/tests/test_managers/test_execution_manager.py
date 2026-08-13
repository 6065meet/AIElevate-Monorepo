"""Unit tests for ExecutionManager."""

from datetime import UTC, datetime, timedelta
from unittest.mock import ANY, AsyncMock, MagicMock, patch

import pytest
from fastapi import HTTPException
from httpx import HTTPStatusError, Request, Response
from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_redis_client import RedisManager, RedisUnavailableError

from app.managers.execution_manager import ExecutionManager
from app.models.executions import ExecutionSnapshot, SnapshotMetadata

# ---------------------------------------------------------------------------
# Shared source payloads
# ---------------------------------------------------------------------------

EXECUTION_SOURCE = {
    "id": None,  # ES stores null; manager must overwrite with _id
    "organization_id": "org-1",
    "pipeline_name": "test_pipeline",
    "last_step_id": "step-uuid-1",
    "nodes_passed": 2,
    "last_step_name": "done",
    "status": "success",
    "start_time": "2024-01-01T00:00:00+00:00",
}

RESUME_EXECUTION_SOURCE = {
    **EXECUTION_SOURCE,
    "organization_id": "org-456",  # matches mock_snapshot.organization_id
}

RUNNING_EXECUTION_SOURCE = {
    **EXECUTION_SOURCE,
    "status": "running",
}

INTERRUPT_REQUESTED_EXECUTION_SOURCE = {
    **EXECUTION_SOURCE,
    "status": "interrupt_requested",
}

FAILED_EXECUTION_SOURCE = {
    **EXECUTION_SOURCE,
    "status": "failed",
}

STEP_SOURCE = {
    "id": None,  # ES stores null; manager must overwrite with _id
    "execution_id": "exec-1",
    "organization_id": "org-1",
    "pipeline_name": "test_pipeline",
    "step_uuid": "step-uuid-1",
    "step_name": "ClaimFormatterNode",
    "status": "success",
    "timestamp": "2024-01-01T00:00:01+00:00",
}


def _make_search_response(*hits: tuple[str, dict]) -> dict:
    """Build a fake ES search response from (doc_id, source) pairs."""
    return {
        "hits": {
            "hits": [{"_id": doc_id, "_source": source} for doc_id, source in hits]
        }
    }


def _make_get_response(source: dict) -> dict:
    """Build a fake ES get-doc response."""
    return {"properties": source}


def _http_status_error(status_code: int) -> HTTPStatusError:
    request = Request("GET", "http://test")
    response = Response(status_code, request=request)
    return HTTPStatusError("error", request=request, response=response)


def _make_manager(data_client: MagicMock) -> ExecutionManager:
    return ExecutionManager(data_client=data_client)


# ---------------------------------------------------------------------------
# Pytest fixtures
# ---------------------------------------------------------------------------


@pytest.fixture
def mock_redis_client():
    """Create mock Redis client."""
    return MagicMock(spec=RedisManager)


@pytest.fixture
def mock_data_client():
    """Create mock data service client."""
    client = MagicMock(spec=DataServiceClient)
    client.search_docs = AsyncMock()
    client.update_document = AsyncMock()
    client.get_doc_properties = AsyncMock(
        return_value=_make_get_response(RESUME_EXECUTION_SOURCE)
    )
    return client


@pytest.fixture
def execution_manager_with_snapshot(mock_redis_client, mock_data_client):
    """Create execution manager with snapshot support."""
    return ExecutionManager(
        redis_client=mock_redis_client, data_client=mock_data_client
    )


@pytest.fixture
def execution_manager_without_snapshot(mock_redis_client):
    """Create execution manager without snapshot support."""
    return ExecutionManager(redis_client=mock_redis_client, data_client=None)


# ---------------------------------------------------------------------------
# list_executions
# ---------------------------------------------------------------------------


class TestListExecutions:
    """Tests for ExecutionManager.list_executions."""

    @pytest.mark.asyncio
    async def test_returns_parsed_executions(self):
        """Returns parsed Execution records from ES hits."""
        client = AsyncMock()
        client.search_docs.return_value = _make_search_response(
            ("exec-1", EXECUTION_SOURCE)
        )
        results = await _make_manager(client).list_executions()
        assert len(results) == 1
        assert results[0].id == "exec-1"
        assert results[0].pipeline_name == "test_pipeline"

    @pytest.mark.asyncio
    async def test_drops_unparseable_records(self):
        """Drops records that fail validation without raising."""
        client = AsyncMock()
        client.search_docs.return_value = _make_search_response(
            ("exec-good", EXECUTION_SOURCE),
            ("exec-bad", {"invalid": "data"}),
        )
        results = await _make_manager(client).list_executions()
        assert len(results) == 1
        assert results[0].id == "exec-good"

    @pytest.mark.asyncio
    async def test_raises_502_on_data_service_error(self):
        """Raises 502 when the data service fails."""
        client = AsyncMock()
        client.search_docs.side_effect = RuntimeError("connection refused")
        with pytest.raises(HTTPException) as exc:
            await _make_manager(client).list_executions()
        assert exc.value.status_code == 502

    @pytest.mark.asyncio
    async def test_returns_empty_list_when_no_hits(self):
        """Returns empty list when ES returns no hits."""
        client = AsyncMock()
        client.search_docs.return_value = {"hits": {"hits": []}}
        results = await _make_manager(client).list_executions()
        assert results == []


# ---------------------------------------------------------------------------
# get_execution
# ---------------------------------------------------------------------------


class TestGetExecution:
    """Tests for ExecutionManager.get_execution."""

    @pytest.mark.asyncio
    async def test_returns_execution_with_id(self):
        """Returns Execution with id populated from the path parameter."""
        client = AsyncMock()
        client.get_doc_properties.return_value = _make_get_response(EXECUTION_SOURCE)
        result = await _make_manager(client).get_execution("exec-1")
        assert result.id == "exec-1"
        assert result.pipeline_name == "test_pipeline"

    @pytest.mark.asyncio
    async def test_raises_404_when_not_found(self):
        """Raises 404 when data service returns HTTP 404."""
        client = AsyncMock()
        client.get_doc_properties.side_effect = _http_status_error(404)
        with pytest.raises(HTTPException) as exc:
            await _make_manager(client).get_execution("missing")
        assert exc.value.status_code == 404

    @pytest.mark.asyncio
    async def test_raises_500_on_parse_failure(self):
        """Raises 500 when pydantic validation fails."""
        client = AsyncMock()
        client.get_doc_properties.return_value = _make_get_response({"invalid": "data"})
        with pytest.raises(HTTPException) as exc:
            await _make_manager(client).get_execution("exec-1")
        assert exc.value.status_code == 500
        assert exc.value.detail == "Response parsing failed."

    @pytest.mark.asyncio
    async def test_raises_502_on_unexpected_error(self):
        """Raises 502 on unexpected errors."""
        client = AsyncMock()
        client.get_doc_properties.side_effect = RuntimeError("timeout")
        with pytest.raises(HTTPException) as exc:
            await _make_manager(client).get_execution("exec-1")
        assert exc.value.status_code == 502


# ---------------------------------------------------------------------------
# list_execution_steps
# ---------------------------------------------------------------------------


class TestListExecutionSteps:
    """Tests for ExecutionManager.list_execution_steps."""

    @pytest.mark.asyncio
    async def test_returns_parsed_steps(self):
        """Returns parsed ExecutionStep records from ES hits."""
        client = AsyncMock()
        client.search_docs.return_value = _make_search_response(("step-1", STEP_SOURCE))
        results = await _make_manager(client).list_execution_steps("exec-1")
        assert len(results) == 1
        assert results[0].id == "step-1"
        assert results[0].execution_id == "exec-1"

    @pytest.mark.asyncio
    async def test_drops_unparseable_steps(self):
        """Drops step records that fail validation without raising."""
        client = AsyncMock()
        client.search_docs.return_value = _make_search_response(
            ("step-good", STEP_SOURCE),
            ("step-bad", {"invalid": "data"}),
        )
        results = await _make_manager(client).list_execution_steps("exec-1")
        assert len(results) == 1
        assert results[0].id == "step-good"

    @pytest.mark.asyncio
    async def test_raises_502_on_data_service_error(self):
        """Raises 502 when the data service fails."""
        client = AsyncMock()
        client.search_docs.side_effect = RuntimeError("connection refused")
        with pytest.raises(HTTPException) as exc:
            await _make_manager(client).list_execution_steps("exec-1")
        assert exc.value.status_code == 502


# ---------------------------------------------------------------------------
# get_execution_step
# ---------------------------------------------------------------------------


class TestGetExecutionStep:
    """Tests for ExecutionManager.get_execution_step."""

    @pytest.mark.asyncio
    async def test_returns_step_with_id(self):
        """Returns ExecutionStep with id and validates execution ownership."""
        client = AsyncMock()
        client.get_doc_properties.return_value = _make_get_response(STEP_SOURCE)
        result = await _make_manager(client).get_execution_step("exec-1", "step-1")
        assert result.id == "step-1"
        assert result.execution_id == "exec-1"

    @pytest.mark.asyncio
    async def test_raises_404_when_step_belongs_to_different_execution(self):
        """Raises 404 when step.execution_id does not match the path execution_id."""
        client = AsyncMock()
        client.get_doc_properties.return_value = _make_get_response(STEP_SOURCE)
        with pytest.raises(HTTPException) as exc:
            await _make_manager(client).get_execution_step("wrong-exec", "step-1")
        assert exc.value.status_code == 404

    @pytest.mark.asyncio
    async def test_raises_404_when_not_found(self):
        """Raises 404 when data service returns HTTP 404."""
        client = AsyncMock()
        client.get_doc_properties.side_effect = _http_status_error(404)
        with pytest.raises(HTTPException) as exc:
            await _make_manager(client).get_execution_step("exec-1", "missing")
        assert exc.value.status_code == 404

    @pytest.mark.asyncio
    async def test_raises_500_on_parse_failure(self):
        """Raises 500 when pydantic validation fails."""
        client = AsyncMock()
        client.get_doc_properties.return_value = _make_get_response({"invalid": "data"})
        with pytest.raises(HTTPException) as exc:
            await _make_manager(client).get_execution_step("exec-1", "step-1")
        assert exc.value.status_code == 500

    @pytest.mark.asyncio
    async def test_raises_502_on_unexpected_error(self):
        """Raises 502 on unexpected errors."""
        client = AsyncMock()
        client.get_doc_properties.side_effect = RuntimeError("timeout")
        with pytest.raises(HTTPException) as exc:
            await _make_manager(client).get_execution_step("exec-1", "step-1")
        assert exc.value.status_code == 502


# ---------------------------------------------------------------------------
# list_execution_steps_by_claim
# ---------------------------------------------------------------------------


class TestListExecutionStepsByClaim:
    """Tests for ExecutionManager.list_execution_steps_by_claim."""

    @pytest.mark.asyncio
    async def test_returns_steps_for_claim(self):
        """Returns parsed steps filtered by claim_id."""
        client = AsyncMock()
        client.search_docs.return_value = _make_search_response(("step-1", STEP_SOURCE))
        results = await _make_manager(client).list_execution_steps_by_claim("claim-1")
        assert len(results) == 1
        assert results[0].id == "step-1"

    @pytest.mark.asyncio
    async def test_drops_unparseable_steps(self):
        """Drops step records that fail validation without raising."""
        client = AsyncMock()
        client.search_docs.return_value = _make_search_response(
            ("step-good", STEP_SOURCE),
            ("step-bad", {"invalid": "data"}),
        )
        results = await _make_manager(client).list_execution_steps_by_claim("claim-1")
        assert len(results) == 1
        assert results[0].id == "step-good"

    @pytest.mark.asyncio
    async def test_returns_empty_list_when_no_hits(self):
        """Returns empty list when ES returns no hits."""
        client = AsyncMock()
        client.search_docs.return_value = {"hits": {"hits": []}}
        results = await _make_manager(client).list_execution_steps_by_claim(
            "claim-none"
        )
        assert results == []

    @pytest.mark.asyncio
    async def test_raises_502_on_data_service_error(self):
        """Raises 502 when the data service fails."""
        client = AsyncMock()
        client.search_docs.side_effect = RuntimeError("connection refused")
        with pytest.raises(HTTPException) as exc:
            await _make_manager(client).list_execution_steps_by_claim("claim-1")
        assert exc.value.status_code == 502

    @pytest.mark.asyncio
    async def test_query_uses_claim_id_and_desc_sort(self):
        """Verifies the ES query filters by claim_id.keyword and sorts desc."""
        client = AsyncMock()
        client.search_docs.return_value = {"hits": {"hits": []}}
        await _make_manager(client).list_execution_steps_by_claim("claim-abc")
        call_args = client.search_docs.call_args
        query_body = call_args[0][1]
        assert query_body["query"] == {"term": {"claim_id.keyword": "claim-abc"}}
        assert query_body["sort"] == [{"timestamp": {"order": "desc"}}]


# ---------------------------------------------------------------------------
# ExecutionManager initialization
# ---------------------------------------------------------------------------


class TestExecutionManagerInit:
    """Tests for ExecutionManager initialization."""

    def test_init_with_data_client(self, mock_redis_client, mock_data_client):
        """Test initialization with data client creates snapshot_manager."""
        manager = ExecutionManager(
            redis_client=mock_redis_client, data_client=mock_data_client
        )
        assert manager.redis_client == mock_redis_client
        assert manager.data_client == mock_data_client
        assert manager.snapshot_manager is not None

    def test_init_without_data_client(self, mock_redis_client):
        """Test initialization without data client leaves snapshot_manager as None."""
        manager = ExecutionManager(redis_client=mock_redis_client, data_client=None)
        assert manager.redis_client == mock_redis_client
        assert manager.data_client is None
        assert manager.snapshot_manager is None


# ---------------------------------------------------------------------------
# interrupt_execution
# ---------------------------------------------------------------------------


class TestInterruptExecution:
    """Tests for interrupt_execution method."""

    @pytest.mark.asyncio
    @patch(
        "app.managers.execution_manager.feature_flag_service", new_callable=AsyncMock
    )
    @patch("app.managers.execution_manager.InterruptController")
    async def test_interrupt_execution_success(
        self,
        mock_controller_class,
        mock_feature_flag,
        execution_manager_with_snapshot,
        mock_data_client,
    ):
        """Test successful execution interruption."""
        mock_feature_flag.get_variation_detail.return_value = {
            "value": True,
            "reason": {"kind": "ON"},
        }
        mock_controller = MagicMock()
        mock_controller.request_stop.return_value = True
        mock_controller_class.return_value = mock_controller
        mock_data_client.get_doc_properties.return_value = _make_get_response(
            RUNNING_EXECUTION_SOURCE
        )

        response = await execution_manager_with_snapshot.interrupt_execution(
            execution_id="exec-123", requester="test_user", reason="testing"
        )

        assert response.success is True
        assert response.execution_id == "exec-123"
        assert "Interrupt signal set" in response.message
        mock_controller.request_stop.assert_called_once()
        mock_data_client.update_document.assert_awaited_once()
        assert mock_data_client.update_document.await_args.args[0] == "executions"
        assert mock_data_client.update_document.await_args.args[1] == "exec-123"
        assert (
            mock_data_client.update_document.await_args.args[2]["status"]
            == "interrupt_requested"
        )

    @pytest.mark.asyncio
    @patch("app.managers.execution_manager.cancel_background_task")
    @patch(
        "app.managers.execution_manager.feature_flag_service", new_callable=AsyncMock
    )
    @patch("app.managers.execution_manager.InterruptController")
    async def test_interrupt_execution_force_cancels_task(
        self,
        mock_controller_class,
        mock_feature_flag,
        mock_cancel_background_task,
        execution_manager_with_snapshot,
        mock_data_client,
    ):
        """Force interrupts should cancel the background task directly."""
        mock_feature_flag.get_variation_detail.return_value = {
            "value": True,
            "reason": {"kind": "ON"},
        }
        mock_controller = MagicMock()
        mock_controller.request_stop.return_value = True
        mock_controller_class.return_value = mock_controller
        mock_data_client.get_doc_properties.return_value = _make_get_response(
            RUNNING_EXECUTION_SOURCE
        )

        response = await execution_manager_with_snapshot.interrupt_execution(
            execution_id="exec-123",
            requester="cleanup",
            reason="org_delete",
            force=True,
        )

        assert response.success is True
        assert "Force interrupt signal set" in response.message
        mock_cancel_background_task.assert_called_once_with("exec-123")

    @pytest.mark.asyncio
    @patch(
        "app.managers.execution_manager.feature_flag_service", new_callable=AsyncMock
    )
    @patch("app.managers.execution_manager.InterruptController")
    async def test_interrupt_execution_fails_when_execution_status_is_failed(
        self,
        mock_controller_class,
        mock_feature_flag,
        execution_manager_with_snapshot,
        mock_data_client,
    ):
        """Interrupt should fail for non-running executions."""
        from fastapi import HTTPException
        mock_feature_flag.get_variation_detail.return_value = {
            "value": True,
            "reason": {"kind": "ON"},
        }
        mock_data_client.get_doc_properties.return_value = _make_get_response(
            FAILED_EXECUTION_SOURCE
        )

        with pytest.raises(HTTPException) as exc_info:
            await execution_manager_with_snapshot.interrupt_execution(
                execution_id="exec-123", requester="test_user", reason="testing"
            )

        assert exc_info.value.status_code == 400
        assert "not 'running'" in exc_info.value.detail

    @pytest.mark.asyncio
    @patch(
        "app.managers.execution_manager.feature_flag_service", new_callable=AsyncMock
    )
    async def test_interrupt_execution_feature_flag_disabled(
        self, mock_feature_flag, execution_manager_with_snapshot
    ):
        """Test interrupt when feature flag is disabled."""
        mock_feature_flag.get_variation_detail.return_value = {
            "value": False,
            "reason": {"kind": "OFF"},
        }
        with pytest.raises(HTTPException) as exc_info:
            await execution_manager_with_snapshot.interrupt_execution(
                execution_id="exec-123"
            )
        assert exc_info.value.status_code == 403
        assert "not enabled" in exc_info.value.detail

    @pytest.mark.asyncio
    @patch(
        "app.managers.execution_manager.feature_flag_service", new_callable=AsyncMock
    )
    @patch("app.managers.execution_manager.InterruptController")
    async def test_interrupt_execution_redis_unavailable(
        self,
        mock_controller_class,
        mock_feature_flag,
        execution_manager_with_snapshot,
        mock_data_client,
    ):
        """Test interrupt when Redis is unavailable."""
        mock_feature_flag.get_variation_detail.return_value = {"value": True}
        mock_controller = MagicMock()
        mock_controller.request_stop.side_effect = RedisUnavailableError("Redis down")
        mock_controller_class.return_value = mock_controller
        mock_data_client.get_doc_properties.return_value = _make_get_response(
            RUNNING_EXECUTION_SOURCE
        )

        with pytest.raises(HTTPException) as exc_info:
            await execution_manager_with_snapshot.interrupt_execution(
                execution_id="exec-123"
            )
        assert exc_info.value.status_code == 503
        assert "Redis unavailable" in exc_info.value.detail

    @pytest.mark.asyncio
    @patch(
        "app.managers.execution_manager.feature_flag_service", new_callable=AsyncMock
    )
    @patch("app.managers.execution_manager.cancel_background_task")
    @patch("app.managers.execution_manager.InterruptController")
    async def test_interrupt_execution_failure(
        self,
        mock_controller_class,
        mock_cancel_background_task,
        mock_feature_flag,
        execution_manager_with_snapshot,
        mock_data_client,
    ):
        """Test interrupt when request_stop returns False."""
        mock_feature_flag.get_variation_detail.return_value = {"value": True}
        mock_controller = MagicMock()
        mock_controller.request_stop.return_value = False
        mock_controller_class.return_value = mock_controller
        mock_data_client.get_doc_properties.return_value = _make_get_response(
            RUNNING_EXECUTION_SOURCE
        )

        response = await execution_manager_with_snapshot.interrupt_execution(
            execution_id="exec-123"
        )
        assert response.success is False
        assert "Failed to set interrupt signal" in response.message
        mock_cancel_background_task.assert_not_called()

    @pytest.mark.asyncio
    @patch(
        "app.managers.execution_manager.feature_flag_service", new_callable=AsyncMock
    )
    @patch("app.managers.execution_manager.InterruptController")
    async def test_interrupt_execution_unexpected_error(
        self,
        mock_controller_class,
        mock_feature_flag,
        execution_manager_with_snapshot,
        mock_data_client,
    ):
        """Test interrupt with unexpected error raises 500."""
        mock_feature_flag.get_variation_detail.return_value = {"value": True}
        mock_controller = MagicMock()
        mock_controller.request_stop.side_effect = Exception("Unexpected error")
        mock_data_client.get_doc_properties.return_value = _make_get_response(
            RUNNING_EXECUTION_SOURCE
        )
        mock_controller_class.return_value = mock_controller

        with pytest.raises(HTTPException) as exc_info:
            await execution_manager_with_snapshot.interrupt_execution(
                execution_id="exec-123"
            )
        assert exc_info.value.status_code == 500
        assert "Internal server error" in exc_info.value.detail


# ---------------------------------------------------------------------------
# resume_execution
# ---------------------------------------------------------------------------


@pytest.fixture
def mock_snapshot():
    """Create mock snapshot."""
    return ExecutionSnapshot(
        execution_id="exec-123",
        organization_id="org-456",
        pipeline_name="test_pipeline",
        snapshot_version="1.0.0",
        snapshot_timestamp=datetime.now(UTC),
        interrupt_reason="test",
        resumable=True,
        pipeline_topology_hash="abc123",
        last_completed_component="step2",
        completed_components=["step1", "step2"],
        component_outputs={},
        pipeline_inputs={
            "connection_id": "conn-1",
            "org_id": "org-456",
            "run_by_timestamp": None,
            "is_notes": "false",
        },
        metadata=SnapshotMetadata(
            nodes_completed=2, total_nodes=3, data_size_bytes=100, compressed=False
        ),
        resume_attempts=0,
        last_resume_attempt=None,
        expires_at=datetime.now(UTC) + timedelta(days=7),
    )


class TestResumeExecution:
    """Tests for resume_execution method."""

    @pytest.mark.asyncio
    @patch(
        "app.managers.execution_manager.feature_flag_service", new_callable=AsyncMock
    )
    async def test_resume_execution_feature_flag_disabled(
        self, mock_feature_flag, execution_manager_with_snapshot
    ):
        """Test resume when feature flag is disabled."""
        mock_feature_flag.get_variation_detail.return_value = {"value": False}
        with pytest.raises(HTTPException) as exc_info:
            await execution_manager_with_snapshot.resume_execution(
                execution_id="exec-123"
            )
        assert exc_info.value.status_code == 403
        assert "not enabled" in exc_info.value.detail

    @pytest.mark.asyncio
    @patch(
        "app.managers.execution_manager.feature_flag_service", new_callable=AsyncMock
    )
    async def test_resume_execution_no_snapshot_manager(
        self, mock_feature_flag, execution_manager_without_snapshot
    ):
        """Test resume when snapshot manager is not available."""
        mock_feature_flag.get_variation_detail.return_value = {"value": True}
        with pytest.raises(HTTPException) as exc_info:
            await execution_manager_without_snapshot.resume_execution(
                execution_id="exec-123"
            )
        assert exc_info.value.status_code == 503
        assert "not available" in exc_info.value.detail

    @pytest.mark.asyncio
    @patch(
        "app.managers.execution_manager.feature_flag_service", new_callable=AsyncMock
    )
    async def test_resume_execution_not_found(
        self, mock_feature_flag, execution_manager_with_snapshot, mock_data_client
    ):
        """Test resume when execution is not found."""
        mock_feature_flag.get_variation_detail.return_value = {"value": True}
        mock_data_client.get_doc_properties.return_value = None
        with pytest.raises(HTTPException) as exc_info:
            await execution_manager_with_snapshot.resume_execution(
                execution_id="exec-123"
            )
        assert exc_info.value.status_code == 404
        assert "not found" in exc_info.value.detail.lower()

    @pytest.mark.asyncio
    @patch(
        "app.managers.execution_manager.feature_flag_service", new_callable=AsyncMock
    )
    async def test_resume_execution_snapshot_not_found(
        self, mock_feature_flag, execution_manager_with_snapshot, mock_data_client
    ):
        """Test resume when snapshot is not found."""
        mock_feature_flag.get_variation_detail.return_value = {"value": True}
        mock_data_client.get_doc_properties.return_value = _make_get_response(
            RESUME_EXECUTION_SOURCE
        )
        mock_data_client.search_docs.return_value = {"hits": {"hits": []}}
        with pytest.raises(HTTPException) as exc_info:
            await execution_manager_with_snapshot.resume_execution(
                execution_id="exec-123"
            )
        assert exc_info.value.status_code == 404
        assert "No snapshot found" in exc_info.value.detail

    @pytest.mark.asyncio
    @patch(
        "app.managers.execution_manager.feature_flag_service", new_callable=AsyncMock
    )
    async def test_resume_execution_validation_failure(
        self,
        mock_feature_flag,
        execution_manager_with_snapshot,
        mock_data_client,
        mock_snapshot,
    ):
        """Test resume when snapshot validation fails (e.g. expired)."""
        mock_feature_flag.get_variation_detail.return_value = {"value": True}
        mock_snapshot.expires_at = datetime.now(UTC) - timedelta(days=1)
        mock_data_client.get_doc_properties.return_value = _make_get_response(
            RESUME_EXECUTION_SOURCE
        )
        mock_data_client.search_docs.return_value = {
            "hits": {
                "hits": [
                    {
                        "_id": "snapshot-123",
                        "_source": mock_snapshot.model_dump(mode="json"),
                    }
                ]
            }
        }
        with pytest.raises(HTTPException) as exc_info:
            await execution_manager_with_snapshot.resume_execution(
                execution_id="exec-123", force=False
            )
        assert exc_info.value.status_code == 400
        assert "Snapshot incompatible" in exc_info.value.detail

    @pytest.mark.asyncio
    @patch(
        "app.managers.execution_manager.feature_flag_service", new_callable=AsyncMock
    )
    async def test_resume_execution_missing_pipeline_inputs(
        self,
        mock_feature_flag,
        execution_manager_with_snapshot,
        mock_data_client,
        mock_snapshot,
    ):
        """Test resume raises 422 when snapshot has no pipeline inputs."""
        mock_feature_flag.get_variation_detail.return_value = {"value": True}
        mock_snapshot.pipeline_inputs = {}
        mock_data_client.get_doc_properties.return_value = _make_get_response(
            RESUME_EXECUTION_SOURCE
        )
        mock_data_client.search_docs.return_value = {
            "hits": {
                "hits": [
                    {
                        "_id": "snapshot-123",
                        "_source": mock_snapshot.model_dump(mode="json"),
                    }
                ]
            }
        }
        mock_data_client.update_document.return_value = {"result": "updated"}

        with pytest.raises(HTTPException) as exc_info:
            await execution_manager_with_snapshot.resume_execution(
                execution_id="exec-123"
            )
        assert exc_info.value.status_code == 422
        assert "no pipeline inputs" in exc_info.value.detail.lower()

    @pytest.mark.asyncio
    @patch(
        "app.managers.execution_manager.feature_flag_service", new_callable=AsyncMock
    )
    @patch("app.managers.execution_manager.asyncio.create_task")
    @patch("app.managers.execution_manager.get_pipeline")
    @patch("app.managers.execution_manager.HaystackExecutionTracer")
    async def test_resume_execution_success_with_force(
        self,
        mock_tracer_cls,
        mock_get_pipeline,
        mock_create_task,
        mock_feature_flag,
        execution_manager_with_snapshot,
        mock_data_client,
        mock_snapshot,
    ):
        """Test resume with force=True bypasses validation."""
        mock_feature_flag.get_variation_detail.return_value = {"value": True}
        mock_snapshot.expires_at = datetime.now(UTC) - timedelta(days=1)
        mock_data_client.get_doc_properties.return_value = _make_get_response(
            RESUME_EXECUTION_SOURCE
        )
        mock_data_client.search_docs.return_value = {
            "hits": {
                "hits": [
                    {
                        "_id": "snapshot-123",
                        "_source": mock_snapshot.model_dump(mode="json"),
                    }
                ]
            }
        }
        mock_data_client.update_document.return_value = {"result": "updated"}

        mock_tracer_instance = AsyncMock()
        mock_tracer_instance.initialize_execution.return_value = "new-exec-456"
        mock_tracer_cls.return_value = mock_tracer_instance
        mock_get_pipeline.return_value = AsyncMock()
        mock_task = MagicMock()

        def _create_task(coro):
            coro.close()  # prevent "coroutine was never awaited" ResourceWarning
            return mock_task

        mock_create_task.side_effect = _create_task

        response = await execution_manager_with_snapshot.resume_execution(
            execution_id="exec-123", force=True
        )
        assert response.success is True
        assert response.execution_id == "exec-123"
        assert response.new_execution_id == "new-exec-456"
        assert "resumed" in response.message.lower()
        mock_create_task.assert_called_once()
        mock_task.add_done_callback.assert_called_once()

    @pytest.mark.asyncio
    @patch(
        "app.managers.execution_manager.feature_flag_service", new_callable=AsyncMock
    )
    @patch("app.managers.execution_manager.asyncio.create_task")
    @patch("app.managers.execution_manager.get_pipeline")
    @patch("app.managers.execution_manager.HaystackExecutionTracer")
    async def test_resume_execution_success_valid_snapshot(
        self,
        mock_tracer_cls,
        mock_get_pipeline,
        mock_create_task,
        mock_feature_flag,
        execution_manager_with_snapshot,
        mock_data_client,
        mock_snapshot,
    ):
        """Test successful resume with a valid snapshot."""
        mock_feature_flag.get_variation_detail.return_value = {"value": True}
        mock_data_client.get_doc_properties.return_value = _make_get_response(
            RESUME_EXECUTION_SOURCE
        )
        mock_data_client.search_docs.return_value = {
            "hits": {
                "hits": [
                    {
                        "_id": "snapshot-123",
                        "_source": mock_snapshot.model_dump(mode="json"),
                    }
                ]
            }
        }
        mock_data_client.update_document.return_value = {"result": "updated"}

        mock_tracer_instance = AsyncMock()
        mock_tracer_instance.initialize_execution.return_value = "new-exec-456"
        mock_tracer_cls.return_value = mock_tracer_instance
        mock_get_pipeline.return_value = AsyncMock()
        mock_task = MagicMock()

        def _create_task(coro):
            coro.close()  # prevent "coroutine was never awaited" ResourceWarning
            return mock_task

        mock_create_task.side_effect = _create_task

        response = await execution_manager_with_snapshot.resume_execution(
            execution_id="exec-123"
        )
        assert response.success is True
        assert response.execution_id == "exec-123"
        assert response.new_execution_id == "new-exec-456"
        assert response.resumed_from_component == "step2"
        assert "resumed" in response.message.lower()
        mock_create_task.assert_called_once()
        mock_task.add_done_callback.assert_called_once()

    @pytest.mark.asyncio
    @patch(
        "app.managers.execution_manager.feature_flag_service", new_callable=AsyncMock
    )
    async def test_resume_execution_unexpected_error(
        self,
        mock_feature_flag,
        execution_manager_with_snapshot,
        mock_data_client,
    ):
        """Test resume with snapshot lookup failure raises 502."""
        mock_feature_flag.get_variation_detail.return_value = {"value": True}
        mock_data_client.get_doc_properties.return_value = _make_get_response(
            RESUME_EXECUTION_SOURCE
        )
        mock_data_client.search_docs.side_effect = Exception("Database error")
        with pytest.raises(HTTPException) as exc_info:
            await execution_manager_with_snapshot.resume_execution(
                execution_id="exec-123"
            )
        assert exc_info.value.status_code == 502
        assert "Failed to retrieve execution snapshot" in exc_info.value.detail

    @pytest.mark.asyncio
    @patch(
        "app.managers.execution_manager.feature_flag_service", new_callable=AsyncMock
    )
    @patch("app.managers.execution_manager.asyncio.create_task")
    @patch("app.managers.execution_manager.get_pipeline")
    @patch("app.managers.execution_manager.HaystackExecutionTracer")
    @patch("app.managers.execution_manager.execution_context")
    async def test_resume_pipeline_task_execution_passes_inputs(
        self,
        mock_exec_context,
        mock_tracer_cls,
        mock_get_pipeline,
        mock_create_task,
        mock_feature_flag,
        execution_manager_with_snapshot,
        mock_data_client,
        mock_snapshot,
    ):
        """Resume background task should replay captured inputs via execution_context."""  # noqa: E501
        mock_feature_flag.get_variation_detail.return_value = {"value": True}
        mock_data_client.get_doc_properties.return_value = _make_get_response(
            RESUME_EXECUTION_SOURCE
        )
        mock_data_client.search_docs.return_value = {
            "hits": {
                "hits": [
                    {
                        "_id": "snapshot-123",
                        "_source": mock_snapshot.model_dump(mode="json"),
                    }
                ]
            }
        }
        mock_data_client.update_document.return_value = {"result": "updated"}

        mock_tracer_instance = AsyncMock()
        mock_tracer_instance.initialize_execution.return_value = "new-exec-456"
        mock_tracer_cls.return_value = mock_tracer_instance

        mock_pipeline = AsyncMock()
        mock_pipeline.run.return_value = {"status": "success"}
        mock_get_pipeline.return_value = mock_pipeline

        task_coro = None

        def _create_task(coro):
            nonlocal task_coro
            task_coro = coro
            return MagicMock()

        mock_create_task.side_effect = _create_task

        await execution_manager_with_snapshot.resume_execution("exec-123")

        if task_coro:
            await task_coro
            mock_exec_context.assert_called_once_with(
                ANY,
                inputs=mock_snapshot.pipeline_inputs,
            )
            mock_pipeline.run.assert_called_once_with(**mock_snapshot.pipeline_inputs)


class TestRestartExecution:
    """Tests for restart_execution method."""

    @pytest.mark.asyncio
    async def test_restart_execution_not_found(
        self, execution_manager_with_snapshot, mock_data_client
    ):
        """Test restart when execution is not found."""
        mock_data_client.get_doc_properties.return_value = None
        with pytest.raises(HTTPException) as exc_info:
            await execution_manager_with_snapshot.restart_execution(
                execution_id="exec-123"
            )
        assert exc_info.value.status_code == 404
        assert "not found" in exc_info.value.detail.lower()

    @pytest.mark.asyncio
    @patch("app.managers.execution_manager.asyncio.create_task")
    @patch("app.managers.execution_manager.get_pipeline")
    @patch("app.managers.execution_manager.HaystackExecutionTracer")
    @patch("app.managers.execution_manager.ExecutionManager.get_execution_for_restart")
    async def test_restart_execution_success(
        self,
        mock_get_ex_restart,
        mock_tracer_cls,
        mock_get_pipeline,
        mock_create_task,
        execution_manager_with_snapshot,
    ):
        """Test successful pipeline restart."""
        # Setup mocks
        mock_get_ex_restart.return_value = {
            "pipeline_name": "test_pipeline",
            "organization_id": "org-456",
            "pipeline_inputs": {"input1": "val1"},
        }

        mock_tracer_instance = AsyncMock()
        mock_tracer_instance.initialize_execution.return_value = "new-exec-456"
        mock_tracer_cls.return_value = mock_tracer_instance

        mock_pipeline = AsyncMock()
        mock_get_pipeline.return_value = mock_pipeline

        mock_task = MagicMock()
        mock_create_task.return_value = mock_task

        # Call method
        response = await execution_manager_with_snapshot.restart_execution(
            execution_id="exec-123"
        )

        # Assertions
        assert response.success is True
        assert response.execution_id == "exec-123"
        assert response.new_execution_id == "new-exec-456"
        assert "re-run from the beginning" in response.message

        mock_get_ex_restart.assert_called_once_with(execution_id="exec-123")
        mock_tracer_instance.initialize_execution.assert_called_once()
        mock_get_pipeline.assert_called_once_with("test_pipeline")
        mock_create_task.assert_called_once()

    @pytest.mark.asyncio
    @patch("app.managers.execution_manager.get_pipeline")
    @patch("app.managers.execution_manager.HaystackExecutionTracer")
    @patch("app.managers.execution_manager.ExecutionManager.get_execution_for_restart")
    async def test_restart_execution_pipeline_not_found(
        self,
        mock_get_ex_restart,
        mock_tracer_cls,
        mock_get_pipeline,
        execution_manager_with_snapshot,
    ):
        """Test restart fails when pipeline is not in registry."""
        mock_get_ex_restart.return_value = {
            "pipeline_name": "missing_pipeline",
            "organization_id": "org-456",
            "pipeline_inputs": {},
        }
        mock_tracer_instance = AsyncMock()
        mock_tracer_instance.initialize_execution.return_value = "new-exec-456"
        mock_tracer_cls.return_value = mock_tracer_instance
        mock_get_pipeline.side_effect = KeyError("Pipeline not found")

        with pytest.raises(HTTPException) as exc_info:
            await execution_manager_with_snapshot.restart_execution(
                execution_id="exec-123"
            )

        assert exc_info.value.status_code == 400
        assert "not found in registry" in exc_info.value.detail

    @pytest.mark.asyncio
    async def test_get_execution_for_restart_success(
        self, execution_manager_with_snapshot, mock_data_client, mock_snapshot
    ):
        """Test get_execution_for_restart helper success."""
        # mock_snapshot is from the fixture (ExecutionSnapshot object)
        mock_data_client.search_docs.return_value = {
            "hits": {
                "hits": [
                    {
                        "_id": "snapshot-123",
                        "_source": mock_snapshot.model_dump(mode="json"),
                    }
                ]
            }
        }

        result = await execution_manager_with_snapshot.get_execution_for_restart(
            execution_id="exec-123"
        )

        assert result["pipeline_name"] == "test_pipeline"
        assert result["organization_id"] == "org-456"
        assert result["pipeline_inputs"] == mock_snapshot.pipeline_inputs

    @pytest.mark.asyncio
    async def test_get_execution_for_restart_no_snapshot(
        self, execution_manager_with_snapshot, mock_data_client
    ):
        """Test get_execution_for_restart fails when no snapshot exists."""
        mock_data_client.search_docs.return_value = {"hits": {"hits": []}}

        with pytest.raises(HTTPException) as exc_info:
            await execution_manager_with_snapshot.get_execution_for_restart(
                execution_id="exec-123"
            )

        assert exc_info.value.status_code == 404
        assert "No execution snapshot found" in exc_info.value.detail

    @pytest.mark.asyncio
    async def test_get_execution_for_restart_no_inputs(
        self, execution_manager_with_snapshot, mock_data_client, mock_snapshot
    ):
        """Test get_execution_for_restart fails when snapshot has no inputs."""
        mock_snapshot.pipeline_inputs = {}
        mock_data_client.search_docs.return_value = {
            "hits": {
                "hits": [
                    {
                        "_id": "snapshot-123",
                        "_source": mock_snapshot.model_dump(mode="json"),
                    }
                ]
            }
        }

        with pytest.raises(HTTPException) as exc_info:
            await execution_manager_with_snapshot.get_execution_for_restart(
                execution_id="exec-123"
            )
        assert exc_info.value.status_code == 422
        assert "pipeline inputs are missing" in exc_info.value.detail

    @pytest.mark.asyncio
    @patch("app.managers.execution_manager.asyncio.create_task")
    @patch("app.managers.execution_manager.get_pipeline")
    @patch("app.managers.execution_manager.HaystackExecutionTracer")
    @patch("app.managers.execution_manager.ExecutionManager.get_execution_for_restart")
    async def test_restart_execution_unexpected_error(
        self,
        mock_get_ex_restart,
        mock_tracer_cls,
        mock_get_pipeline,
        mock_create_task,
        execution_manager_with_snapshot,
    ):
        """Test restart fails with 500 on unexpected error."""
        mock_get_ex_restart.side_effect = Exception("Boom")

        with pytest.raises(HTTPException) as exc_info:
            await execution_manager_with_snapshot.restart_execution(
                execution_id="exec-123"
            )

        assert exc_info.value.status_code == 500
        assert "Internal server error" in exc_info.value.detail

    @pytest.mark.asyncio
    @patch("app.managers.execution_manager.asyncio.create_task")
    @patch("app.managers.execution_manager.get_pipeline")
    @patch("app.managers.execution_manager.HaystackExecutionTracer")
    @patch(
        "app.managers.execution_manager.ExecutionManager.get_execution_for_restart",
        new_callable=AsyncMock,
    )
    @patch("app.managers.execution_manager.execution_context")
    async def test_restart_pipeline_task_execution(
        self,
        mock_exec_context,
        mock_get_ex_restart,
        mock_tracer_cls,
        mock_get_pipeline,
        mock_create_task,
        execution_manager_with_snapshot,
    ):
        """Test the background task _run_restart_pipeline execution."""
        mock_get_ex_restart.return_value = {
            "pipeline_name": "test_p",
            "organization_id": "o1",
            "pipeline_inputs": {"i": 1},
        }
        mock_tracer_instance = AsyncMock()
        mock_tracer_instance.initialize_execution.return_value = "n1"
        mock_tracer_cls.return_value = mock_tracer_instance

        mock_pipeline = AsyncMock()
        mock_pipeline.run.return_value = {"status": "success"}
        mock_get_pipeline.return_value = mock_pipeline

        # Capture the coroutine passed to create_task
        task_coro = None

        def mock_create_task_impl(coro):
            nonlocal task_coro
            task_coro = coro
            return MagicMock()

        mock_create_task.side_effect = mock_create_task_impl

        await execution_manager_with_snapshot.restart_execution("e1")

        # Now run the coroutine manually to cover the lines
        if task_coro:
            await task_coro
            mock_exec_context.assert_called_once_with(
                ANY,
                inputs={"i": 1},
            )
            mock_pipeline.run.assert_called_once_with(i=1)

    @pytest.mark.asyncio
    @patch("app.managers.execution_manager.asyncio.create_task")
    @patch("app.managers.execution_manager.get_pipeline")
    @patch("app.managers.execution_manager.HaystackExecutionTracer")
    @patch(
        "app.managers.execution_manager.ExecutionManager.get_execution_for_restart",
        new_callable=AsyncMock,
    )
    @patch("app.managers.execution_manager.execution_context")
    async def test_restart_pipeline_task_failure(
        self,
        mock_exec_context,
        mock_get_ex_restart,
        mock_tracer_cls,
        mock_get_pipeline,
        mock_create_task,
        execution_manager_with_snapshot,
    ):
        """Test the background task _run_restart_pipeline failure path."""
        mock_get_ex_restart.return_value = {
            "pipeline_name": "test_p",
            "organization_id": "o1",
            "pipeline_inputs": {},
        }
        mock_tracer_instance = AsyncMock()
        mock_tracer_instance.initialize_execution.return_value = "n1"
        mock_tracer_cls.return_value = mock_tracer_instance

        mock_pipeline = AsyncMock()
        mock_pipeline.run.return_value = {"status": "failed", "message": "Failed test"}
        mock_get_pipeline.return_value = mock_pipeline

        task_coro = None

        # Use a more reliable way to capture the coro
        def mock_create_task_impl(coro):
            nonlocal task_coro
            task_coro = coro
            return MagicMock()

        mock_create_task.side_effect = mock_create_task_impl

        await execution_manager_with_snapshot.restart_execution("e1")

        with pytest.raises(RuntimeError) as exc_info:
            await task_coro
        assert "Failed test" in str(exc_info.value)

    @pytest.mark.asyncio
    async def test_get_execution_for_restart_no_data_client(self):
        """Test get_execution_for_restart fails when data client is not initialized."""
        from app.managers.execution_manager import ExecutionManager

        manager = ExecutionManager(data_client=None)
        with pytest.raises(HTTPException) as exc_info:
            await manager.get_execution_for_restart(execution_id="e1")
        assert exc_info.value.status_code == 503
        assert "Data client not initialized" in exc_info.value.detail

    @pytest.mark.asyncio
    async def test_get_execution_for_restart_missing_metadata(
        self, execution_manager_with_snapshot, mock_data_client, mock_snapshot
    ):
        """Test get_execution_for_restart fails when snapshot is missing metadata."""
        mock_snapshot.pipeline_name = ""
        mock_data_client.search_docs.return_value = {
            "hits": {
                "hits": [
                    {
                        "_id": "s1",
                        "_source": mock_snapshot.model_dump(mode="json"),
                    }
                ]
            }
        }
        with pytest.raises(HTTPException) as exc_info:
            await execution_manager_with_snapshot.get_execution_for_restart(
                execution_id="e1"
            )
        assert exc_info.value.status_code == 400
        assert "missing pipeline name or organization ID" in exc_info.value.detail

    # -----------------------------------------------------------------------
    # Safety guard: 409 while execution is still active
    # -----------------------------------------------------------------------

    @pytest.mark.asyncio
    @patch(
        "app.managers.execution_manager.feature_flag_service", new_callable=AsyncMock
    )
    @pytest.mark.parametrize(
        ("execution_source", "expected_status"),
        [
            (RUNNING_EXECUTION_SOURCE, "running"),
            (INTERRUPT_REQUESTED_EXECUTION_SOURCE, "interrupt_requested"),
        ],
    )
    async def test_restart_execution_409_while_execution_is_active(
        self,
        mock_feature_flag,
        execution_manager_with_snapshot,
        mock_data_client,
        execution_source,
        expected_status,
    ):
        """Restart raises 409 until an active execution has fully terminated."""
        mock_data_client.get_doc_properties.return_value = _make_get_response(
            execution_source
        )
        with pytest.raises(HTTPException) as exc_info:
            await execution_manager_with_snapshot.restart_execution(
                execution_id="exec-123"
            )
        assert exc_info.value.status_code == 409
        assert f"currently {expected_status}" in exc_info.value.detail
        assert "finish interrupting before restarting" in exc_info.value.detail

    @pytest.mark.asyncio
    async def test_restart_execution_409_no_data_client(self):
        """Restart raises 503 when data client is not initialized."""
        manager = ExecutionManager(data_client=None)
        with pytest.raises(HTTPException) as exc_info:
            await manager.restart_execution(execution_id="exec-123")
        assert exc_info.value.status_code == 503


# ---------------------------------------------------------------------------
# Lineage: parent_execution_id / root_execution_id
# ---------------------------------------------------------------------------


class TestResumeExecutionLineage:
    """Tests that parent/root execution IDs are set correctly on resume."""

    @pytest.mark.asyncio
    @patch(
        "app.managers.execution_manager.feature_flag_service", new_callable=AsyncMock
    )
    @patch("app.managers.execution_manager.asyncio.create_task")
    @patch("app.managers.execution_manager.get_pipeline")
    @patch("app.managers.execution_manager.HaystackExecutionTracer")
    async def test_resume_sets_lineage_for_first_resume(
        self,
        mock_tracer_cls,
        mock_get_pipeline,
        mock_create_task,
        mock_feature_flag,
        execution_manager_with_snapshot,
        mock_data_client,
        mock_snapshot,
    ):
        """A first resume sets parent=original and root=original."""
        mock_feature_flag.get_variation_detail.return_value = {"value": True}
        # Original execution has no prior lineage
        original_source = {
            **RESUME_EXECUTION_SOURCE,
            "status": "interrupted",
            "parent_execution_id": None,
            "root_execution_id": None,
        }
        mock_data_client.get_doc_properties.return_value = _make_get_response(
            original_source
        )
        mock_data_client.search_docs.return_value = {
            "hits": {
                "hits": [
                    {
                        "_id": "snap-1",
                        "_source": mock_snapshot.model_dump(mode="json"),
                    }
                ]
            }
        }
        mock_data_client.update_document.return_value = {"result": "updated"}

        captured_context = {}

        async def _capture_init(context):
            captured_context["parent_execution_id"] = context.parent_execution_id
            captured_context["root_execution_id"] = context.root_execution_id
            return "new-exec-789"

        mock_tracer_instance = AsyncMock()
        mock_tracer_instance.initialize_execution.side_effect = _capture_init
        mock_tracer_cls.return_value = mock_tracer_instance
        mock_get_pipeline.return_value = AsyncMock()
        mock_task = MagicMock()

        def _create_task(coro):
            coro.close()
            return mock_task

        mock_create_task.side_effect = _create_task

        response = await execution_manager_with_snapshot.resume_execution(
            execution_id="exec-123"
        )

        assert response.parent_execution_id == "exec-123"
        assert response.root_execution_id == "exec-123"
        assert captured_context["parent_execution_id"] == "exec-123"
        assert captured_context["root_execution_id"] == "exec-123"

    @pytest.mark.asyncio
    @patch(
        "app.managers.execution_manager.feature_flag_service", new_callable=AsyncMock
    )
    @patch("app.managers.execution_manager.asyncio.create_task")
    @patch("app.managers.execution_manager.get_pipeline")
    @patch("app.managers.execution_manager.HaystackExecutionTracer")
    async def test_resume_of_resume_preserves_root(
        self,
        mock_tracer_cls,
        mock_get_pipeline,
        mock_create_task,
        mock_feature_flag,
        execution_manager_with_snapshot,
        mock_data_client,
        mock_snapshot,
    ):
        """A resume-of-a-resume keeps root pointing at the original execution."""
        mock_feature_flag.get_variation_detail.return_value = {"value": True}
        # This execution is itself a resume — it has its own lineage already set
        already_resumed_source = {
            **RESUME_EXECUTION_SOURCE,
            "status": "interrupted",
            "parent_execution_id": "exec-original",
            "root_execution_id": "exec-original",
        }
        mock_data_client.get_doc_properties.return_value = _make_get_response(
            already_resumed_source
        )
        mock_snapshot_copy = mock_snapshot.model_copy(
            update={"execution_id": "exec-resume-1"}
        )
        mock_data_client.search_docs.return_value = {
            "hits": {
                "hits": [
                    {
                        "_id": "snap-2",
                        "_source": mock_snapshot_copy.model_dump(mode="json"),
                    }
                ]
            }
        }
        mock_data_client.update_document.return_value = {"result": "updated"}

        captured_context = {}

        async def _capture_init(context):
            captured_context["parent_execution_id"] = context.parent_execution_id
            captured_context["root_execution_id"] = context.root_execution_id
            return "new-exec-999"

        mock_tracer_instance = AsyncMock()
        mock_tracer_instance.initialize_execution.side_effect = _capture_init
        mock_tracer_cls.return_value = mock_tracer_instance
        mock_get_pipeline.return_value = AsyncMock()
        mock_task = MagicMock()

        def _create_task(coro):
            coro.close()
            return mock_task

        mock_create_task.side_effect = _create_task

        response = await execution_manager_with_snapshot.resume_execution(
            execution_id="exec-resume-1"
        )

        # parent = the immediate predecessor (exec-resume-1)
        assert response.parent_execution_id == "exec-resume-1"
        # root = still the original at the head of the chain
        assert response.root_execution_id == "exec-original"
        assert captured_context["parent_execution_id"] == "exec-resume-1"
        assert captured_context["root_execution_id"] == "exec-original"


class TestResumeExecutionSafetyGuard:
    """Tests for the 409 conflict guard while execution is still active."""

    @pytest.mark.asyncio
    @patch(
        "app.managers.execution_manager.feature_flag_service", new_callable=AsyncMock
    )
    @pytest.mark.parametrize(
        ("execution_source", "expected_status"),
        [
            (RUNNING_EXECUTION_SOURCE, "running"),
            (INTERRUPT_REQUESTED_EXECUTION_SOURCE, "interrupt_requested"),
        ],
    )
    async def test_resume_execution_409_while_execution_is_active(
        self,
        mock_feature_flag,
        execution_manager_with_snapshot,
        mock_data_client,
        execution_source,
        expected_status,
    ):
        """Resume raises 409 until an active execution has fully terminated."""
        mock_feature_flag.get_variation_detail.return_value = {"value": True}
        mock_data_client.get_doc_properties.return_value = _make_get_response(
            execution_source
        )
        with pytest.raises(HTTPException) as exc_info:
            await execution_manager_with_snapshot.resume_execution(
                execution_id="exec-running"
            )
        assert exc_info.value.status_code == 409
        assert f"currently {expected_status}" in exc_info.value.detail
        assert "finish interrupting before resuming" in exc_info.value.detail


class TestRestartExecutionLineage:
    """Tests that parent/root execution IDs are set correctly on restart."""

    @pytest.mark.asyncio
    @patch("app.managers.execution_manager.asyncio.create_task")
    @patch("app.managers.execution_manager.get_pipeline")
    @patch("app.managers.execution_manager.HaystackExecutionTracer")
    async def test_restart_sets_lineage_for_first_restart(
        self,
        mock_tracer_cls,
        mock_get_pipeline,
        mock_create_task,
        execution_manager_with_snapshot,
        mock_data_client,
        mock_snapshot,
    ):
        """A first restart sets parent=original and root=original."""
        original_source = {
            **EXECUTION_SOURCE,
            "status": "interrupted",
            "parent_execution_id": None,
            "root_execution_id": None,
        }
        mock_data_client.get_doc_properties.return_value = _make_get_response(
            original_source
        )
        mock_data_client.search_docs.return_value = {
            "hits": {
                "hits": [
                    {
                        "_id": "snap-1",
                        "_source": mock_snapshot.model_dump(mode="json"),
                    }
                ]
            }
        }

        captured_context = {}

        async def _capture_init(context):
            captured_context["parent_execution_id"] = context.parent_execution_id
            captured_context["root_execution_id"] = context.root_execution_id
            return "new-exec-789"

        mock_tracer_instance = AsyncMock()
        mock_tracer_instance.initialize_execution.side_effect = _capture_init
        mock_tracer_cls.return_value = mock_tracer_instance
        mock_get_pipeline.return_value = AsyncMock()
        mock_task = MagicMock()
        mock_create_task.return_value = mock_task

        response = await execution_manager_with_snapshot.restart_execution(
            execution_id="exec-123"
        )

        assert response.parent_execution_id == "exec-123"
        assert response.root_execution_id == "exec-123"
        assert captured_context["parent_execution_id"] == "exec-123"
        assert captured_context["root_execution_id"] == "exec-123"

    @pytest.mark.asyncio
    @patch("app.managers.execution_manager.asyncio.create_task")
    @patch("app.managers.execution_manager.get_pipeline")
    @patch("app.managers.execution_manager.HaystackExecutionTracer")
    async def test_restart_of_restart_preserves_root(
        self,
        mock_tracer_cls,
        mock_get_pipeline,
        mock_create_task,
        execution_manager_with_snapshot,
        mock_data_client,
        mock_snapshot,
    ):
        """A restart-of-a-restart keeps root pointing at the original execution."""
        already_restarted_source = {
            **EXECUTION_SOURCE,
            "status": "interrupted",
            "parent_execution_id": "exec-original",
            "root_execution_id": "exec-original",
        }
        mock_data_client.get_doc_properties.return_value = _make_get_response(
            already_restarted_source
        )
        mock_data_client.search_docs.return_value = {
            "hits": {
                "hits": [
                    {
                        "_id": "snap-2",
                        "_source": mock_snapshot.model_dump(mode="json"),
                    }
                ]
            }
        }

        captured_context = {}

        async def _capture_init(context):
            captured_context["parent_execution_id"] = context.parent_execution_id
            captured_context["root_execution_id"] = context.root_execution_id
            return "new-exec-999"

        mock_tracer_instance = AsyncMock()
        mock_tracer_instance.initialize_execution.side_effect = _capture_init
        mock_tracer_cls.return_value = mock_tracer_instance
        mock_get_pipeline.return_value = AsyncMock()
        mock_task = MagicMock()
        mock_create_task.return_value = mock_task

        response = await execution_manager_with_snapshot.restart_execution(
            execution_id="exec-restart-1"
        )

        assert response.parent_execution_id == "exec-restart-1"
        assert response.root_execution_id == "exec-original"
        assert captured_context["parent_execution_id"] == "exec-restart-1"
        assert captured_context["root_execution_id"] == "exec-original"


class TestResumeExecutionWithExecutorHandoff:
    """Tests for resume_execution with executor_handoff_token."""

    @pytest.mark.asyncio
    @patch(
        "app.managers.execution_manager.feature_flag_service", new_callable=AsyncMock
    )
    @patch("app.runtime.denied_claims_runtime.get_denied_claims_runtime_coordinator")
    @patch("app.managers.execution_manager.asyncio.create_task")
    @patch("app.managers.execution_manager.get_pipeline")
    @patch("app.managers.execution_manager.HaystackExecutionTracer")
    async def test_resume_with_handoff_token_success(
        self,
        mock_tracer_cls,
        mock_get_pipeline,
        mock_create_task,
        mock_get_coordinator,
        mock_feature_flag,
        execution_manager_with_snapshot,
        mock_data_client,
        mock_snapshot,
    ) -> None:
        """Test resume with executor handoff token successfully claims runtime."""
        mock_feature_flag.get_variation_detail.return_value = {"value": True}
        mock_data_client.get_doc_properties.return_value = _make_get_response(
            RESUME_EXECUTION_SOURCE
        )
        mock_data_client.search_docs.return_value = {
            "hits": {
                "hits": [
                    {
                        "_id": "snapshot-123",
                        "_source": mock_snapshot.model_dump(mode="json"),
                    }
                ]
            }
        }
        mock_data_client.update_document.return_value = {"result": "updated"}

        mock_tracer_instance = AsyncMock()
        mock_tracer_instance.initialize_execution.return_value = "new-exec-456"
        mock_tracer_cls.return_value = mock_tracer_instance
        mock_get_pipeline.return_value = AsyncMock()
        mock_task = MagicMock()

        def _create_task(coro):
            coro.close()
            return mock_task

        mock_create_task.side_effect = _create_task

        mock_coordinator = AsyncMock()
        mock_claim = MagicMock()
        mock_claim.accepted = True
        mock_claim.record = MagicMock()
        mock_claim.record.owner_token = "owner-token-123"
        mock_coordinator.claim_running.return_value = mock_claim
        mock_coordinator.heartbeat.return_value = True
        mock_coordinator.release.return_value = None
        mock_get_coordinator.return_value = mock_coordinator

        response = await execution_manager_with_snapshot.resume_execution(
            execution_id="exec-123",
            executor_handoff_token="handoff-token-123",
            org_id="org-456",
        )

        assert response.success is True
        mock_coordinator.claim_running.assert_called_once()

    @pytest.mark.asyncio
    @patch(
        "app.managers.execution_manager.feature_flag_service", new_callable=AsyncMock
    )
    @patch("app.runtime.denied_claims_runtime.get_denied_claims_runtime_coordinator")
    async def test_resume_with_handoff_token_rejected(
        self,
        mock_get_coordinator,
        mock_feature_flag,
        execution_manager_with_snapshot,
        mock_data_client,
    ) -> None:
        """Test resume raises 409 when runtime coordinator rejects the handoff."""
        mock_feature_flag.get_variation_detail.return_value = {"value": True}
        mock_data_client.get_doc_properties.return_value = _make_get_response(
            RESUME_EXECUTION_SOURCE
        )

        mock_coordinator = AsyncMock()
        mock_claim = MagicMock()
        mock_claim.accepted = False
        mock_claim.reason = "another executor holds the lock"
        mock_coordinator.claim_running.return_value = mock_claim
        mock_get_coordinator.return_value = mock_coordinator

        with pytest.raises(HTTPException) as exc_info:
            await execution_manager_with_snapshot.resume_execution(
                execution_id="exec-123",
                executor_handoff_token="handoff-token-123",
                org_id="org-456",
            )
        assert exc_info.value.status_code == 409
        assert "not available for resume" in exc_info.value.detail.lower()


class TestRestartExecutionWithExecutorHandoff:
    """Tests for restart_execution with executor_handoff_token."""

    @pytest.mark.asyncio
    @patch("app.managers.execution_manager.asyncio.create_task")
    @patch("app.managers.execution_manager.get_pipeline")
    @patch("app.managers.execution_manager.HaystackExecutionTracer")
    @patch("app.runtime.denied_claims_runtime.get_denied_claims_runtime_coordinator")
    @patch(
        "app.managers.execution_manager.ExecutionManager.get_execution_for_restart"
    )
    @patch(
        "app.managers.execution_manager.feature_flag_service", new_callable=AsyncMock
    )
    async def test_restart_with_handoff_token_success(
        self,
        mock_feature_flag,
        mock_get_ex_restart,
        mock_get_coordinator,
        mock_tracer_cls,
        mock_get_pipeline,
        mock_create_task,
        execution_manager_with_snapshot,
    ) -> None:
        """Test restart with executor handoff token successfully claims runtime."""
        mock_feature_flag.get_variation_detail.return_value = {"value": True}
        mock_get_ex_restart.return_value = {
            "pipeline_name": "test_pipeline",
            "organization_id": "org-456",
            "pipeline_inputs": {"input1": "val1"},
        }

        mock_tracer_instance = AsyncMock()
        mock_tracer_instance.initialize_execution.return_value = "new-exec-456"
        mock_tracer_cls.return_value = mock_tracer_instance
        mock_get_pipeline.return_value = AsyncMock()
        mock_task = MagicMock()
        mock_create_task.return_value = mock_task

        mock_coordinator = AsyncMock()
        mock_claim = MagicMock()
        mock_claim.accepted = True
        mock_claim.record = MagicMock()
        mock_claim.record.owner_token = "owner-token-123"
        mock_coordinator.claim_running.return_value = mock_claim
        mock_coordinator.heartbeat.return_value = True
        mock_coordinator.release.return_value = None
        mock_get_coordinator.return_value = mock_coordinator

        response = await execution_manager_with_snapshot.restart_execution(
            execution_id="exec-123",
            executor_handoff_token="handoff-token-123",
            org_id="org-456",
        )

        assert response.success is True
        mock_coordinator.claim_running.assert_called_once()

    @pytest.mark.asyncio
    @patch("app.managers.execution_manager.asyncio.create_task")
    @patch("app.managers.execution_manager.get_pipeline")
    @patch("app.managers.execution_manager.HaystackExecutionTracer")
    @patch("app.runtime.denied_claims_runtime.get_denied_claims_runtime_coordinator")
    @patch(
        "app.managers.execution_manager.ExecutionManager.get_execution_for_restart"
    )
    @patch(
        "app.managers.execution_manager.feature_flag_service", new_callable=AsyncMock
    )
    async def test_restart_with_handoff_token_rejected(
        self,
        mock_feature_flag,
        mock_get_ex_restart,
        mock_get_coordinator,
        mock_tracer_cls,
        mock_get_pipeline,
        mock_create_task,
        execution_manager_with_snapshot,
    ) -> None:
        """Test restart raises 409 when runtime coordinator rejects the handoff."""
        mock_feature_flag.get_variation_detail.return_value = {"value": True}
        mock_get_ex_restart.return_value = {
            "pipeline_name": "test_pipeline",
            "organization_id": "org-456",
            "pipeline_inputs": {"input1": "val1"},
        }

        mock_coordinator = AsyncMock()
        mock_claim = MagicMock()
        mock_claim.accepted = False
        mock_claim.reason = "another executor holds the lock"
        mock_coordinator.claim_running.return_value = mock_claim
        mock_get_coordinator.return_value = mock_coordinator

        with pytest.raises(HTTPException) as exc_info:
            await execution_manager_with_snapshot.restart_execution(
                execution_id="exec-123",
                executor_handoff_token="handoff-token-123",
                org_id="org-456",
            )
        assert exc_info.value.status_code == 409
        assert "not available for restart" in exc_info.value.detail.lower()

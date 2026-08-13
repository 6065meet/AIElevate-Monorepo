"""Unit tests for ExecutionManager read methods."""

from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi import HTTPException
from httpx import HTTPStatusError, Request, Response

from app.managers.execution_manager import ExecutionManager

# ---------------------------------------------------------------------------
# Shared fixtures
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
# restart_execution
# ---------------------------------------------------------------------------


class TestRestartExecution:
    """Tests for ExecutionManager.restart_execution."""

    def _make_manager_with_deps(self, data_client, redis_client=None):
        """Create manager with both clients."""
        return ExecutionManager(
            redis_client=redis_client or MagicMock(),
            data_client=data_client,
        )

    @patch("app.managers.execution_manager.uuid4")
    @patch("app.managers.execution_manager.get_pipeline")
    @patch("app.managers.execution_manager.HaystackExecutionTracer")
    @pytest.mark.asyncio
    async def test_restart_execution_original_not_found(
        self,
        mock_tracer_class,
        mock_get_pipeline,
        mock_uuid4,
    ):
        """Test restart fails when original execution is not found."""
        # Mock search to return empty hits
        client = AsyncMock()
        client.search_docs.return_value = {"hits": {"hits": []}}

        manager = self._make_manager_with_deps(client)

        with pytest.raises(HTTPException) as exc:
            await manager.restart_execution("exec-nonexistent")

        assert exc.value.status_code == 404
        assert "No execution found" in exc.value.detail

    @patch("app.managers.execution_manager.uuid4")
    @patch("app.managers.execution_manager.get_pipeline")
    @patch("app.managers.execution_manager.HaystackExecutionTracer")
    @pytest.mark.asyncio
    async def test_restart_execution_missing_metadata(
        self,
        mock_tracer_class,
        mock_get_pipeline,
        mock_uuid4,
    ):
        """Test restart fails when original execution is missing metadata."""
        # Missing pipeline_name
        execution_data = {
            "organization_id": "org-1",
            "inputs": {"input1": "value1"},
        }

        client = AsyncMock()
        client.search_docs.return_value = _make_search_response(
            ("exec-1", execution_data)
        )

        manager = self._make_manager_with_deps(client)

        with pytest.raises(HTTPException) as exc:
            await manager.restart_execution("exec-1")

        assert exc.value.status_code == 400
        assert "missing" in exc.value.detail.lower()

    @patch("app.managers.execution_manager.uuid4")
    @patch("app.managers.execution_manager.get_pipeline")
    @patch("app.managers.execution_manager.HaystackExecutionTracer")
    @patch("app.managers.execution_manager.asyncio.create_task")
    @pytest.mark.asyncio
    async def test_restart_execution_pipeline_not_found(
        self,
        mock_create_task,
        mock_tracer_class,
        mock_get_pipeline,
        mock_uuid4,
    ):
        """Test restart fails when pipeline is not found in registry."""
        execution_data = {
            "organization_id": "org-1",
            "pipeline_name": "nonexistent_pipeline",
            "inputs": {"input1": "value1"},
            "claim_id": "claim-1",
        }

        client = AsyncMock()
        client.search_docs.return_value = _make_search_response(
            ("exec-1", execution_data)
        )

        # Mock pipeline lookup to raise KeyError
        mock_get_pipeline.side_effect = KeyError("Pipeline not found")

        manager = self._make_manager_with_deps(client)

        with pytest.raises(HTTPException) as exc:
            await manager.restart_execution("exec-1")

        assert exc.value.status_code == 400
        assert "Pipeline 'nonexistent_pipeline' not found" in exc.value.detail

    @patch("app.managers.execution_manager.uuid4")
    @patch("app.managers.execution_manager.get_pipeline")
    @patch("app.managers.execution_manager.HaystackExecutionTracer")
    @patch("app.managers.execution_manager.asyncio.create_task")
    @pytest.mark.asyncio
    async def test_restart_execution_success(
        self,
        mock_create_task,
        mock_tracer_class,
        mock_get_pipeline,
        mock_uuid4,
    ):
        """Test successful restart execution."""
        # Setup original execution data
        execution_data = {
            "organization_id": "org-1",
            "pipeline_name": "test_pipeline",
            "inputs": {"input1": "value1"},
            "claim_id": "claim-1",
        }

        client = AsyncMock()
        client.search_docs.return_value = _make_search_response(
            ("exec-1", execution_data)
        )

        # Mock uuid4 to return a predictable new execution ID
        mock_uuid4.return_value = "new-exec-123"

        # Setup tracer and pipeline
        mock_tracer = AsyncMock()
        mock_tracer_class.return_value = mock_tracer

        mock_pipeline = AsyncMock()
        mock_get_pipeline.return_value = mock_pipeline

        # Mock asyncio.create_task
        mock_task = MagicMock()
        mock_create_task.return_value = mock_task

        manager = self._make_manager_with_deps(client)

        response = await manager.restart_execution("exec-1", requester="test-user")

        # Assertions
        assert response.success is True
        assert response.execution_id == "exec-1"
        assert response.new_execution_id == "new-exec-123"
        assert "restart initiated" in response.message.lower()

        # Verify tracer was initialized
        mock_tracer.initialize_execution.assert_called_once()
        call_args = mock_tracer.initialize_execution.call_args[0][0]
        assert call_args.organization_id == "org-1"
        assert call_args.pipeline_name == "test_pipeline"
        assert call_args.execution_id == "new-exec-123"
        assert call_args.claim_id == "claim-1"

        # Verify pipeline was retrieved
        mock_get_pipeline.assert_called_once_with("test_pipeline")

        # Verify task was created
        mock_create_task.assert_called_once()

    @patch("app.managers.execution_manager.uuid4")
    @patch("app.managers.execution_manager.get_pipeline")
    @patch("app.managers.execution_manager.HaystackExecutionTracer")
    @patch("app.managers.execution_manager.asyncio.create_task")
    @pytest.mark.asyncio
    async def test_restart_execution_with_input_overrides(
        self,
        mock_create_task,
        mock_tracer_class,
        mock_get_pipeline,
        mock_uuid4,
    ):
        """Test restart execution with input overrides."""
        execution_data = {
            "organization_id": "org-1",
            "pipeline_name": "test_pipeline",
            "inputs": {"input1": "original_value"},
            "claim_id": "claim-1",
        }

        client = AsyncMock()
        client.search_docs.return_value = _make_search_response(
            ("exec-1", execution_data)
        )

        mock_uuid4.return_value = "new-exec-456"

        mock_tracer = AsyncMock()
        mock_tracer_class.return_value = mock_tracer

        mock_pipeline = AsyncMock()
        mock_get_pipeline.return_value = mock_pipeline

        mock_task = MagicMock()
        mock_create_task.return_value = mock_task

        manager = self._make_manager_with_deps(client)

        input_overrides = {"input1": "overridden_value", "input2": "new_value"}
        response = await manager.restart_execution(
            "exec-1", input_overrides=input_overrides
        )

        assert response.success is True
        assert "overridden" in response.message.lower()
        _ = mock_create_task.call_args[0][0]
        pass

    @pytest.mark.asyncio
    async def test_restart_execution_without_data_client_raises_500(self):
        """Test restart fails with 500 when data_client is None."""
        manager = ExecutionManager(redis_client=MagicMock(), data_client=None)

        with pytest.raises(HTTPException) as exc:
            await manager.restart_execution("exec-123")

        assert exc.value.status_code == 500
        assert "Internal server error" in exc.value.detail
        assert "'NoneType' object has no attribute 'search_docs'" in exc.value.detail

    @pytest.mark.asyncio
    async def test_restart_execution_unexpected_error_raises_500(self):
        """Test that any unexpected error becomes a 500."""
        client = AsyncMock()
        client.search_docs.side_effect = ValueError("Something weird")

        manager = self._make_manager_with_deps(client)

        with pytest.raises(HTTPException) as exc:
            await manager.restart_execution("exec-1")

        assert exc.value.status_code == 500
        assert "Internal server error: Something weird" in exc.value.detail
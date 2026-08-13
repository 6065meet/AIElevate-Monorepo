"""Unit tests for ExecutionManager read methods."""

from unittest.mock import AsyncMock, MagicMock

import pytest
from fastapi import HTTPException
from httpx import HTTPStatusError, Request, Response

from app.managers.execution_manager import ExecutionManager

# ---------------------------------------------------------------------------
# Shared fixtures
# ---------------------------------------------------------------------------

EXECUTION_SOURCE = {
    "organization_id": "org-1",
    "pipeline_name": "test_pipeline",
    "last_step_id": "step-uuid-1",
    "nodes_passed": 2,
    "last_step_name": "done",
    "status": "success",
    "start_time": "2024-01-01T00:00:00+00:00",
}

STEP_SOURCE = {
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

"""Relational-mode tests for ExecutionManager."""

from datetime import UTC, datetime
from unittest.mock import AsyncMock

import pytest
from fastapi import HTTPException
from httpx import HTTPStatusError, Request, Response

from app.managers.execution_manager import ExecutionManager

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


def _http_status_error(status_code: int) -> HTTPStatusError:
    request = Request("GET", "http://test")
    response = Response(status_code, request=request)
    return HTTPStatusError("error", request=request, response=response)


@pytest.fixture(autouse=True)
def relational_flag(monkeypatch):
    """Enable relational mode for these tests."""
    monkeypatch.setattr(
        "app.managers.execution_manager.use_relational_db", AsyncMock(return_value=True)
    )


@pytest.fixture
def relational_client():
    """Return a mocked relational-data client."""
    return AsyncMock()


@pytest.fixture
def manager(relational_client):
    """Return an ExecutionManager wired to a relational client."""
    return ExecutionManager(
        data_client=AsyncMock(),
        relational_client=relational_client,
    )


def _execution_row(row_id: str = "exec-1", payload: dict | None = None) -> dict:
    return {"id": row_id, "data": {"payload": payload or EXECUTION_SOURCE}}


def _step_row(row_id: str = "step-row-1", payload: dict | None = None) -> dict:
    return {"id": row_id, "data": {"payload": payload or STEP_SOURCE}}


@pytest.mark.asyncio
async def test_list_executions_reads_relational_rows(manager, relational_client):
    """Relational mode lists executions and drops malformed rows."""
    relational_client.list_rows.return_value = {
        "items": [
            _execution_row(),
            {"id": "bad-row", "data": {"payload": {"invalid": "data"}}},
        ]
    }

    result = await manager.list_executions()

    assert [execution.id for execution in result] == ["exec-1"]
    relational_client.list_rows.assert_awaited_once_with(
        "execution", page=1, page_size=1000
    )


@pytest.mark.asyncio
async def test_list_executions_relational_error_raises_502(manager, relational_client):
    """Relational list failures are translated to HTTP 502."""
    relational_client.list_rows.side_effect = RuntimeError("down")

    with pytest.raises(HTTPException) as exc:
        await manager.list_executions()

    assert exc.value.status_code == 502


@pytest.mark.asyncio
async def test_get_execution_relational_success(manager, relational_client):
    """Relational mode gets an execution row by ID."""
    relational_client.get_row.return_value = _execution_row("exec-2")

    result = await manager.get_execution("exec-2")

    assert result.id == "exec-2"
    assert result.pipeline_name == "test_pipeline"


@pytest.mark.asyncio
async def test_get_execution_relational_404(manager, relational_client):
    """Relational 404/422 responses are exposed as execution not found."""
    relational_client.get_row.side_effect = _http_status_error(404)

    with pytest.raises(HTTPException) as exc:
        await manager.get_execution("missing")

    assert exc.value.status_code == 404


@pytest.mark.asyncio
async def test_get_execution_relational_service_error(manager, relational_client):
    """Non-not-found relational get failures are translated to HTTP 502."""
    relational_client.get_row.side_effect = _http_status_error(500)

    with pytest.raises(HTTPException) as exc:
        await manager.get_execution("exec-1")

    assert exc.value.status_code == 502


@pytest.mark.asyncio
async def test_get_execution_relational_unexpected_error(manager, relational_client):
    """Unexpected relational get failures are translated to HTTP 502."""
    relational_client.get_row.side_effect = RuntimeError("boom")

    with pytest.raises(HTTPException) as exc:
        await manager.get_execution("exec-1")

    assert exc.value.status_code == 502


@pytest.mark.asyncio
async def test_get_execution_relational_validation_error(manager, relational_client):
    """Malformed relational execution rows return HTTP 500."""
    relational_client.get_row.return_value = {"id": "bad", "data": {"payload": {}}}

    with pytest.raises(HTTPException) as exc:
        await manager.get_execution("bad")

    assert exc.value.status_code == 500


@pytest.mark.asyncio
async def test_list_execution_steps_reads_relational_rows(manager, relational_client):
    """Relational mode lists execution steps by execution ID."""
    relational_client.query_table.return_value = {
        "items": [_step_row(), {"id": "bad", "data": {"payload": {}}}]
    }

    result = await manager.list_execution_steps("exec-1")

    assert [step.id for step in result] == ["step-row-1"]
    assert relational_client.query_table.await_args.kwargs["filters"] == [
        {"field": "execution_id", "operator": "eq", "value": "exec-1"}
    ]


@pytest.mark.asyncio
async def test_list_execution_steps_relational_error_raises_502(
    manager, relational_client
):
    """Relational execution-step list failures are translated to HTTP 502."""
    relational_client.query_table.side_effect = RuntimeError("down")

    with pytest.raises(HTTPException) as exc:
        await manager.list_execution_steps("exec-1")

    assert exc.value.status_code == 502


@pytest.mark.asyncio
async def test_list_execution_steps_by_claim_reads_relational_rows(
    manager, relational_client
):
    """Relational mode lists execution steps by claim ID."""
    relational_client.query_table.return_value = {"items": [_step_row()]}

    result = await manager.list_execution_steps_by_claim("claim-1")

    assert len(result) == 1
    assert relational_client.query_table.await_args.kwargs["filters"] == [
        {"field": "claim_id", "operator": "eq", "value": "claim-1"}
    ]


@pytest.mark.asyncio
async def test_list_execution_steps_by_claim_relational_error_raises_502(
    manager, relational_client
):
    """Relational claim-step list failures are translated to HTTP 502."""
    relational_client.query_table.side_effect = RuntimeError("down")

    with pytest.raises(HTTPException) as exc:
        await manager.list_execution_steps_by_claim("claim-1")

    assert exc.value.status_code == 502


@pytest.mark.asyncio
async def test_get_execution_step_relational_by_row_id(manager, relational_client):
    """Relational mode can fetch an execution step by row UUID."""
    row_id = "11111111-1111-4111-8111-111111111111"
    relational_client.get_row.return_value = _step_row(row_id)

    result = await manager.get_execution_step("exec-1", row_id)

    assert result.id == row_id
    relational_client.get_row.assert_awaited_once_with("execution_step", row_id)


@pytest.mark.asyncio
async def test_get_execution_step_relational_row_lookup_error_raises_502(
    manager, relational_client
):
    """Relational row-ID lookup service failures are translated to HTTP 502."""
    row_id = "11111111-1111-4111-8111-111111111111"
    relational_client.get_row.side_effect = _http_status_error(500)

    with pytest.raises(HTTPException) as exc:
        await manager.get_execution_step("exec-1", row_id)

    assert exc.value.status_code == 502


@pytest.mark.asyncio
async def test_get_execution_step_relational_by_step_uuid(manager, relational_client):
    """Relational mode falls back to step_uuid lookup for non-row IDs."""
    relational_client.query_table.return_value = {"items": [_step_row()]}

    result = await manager.get_execution_step("exec-1", "step-uuid-1")

    assert result.step_uuid == "step-uuid-1"
    assert relational_client.query_table.await_args.kwargs["filters"] == [
        {"field": "execution_id", "operator": "eq", "value": "exec-1"},
        {"field": "step_uuid", "operator": "eq", "value": "step-uuid-1"},
    ]


@pytest.mark.asyncio
async def test_get_execution_step_relational_not_found(manager, relational_client):
    """Relational step lookup returns 404 when no row matches."""
    relational_client.query_table.return_value = {"items": []}

    with pytest.raises(HTTPException) as exc:
        await manager.get_execution_step("exec-1", "step-uuid-missing")

    assert exc.value.status_code == 404


@pytest.mark.asyncio
async def test_get_execution_step_relational_execution_mismatch(
    manager, relational_client
):
    """A step row for another execution is hidden as not found."""
    relational_client.query_table.return_value = {
        "items": [_step_row(payload={**STEP_SOURCE, "execution_id": "other-exec"})]
    }

    with pytest.raises(HTTPException) as exc:
        await manager.get_execution_step("exec-1", "step-uuid-1")

    assert exc.value.status_code == 404


@pytest.mark.asyncio
async def test_get_execution_for_restart_relational_success(manager, relational_client):
    """Restart metadata is read from execution_snapshot in relational mode."""
    relational_client.query_table.return_value = {
        "items": [
            {
                "id": "snapshot-1",
                "payload": {
                    "execution_id": "exec-1",
                    "pipeline_name": "pipe",
                    "organization_id": "org-1",
                    "pipeline_inputs": {"org_id": "org-1"},
                    "snapshot_timestamp": datetime.now(UTC).isoformat(),
                },
            }
        ]
    }

    result = await manager.get_execution_for_restart("exec-1")

    assert result == {
        "pipeline_name": "pipe",
        "organization_id": "org-1",
        "pipeline_inputs": {"org_id": "org-1"},
    }


@pytest.mark.asyncio
async def test_get_execution_for_restart_relational_not_found(
    manager, relational_client
):
    """Missing relational snapshots return HTTP 404."""
    relational_client.query_table.return_value = {"items": []}

    with pytest.raises(HTTPException) as exc:
        await manager.get_execution_for_restart("exec-1")

    assert exc.value.status_code == 404

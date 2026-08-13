"""Tests for POST /transactions endpoint."""

from __future__ import annotations

import uuid
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi import HTTPException
from httpx import ASGITransport, AsyncClient

from app.core.dependencies import get_relational_manager
from app.main import app
from app.models.responses import RowResponse, TransactionResult

# ─── Fixtures ────────────────────────────────────────────────────────────────


@pytest.fixture
def mock_manager():
    """Return an AsyncMock standing in for RelationalDataManager."""
    return AsyncMock()


@pytest.fixture
async def client(mock_manager):
    """AsyncClient with manager dependency override and bootstrap gate bypassed."""

    async def override_manager():
        return mock_manager

    app.dependency_overrides[get_relational_manager] = override_manager
    mock_pcm = MagicMock()
    mock_pcm.is_ready.return_value = True

    with (
        patch("app.main.is_bootstrap_ready", new=AsyncMock(return_value=True)),
        patch(
            "app.main.get_container",
            return_value=MagicMock(postgres_connection_manager=lambda: mock_pcm),
        ),
    ):
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://test"
        ) as c:
            yield c, mock_manager
    app.dependency_overrides.clear()


def _row(table="claim", **data):
    return RowResponse(id=uuid.uuid4(), table=table, data=data)


# ─── Transaction endpoint — success paths ────────────────────────────────────


@pytest.mark.asyncio
async def test_transaction_full_graph_create(client):
    """Single-level create transaction returns 200 with rows."""
    c, mgr = client
    mgr.execute_transaction.return_value = TransactionResult(
        operations_applied=1,
        rows=[_row("claim", status="denied")],
    )

    payload = {
        "operations": [
            {
                "operation": "create",
                "table": "claim",
                "data": {"status": "denied"},
                "children": [],
            }
        ]
    }
    response = await c.post("/api/v1/transactions", json=payload)
    assert response.status_code == 200
    body = response.json()
    assert body["operations_applied"] == 1
    assert len(body["rows"]) == 1


@pytest.mark.asyncio
async def test_transaction_nested_graph(client):
    """Transaction with parent + child returns both rows."""
    c, mgr = client
    mgr.execute_transaction.return_value = TransactionResult(
        operations_applied=2,
        rows=[
            _row("claim", status="denied"),
            _row("claim_service", procedure_code="99213"),
        ],
    )

    payload = {
        "operations": [
            {
                "operation": "create",
                "table": "claim",
                "data": {"status": "denied"},
                "children": [
                    {
                        "operation": "create",
                        "table": "claim_service",
                        "relationship": "services",
                        "data": {"procedure_code": "99213"},
                        "children": [],
                    }
                ],
            }
        ]
    }
    response = await c.post("/api/v1/transactions", json=payload)
    assert response.status_code == 200
    body = response.json()
    assert body["operations_applied"] == 2


@pytest.mark.asyncio
async def test_transaction_delete_operation(client):
    """Delete operation returns empty data row."""
    c, mgr = client
    claim_id = uuid.uuid4()
    mgr.execute_transaction.return_value = TransactionResult(
        operations_applied=1,
        rows=[RowResponse(id=claim_id, table="claim", data={})],
    )

    payload = {
        "operations": [
            {
                "operation": "delete",
                "table": "claim",
                "id": str(claim_id),
                "children": [],
            }
        ]
    }
    response = await c.post("/api/v1/transactions", json=payload)
    assert response.status_code == 200
    body = response.json()
    assert body["rows"][0]["data"] == {}


@pytest.mark.asyncio
async def test_transaction_upsert_operation(client):
    """Upsert operation is forwarded to manager."""
    c, mgr = client
    row_id = uuid.uuid4()
    mgr.execute_transaction.return_value = TransactionResult(
        operations_applied=1,
        rows=[_row("claim", status="approved")],
    )

    payload = {
        "operations": [
            {
                "operation": "upsert",
                "table": "claim",
                "id": str(row_id),
                "data": {"status": "approved"},
                "children": [],
            }
        ]
    }
    response = await c.post("/api/v1/transactions", json=payload)
    assert response.status_code == 200


# ─── Transaction endpoint — failure paths ─────────────────────────────────────


@pytest.mark.asyncio
async def test_transaction_atomic_rollback_on_failure(client):
    """Manager rolls back and returns 500 on any failure."""
    c, mgr = client
    mgr.execute_transaction.side_effect = HTTPException(
        status_code=500, detail="Transaction failed"
    )

    payload = {
        "operations": [
            {
                "operation": "create",
                "table": "claim",
                "data": {"status": "denied"},
                "children": [],
            }
        ]
    }
    response = await c.post("/api/v1/transactions", json=payload)
    assert response.status_code == 500


@pytest.mark.asyncio
async def test_transaction_invalid_child_relationship(client):
    """Invalid relationship name in child node triggers 400."""
    c, mgr = client
    mgr.execute_transaction.side_effect = HTTPException(
        status_code=400, detail="Unknown relationship 'no_such_rel'"
    )

    payload = {
        "operations": [
            {
                "operation": "create",
                "table": "claim",
                "data": {"status": "denied"},
                "children": [
                    {
                        "operation": "create",
                        "table": "claim_service",
                        "relationship": "no_such_rel",
                        "data": {},
                        "children": [],
                    }
                ],
            }
        ]
    }
    response = await c.post("/api/v1/transactions", json=payload)
    assert response.status_code == 400


@pytest.mark.asyncio
async def test_transaction_fk_injection_correctness():
    """_inject_fk correctly maps Claim.services → claim_id."""
    from unittest.mock import AsyncMock

    from app.managers.relational_data_manager import RelationalDataManager
    from app.models.domain.claims import Claim

    mgr = RelationalDataManager(AsyncMock())
    parent_id = uuid.uuid4()
    fk = mgr._inject_fk(Claim, parent_id, "services")

    assert fk == {"claim_id": parent_id}


@pytest.mark.asyncio
async def test_transaction_root_sort_order():
    """execute_transaction sorts roots: create → upsert → update → delete."""
    from unittest.mock import AsyncMock

    from app.managers.relational_data_manager import RelationalDataManager
    from app.models.requests import NodeOperation, TransactionRequest

    call_order: list[str] = []

    async def mock_process_node(node, parent_model, parent_id):
        call_order.append(node.operation)
        return []

    mgr = RelationalDataManager(AsyncMock())
    mgr._process_node = mock_process_node

    req = TransactionRequest(
        operations=[
            NodeOperation(
                operation="delete", table="claim", id=uuid.uuid4(), children=[]
            ),
            NodeOperation(
                operation="update", table="claim", id=uuid.uuid4(), data={}, children=[]
            ),
            NodeOperation(
                operation="upsert", table="claim", id=uuid.uuid4(), data={}, children=[]
            ),
            NodeOperation(operation="create", table="claim", data={}, children=[]),
        ]
    )
    await mgr.execute_transaction(req)

    assert call_order == ["create", "upsert", "update", "delete"]

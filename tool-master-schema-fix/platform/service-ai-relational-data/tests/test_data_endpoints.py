"""Integration tests for table CRUD endpoints."""

from __future__ import annotations

import uuid
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy.exc import SQLAlchemyError

from app.core.dependencies import get_relational_manager
from app.main import app
from app.models.responses import (
    BulkOperationResponse,
    PaginatedTableResponse,
    RowResponse,
)

# ─── Fixtures ────────────────────────────────────────────────────────────────


@pytest.fixture
def mock_manager():
    """Return an AsyncMock standing in for RelationalDataManager."""
    return AsyncMock()


@pytest.fixture
async def client(mock_manager):
    """AsyncClient with manager dependency override and readiness gates bypassed."""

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


def _paginated(items=None, total=0, page=1, page_size=50, total_pages=0):
    return PaginatedTableResponse(
        items=items or [],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


def _row_response(table="claim", **data):
    return RowResponse(id=uuid.uuid4(), table=table, data=data)


# ─── Feature flag guard ───────────────────────────────────────────────────────


@pytest.mark.asyncio
async def test_bootstrap_gate_returns_503_when_not_ready():
    """Data endpoints must return 503 while bootstrap is not complete."""
    mock_pcm = MagicMock()
    mock_pcm.is_ready.return_value = True

    with (
        patch("app.main.is_bootstrap_ready", new=AsyncMock(return_value=False)),
        patch("app.main.get_bootstrap_status", new=AsyncMock(return_value={})),
        patch(
            "app.main.get_container",
            return_value=MagicMock(postgres_connection_manager=lambda: mock_pcm),
        ),
    ):
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://test"
        ) as c:
            response = await c.get("/api/v1/tables/claim")
    assert response.status_code == 503


@pytest.mark.asyncio
async def test_database_error_enters_setup_mode():
    """Runtime database failures are converted to setup-mode 503 responses."""

    async def override_manager():
        manager = AsyncMock()
        manager.list_rows.side_effect = SQLAlchemyError("connection lost")
        return manager

    mock_pcm = MagicMock()
    mock_pcm.is_ready.return_value = True
    mock_pcm.mark_unhealthy = MagicMock()
    app.dependency_overrides[get_relational_manager] = override_manager

    try:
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
                response = await c.get("/api/v1/tables/claim")
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 503
    assert response.json()["status"] == "setup"
    mock_pcm.mark_unhealthy.assert_called_once()


# ─── Unknown table → 400 ─────────────────────────────────────────────────────


@pytest.mark.asyncio
async def test_list_unknown_table_returns_400(client):
    """Requests for an unregistered table name return 400."""
    c, mgr = client
    mgr.list_rows.side_effect = Exception("Unknown table: 'ghost'")
    from fastapi import HTTPException

    mgr.list_rows.side_effect = HTTPException(
        status_code=400, detail="Unknown table: 'ghost'"
    )

    response = await c.get("/api/v1/tables/ghost")
    assert response.status_code == 400


# ─── GET /tables/{table} ─────────────────────────────────────────────────────


@pytest.mark.asyncio
async def test_list_rows_returns_paginated_response(client):
    """GET /tables/{table} returns a paginated response with correct metadata."""
    c, mgr = client
    mgr.list_rows.return_value = _paginated(
        items=[{"id": str(uuid.uuid4()), "status": "denied"}],
        total=1,
        total_pages=1,
    )

    response = await c.get("/api/v1/tables/claim?page=1&page_size=10")
    assert response.status_code == 200
    body = response.json()
    assert "items" in body
    assert body["total"] == 1
    mgr.list_rows.assert_called_once_with("claim", 1, 10)


# ─── POST /tables/{table}/query ──────────────────────────────────────────────


@pytest.mark.asyncio
async def test_query_table_returns_paginated_response(client):
    """POST /tables/{table}/query delegates to manager and returns 200."""
    c, mgr = client
    mgr.query.return_value = _paginated(total=0)

    payload = {
        "filters": [{"field": "status", "operator": "eq", "value": "denied"}],
        "joins": [],
        "order_by": [],
        "page": 1,
        "page_size": 25,
    }
    response = await c.post("/api/v1/tables/claim/query", json=payload)
    assert response.status_code == 200
    mgr.query.assert_called_once()


# ─── POST /tables/{table} (create) ───────────────────────────────────────────


@pytest.mark.asyncio
async def test_create_row_returns_201(client):
    """POST /tables/{table} creates a row and returns 201 with id and table fields."""
    c, mgr = client
    mgr.create_row.return_value = _row_response(status="denied")

    response = await c.post(
        "/api/v1/tables/claim",
        json={"data": {"status": "denied", "billed_amount": 1200.0}},
    )
    assert response.status_code == 201
    body = response.json()
    assert "id" in body
    assert body["table"] == "claim"


# ─── PUT /tables/{table}/{id} (update) ───────────────────────────────────────


@pytest.mark.asyncio
async def test_update_row_returns_200(client):
    """PUT /tables/{table}/{id} returns 200 with the updated row."""
    c, mgr = client
    row_id = uuid.uuid4()
    mgr.update_row.return_value = _row_response(status="approved")

    response = await c.put(
        f"/api/v1/tables/claim/{row_id}", json={"data": {"status": "approved"}}
    )
    assert response.status_code == 200
    body = response.json()
    assert body["data"]["status"] == "approved"


@pytest.mark.asyncio
async def test_update_row_not_found_returns_404(client):
    """PUT /tables/{table}/{id} returns 404 when the row does not exist."""
    c, mgr = client
    from fastapi import HTTPException

    mgr.update_row.side_effect = HTTPException(status_code=404, detail="Row not found")

    response = await c.put(
        f"/api/v1/tables/claim/{uuid.uuid4()}", json={"data": {"status": "approved"}}
    )
    assert response.status_code == 404


# ─── POST /tables/{table}/upsert ─────────────────────────────────────────────


@pytest.mark.asyncio
async def test_upsert_returns_201_when_created(client):
    """POST /tables/{table}/upsert returns 201 when a new row is inserted."""
    c, mgr = client
    row_id = uuid.uuid4()
    mgr.upsert_row.return_value = (_row_response(status="denied"), True)

    response = await c.post(
        "/api/v1/tables/claim/upsert",
        json={"id": str(row_id), "data": {"status": "denied"}},
    )
    assert response.status_code == 201


@pytest.mark.asyncio
async def test_upsert_returns_200_when_updated(client):
    """POST /tables/{table}/upsert returns 200 when an existing row is updated."""
    c, mgr = client
    row_id = uuid.uuid4()
    mgr.upsert_row.return_value = (_row_response(status="approved"), False)

    response = await c.post(
        "/api/v1/tables/claim/upsert",
        json={"id": str(row_id), "data": {"status": "approved"}},
    )
    assert response.status_code == 200


# ─── DELETE /tables/{table}/{id} ─────────────────────────────────────────────


@pytest.mark.asyncio
async def test_delete_row_returns_204(client):
    """DELETE /tables/{table}/{id} returns 204 with no body."""
    c, mgr = client
    mgr.delete_row.return_value = None

    response = await c.delete(f"/api/v1/tables/claim/{uuid.uuid4()}")
    assert response.status_code == 204


@pytest.mark.asyncio
async def test_delete_row_not_found_returns_404(client):
    """DELETE /tables/{table}/{id} returns 404 when the row does not exist."""
    c, mgr = client
    from fastapi import HTTPException

    mgr.delete_row.side_effect = HTTPException(status_code=404, detail="Row not found")

    response = await c.delete(f"/api/v1/tables/claim/{uuid.uuid4()}")
    assert response.status_code == 404


# ─── GET /tables/{table}/{id} ────────────────────────────────────────────────


@pytest.mark.asyncio
async def test_get_row_returns_row_response(client):
    """GET /tables/{table}/{id} returns a RowResponse with id and data fields."""
    c, mgr = client
    row_id = uuid.uuid4()
    mgr.get_row.return_value = _row_response(status="denied")

    response = await c.get(f"/api/v1/tables/claim/{row_id}")
    assert response.status_code == 200
    body = response.json()
    assert "id" in body
    assert "data" in body


@pytest.mark.asyncio
async def test_get_row_passes_joins_to_manager(client):
    """GET /tables/{table}/{id}?joins=... passes parsed join paths to the manager."""
    c, mgr = client
    row_id = uuid.uuid4()
    mgr.get_row.return_value = _row_response()

    await c.get(f"/api/v1/tables/claim/{row_id}?joins=services.adjustments")
    call_args = mgr.get_row.call_args
    join_paths = call_args[0][2]  # 3rd positional arg
    assert "services.adjustments" in join_paths


@pytest.mark.asyncio
async def test_get_row_accepts_string_ids(client):
    """GET /tables/{table}/{id} accepts opaque string IDs for string-keyed tables."""
    c, mgr = client
    mgr.get_row.return_value = RowResponse(
        id="LS_tBJ8Bk5ksxmNptmt0", table="execution", data={}
    )

    response = await c.get("/api/v1/tables/execution/LS_tBJ8Bk5ksxmNptmt0")

    assert response.status_code == 200
    assert mgr.get_row.call_args.args[1] == "LS_tBJ8Bk5ksxmNptmt0"


# ─── POST /tables/{table}/bulk (create) ──────────────────────────────────────


@pytest.mark.asyncio
async def test_bulk_create_returns_201(client):
    """POST /tables/{table}/bulk inserts multiple rows and returns 201."""
    c, mgr = client
    row_ids = [uuid.uuid4(), uuid.uuid4()]
    mgr.bulk_create.return_value = BulkOperationResponse(rows_created=2, ids=row_ids)

    response = await c.post(
        "/api/v1/tables/claim/bulk",
        json={"rows": [{"status": "denied"}, {"status": "approved"}]},
    )
    assert response.status_code == 201
    body = response.json()
    assert body["rows_created"] == 2
    assert body["ids"] == [str(row_id) for row_id in row_ids]


# ─── PUT /tables/{table}/bulk (update) ───────────────────────────────────────


@pytest.mark.asyncio
async def test_bulk_update_returns_200(client):
    """PUT /tables/{table}/bulk updates multiple rows and returns 200."""
    c, mgr = client
    mgr.bulk_update.return_value = BulkOperationResponse(rows_updated=1)

    response = await c.put(
        "/api/v1/tables/claim/bulk",
        json={"rows": [{"id": str(uuid.uuid4()), "data": {"status": "approved"}}]},
    )
    assert response.status_code == 200
    assert response.json()["rows_updated"] == 1


# ─── DELETE /tables/{table}/bulk ─────────────────────────────────────────────


@pytest.mark.asyncio
async def test_bulk_delete_returns_200(client):
    """DELETE /tables/{table}/bulk removes rows by ID list and returns 200."""
    c, mgr = client
    mgr.bulk_delete.return_value = BulkOperationResponse(rows_deleted=3)

    import json

    ids = [str(uuid.uuid4()) for _ in range(3)]
    # httpx DELETE does not accept json=; use request() with explicit content
    response = await c.request(
        "DELETE",
        "/api/v1/tables/claim/bulk",
        content=json.dumps({"ids": ids}),
        headers={"Content-Type": "application/json"},
    )
    assert response.status_code == 200
    assert response.json()["rows_deleted"] == 3

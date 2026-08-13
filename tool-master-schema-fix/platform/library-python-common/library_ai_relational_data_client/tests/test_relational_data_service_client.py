from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from httpx import HTTPStatusError, Request, RequestError, Response, USE_CLIENT_DEFAULT

from library_ai_relational_data_client.core.config import settings
from library_ai_relational_data_client.relational_data_service_client import (
    RelationalDataServiceClient,
    RelationalDataServiceUnavailable,
)


@pytest.fixture
def mock_api_client():
    """Mock APIClient dependency."""
    with patch(
        "library_ai_relational_data_client.relational_data_service_client.APIClient"
    ) as mock_client_cls:
        instance = mock_client_cls.return_value
        instance.get = AsyncMock()
        instance.post = AsyncMock()
        instance.put = AsyncMock()
        instance.delete = AsyncMock()
        instance.close = AsyncMock()
        yield instance


@pytest.fixture
def client(mock_api_client):
    """Create a relational data client with mocked transport."""
    service_client = RelationalDataServiceClient()
    service_client.client = mock_api_client
    return service_client


def _response(payload, status_code=200):
    response = MagicMock()
    response.status_code = status_code
    response.json = MagicMock(return_value=payload)
    return response


def _http_error(status_code=404):
    request = Request("GET", "http://test")
    response = Response(status_code=status_code, request=request)
    return HTTPStatusError("error", request=request, response=response)


def test_init_uses_settings():
    """Default construction uses configured service URL."""
    with patch(
        "library_ai_relational_data_client.relational_data_service_client.APIClient"
    ) as mock_client_cls:
        RelationalDataServiceClient()
        mock_client_cls.assert_called_once_with(
            base_url=settings.RELATIONAL_DATA_SERVICE_URL
        )


@pytest.mark.asyncio
async def test_list_rows(client):
    """list_rows calls the table list endpoint."""
    client.client.get.return_value = _response({"items": []})

    result = await client.list_rows("connection", page=2, page_size=25)

    assert result == {"items": []}
    client.client.get.assert_awaited_once_with(
        "/api/v1/tables/connection?page=2&page_size=25",
        timeout=USE_CLIENT_DEFAULT,
    )


@pytest.mark.asyncio
async def test_get_status(client):
    """get_status calls the status endpoint."""
    client.client.get.return_value = _response({"status": "ready"})

    result = await client.get_status()

    assert result == {"status": "ready"}
    client.client.get.assert_awaited_once_with(
        "/api/v1/status",
        timeout=USE_CLIENT_DEFAULT,
    )


@pytest.mark.asyncio
async def test_query_table(client):
    """query_table posts the generic query payload."""
    client.client.post.return_value = _response({"items": [{"id": "1"}]})

    result = await client.query_table(
        "organization_connection",
        filters=[{"field": "organization_id", "operator": "eq", "value": "org"}],
        page_size=1,
    )

    assert result["items"] == [{"id": "1"}]
    client.client.post.assert_awaited_once_with(
        "/api/v1/tables/organization_connection/query",
        data={
            "filters": [
                {"field": "organization_id", "operator": "eq", "value": "org"}
            ],
            "joins": [],
            "order_by": [],
            "page": 1,
            "page_size": 1,
        },
        timeout=USE_CLIENT_DEFAULT,
    )


@pytest.mark.asyncio
async def test_create_update_delete_row(client):
    """CRUD helpers wrap table endpoints."""
    client.client.post.return_value = _response({"id": "row-1"})
    client.client.put.return_value = _response({"id": "row-1"})
    client.client.delete.return_value = _response(None, status_code=204)

    await client.create_row("connection", {"name": "Conn"})
    await client.update_row("connection", "row-1", {"name": "Updated"})
    await client.delete_row("connection", "row-1")

    client.client.post.assert_awaited_once_with(
        "/api/v1/tables/connection",
        data={"data": {"name": "Conn"}},
        timeout=USE_CLIENT_DEFAULT,
    )
    client.client.put.assert_awaited_once_with(
        "/api/v1/tables/connection/row-1",
        data={"data": {"name": "Updated"}},
        timeout=USE_CLIENT_DEFAULT,
    )
    client.client.delete.assert_awaited_once_with(
        "/api/v1/tables/connection/row-1",
        timeout=USE_CLIENT_DEFAULT,
    )


@pytest.mark.asyncio
async def test_execute_transaction(client):
    """Transaction helper posts operations to the transaction endpoint."""
    operations = [{"operation": "create", "table": "connection", "data": {}}]
    client.client.post.return_value = _response({"operations_applied": 1, "rows": []})

    result = await client.execute_transaction(operations)

    assert result["operations_applied"] == 1
    client.client.post.assert_awaited_once_with(
        "/api/v1/transactions",
        data={"operations": operations},
        timeout=USE_CLIENT_DEFAULT,
    )


@pytest.mark.asyncio
async def test_request_error_raises_unavailable(client):
    """Transport failures are normalized."""
    client.client.get.side_effect = RequestError("boom")

    with pytest.raises(RelationalDataServiceUnavailable):
        await client.get_row("connection", "row-1")


@pytest.mark.asyncio
async def test_http_status_error_is_reraised(client):
    """HTTP status failures are left to callers."""
    client.client.get.side_effect = _http_error(404)

    with pytest.raises(HTTPStatusError):
        await client.get_row("connection", "missing")


@pytest.mark.asyncio
async def test_bulk_operations(client):
    """Bulk create and delete wrap the bulk endpoints."""
    client.client.post.return_value = _response({"inserted": 2})
    client.client.delete.return_value = _response({"deleted": 2})

    rows = [{"id": "1"}, {"id": "2"}]
    ids = ["1", "2"]

    await client.bulk_create("connection", rows)
    client.client.post.assert_awaited_once_with(
        "/api/v1/tables/connection/bulk",
        data={"rows": rows},
        timeout=USE_CLIENT_DEFAULT,
    )

    await client.bulk_delete("connection", ids)
    client.client.delete.assert_awaited_once_with(
        "/api/v1/tables/connection/bulk",
        data={"ids": ids},
        timeout=USE_CLIENT_DEFAULT,
    )

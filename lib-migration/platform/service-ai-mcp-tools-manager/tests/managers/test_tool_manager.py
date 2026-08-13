"""Test cases for ToolManager class in the service-ai-mcp-tools-manager application."""

from unittest.mock import AsyncMock, patch

import pytest
from fastapi import HTTPException
from httpx import HTTPStatusError

from app.managers.tools import ToolManager
from app.models.tools import (
    ExportedToolListResponse,
    Tool,
    ToolCreateRequest,
    ToolListResponse,
)
from app.services.connections import ConnectionsServiceUnavailable


@pytest.fixture
def sample_tool_create():
    """Fixture for a sample ToolCreateRequest with raw dict-style params (API tool)."""
    return ToolCreateRequest(
        name="summarize_text",
        description="Summarizes a block of text",
        type="api",
        connection_id="conn-123",
        params={
            "method": {
                "name": "method",
                "type": "string",
                "value": "POST",
                "dynamic": False,
                "required": True,
            },
            "uri": {
                "name": "uri",
                "type": "string",
                "value": "/v1/summarize",
                "dynamic": False,
                "required": True,
            },
            "body": {
                "text": {
                    "name": "text",
                    "type": "string",
                    "value": "example",
                    "dynamic": False,
                    "required": True,
                }
            },
            "params": {},
        },
        metadata={"tags": ["nlp"]},
    )


@pytest.fixture
def sample_tool_update():
    """Fixture for a sample ToolCreateRequest update (with raw dict-style params)."""
    return ToolCreateRequest(
        name="summarize_text",
        description="Updated description",
        type="api",
        connection_id="conn-123",
        params={
            "method": {
                "name": "method",
                "type": "string",
                "value": "POST",
                "dynamic": False,
                "required": True,
            },
            "uri": {
                "name": "uri",
                "type": "string",
                "value": "/v1/summarize",
                "dynamic": False,
                "required": True,
            },
            "body": {
                "text": {
                    "name": "text",
                    "type": "string",
                    "value": "updated",
                    "dynamic": False,
                    "required": True,
                }
            },
            "params": {},
        },
        metadata={"tags": ["nlp"]},
    )


@pytest.fixture
def tool_manager():
    """ToolManager with mocked data and connection clients."""
    with patch("app.managers.tools.DataServiceClient", autospec=True), patch(
        "app.services.connections.ConnectionsServiceClient", autospec=True
    ) as mock_conn_cls:
        mock_conn = AsyncMock()
        mock_conn_cls.return_value = mock_conn
        manager = ToolManager()
        manager.connections_client = mock_conn
        yield manager


@pytest.mark.asyncio
async def test_create_tool(tool_manager, sample_tool_create):
    """Test creating a new tool with valid data."""
    tool_manager.data.create_document = AsyncMock(return_value={"doc_id": "abc123"})

    result = await tool_manager.create_tool(sample_tool_create)

    assert isinstance(result, Tool)
    assert result.id == "abc123"
    assert result.metadata.created_at is not None
    assert result.metadata.updated_at is not None
    tool_manager.data.create_document.assert_awaited_once()


@pytest.mark.asyncio
async def test_get_tool(tool_manager):
    """Test retrieving a specific tool by its ID."""
    tool_id = "tool-xyz"
    tool_manager.data.get_doc_properties.return_value = {
        "properties": {
            "name": "test_tool",
            "description": "Testing retrieval",
            "type": "api",
            "connection_id": "conn-1",
            "params": {
                "type": "api",
                "method": {
                    "name": "method",
                    "type": "string",
                    "value": "GET",
                    "dynamic": False,
                    "required": True,
                },
                "uri": {
                    "name": "uri",
                    "type": "string",
                    "value": "/v1/test",
                    "dynamic": False,
                    "required": True,
                },
                "params": {},
                "body": {},
            },
            "metadata": {},
        }
    }

    result = await tool_manager.get_tool(tool_id)

    assert isinstance(result, Tool)
    assert result.id == tool_id
    assert result.params.method.value == "GET"
    tool_manager.data.get_doc_properties.assert_awaited_once_with("tools", tool_id)


@pytest.mark.asyncio
async def test_get_tool_404(tool_manager):
    """Test get_tool raises HTTPException when tool is not found."""
    tool_manager.data.get_doc_properties.side_effect = HTTPException(
        status_code=404, detail="Not found"
    )

    with pytest.raises(HTTPException, match="Not found"):
        await tool_manager.get_tool("nonexistent-tool")


@pytest.mark.asyncio
async def test_get_all_tools(tool_manager):
    """Test retrieving a list of all tools."""
    tool_manager.data.get_all_docs.return_value = {
        "docs": [
            {
                "id": "tool-1",
                "name": "tool_one",
                "description": "desc",
                "type": "api",
                "connection_id": "conn",
                "params": {
                    "type": "api",
                    "method": {
                        "name": "method",
                        "type": "string",
                        "value": "GET",
                        "dynamic": False,
                        "required": True,
                    },
                    "uri": {
                        "name": "uri",
                        "type": "string",
                        "value": "/v1/test",
                        "dynamic": False,
                        "required": True,
                    },
                    "params": {},
                    "body": {},
                },
                "metadata": {},
            }
        ]
    }

    result = await tool_manager.get_all_tools(10)

    assert isinstance(result, ToolListResponse)
    assert len(result.tools) == 1
    assert result.tools[0].id == "tool-1"
    tool_manager.data.get_all_docs.assert_awaited_once_with("tools", 10)


@pytest.mark.asyncio
async def test_export_tools(tool_manager):
    """Test exporting tools returns ExportedToolListResponse."""
    tool_manager.data.get_all_docs.return_value = {
        "docs": [
            {
                "id": "tool-1",
                "name": "Tool One",
                "description": "Test export",
                "type": "api",
                "connection_id": "conn",
                "params": {
                    "type": "api",
                    "method": {
                        "name": "method",
                        "type": "string",
                        "value": "POST",
                        "dynamic": False,
                        "required": True,
                    },
                    "uri": {
                        "name": "uri",
                        "type": "string",
                        "value": "/v1/export",
                        "dynamic": False,
                        "required": True,
                    },
                    "params": {},
                    "body": {},
                },
            }
        ]
    }

    result = await tool_manager.export_tools()

    assert isinstance(result, ExportedToolListResponse)
    assert len(result.tools) == 1
    assert result.tools[0].params.method.value == "POST"


@pytest.mark.asyncio
async def test_update_tool(tool_manager, sample_tool_update):
    """Test updating an existing tool's properties."""
    tool_id = "tool-abc"
    tool_manager.data.get_doc_properties.return_value = {
        "properties": {
            "name": "tool-abc",
            "description": "Updated description",
            "type": "api",
            "connection_id": "conn-xyz",
            "params": {
                "type": "api",
                "method": {
                    "name": "method",
                    "type": "string",
                    "value": "POST",
                    "dynamic": False,
                    "required": True,
                },
                "uri": {
                    "name": "uri",
                    "type": "string",
                    "value": "/v1/summarize",
                    "dynamic": False,
                    "required": True,
                },
                "params": {},
                "body": {},
            },
            "metadata": {},
        }
    }

    await tool_manager.update_tool(tool_id, sample_tool_update)
    result = await tool_manager.get_tool(tool_id)

    assert isinstance(result, Tool)
    assert result.id == tool_id
    tool_manager.data.update_document.assert_awaited_once()


@pytest.mark.asyncio
async def test_update_tool_other_http_error(tool_manager, sample_tool_update):
    """Test update_tool propagates non-404 HTTP errors."""
    tool_manager.data.update_document.side_effect = HTTPException(
        status_code=500, detail="Server error"
    )

    with pytest.raises(HTTPException) as exc_info:
        await tool_manager.update_tool("error-tool", sample_tool_update)
    assert exc_info.value.status_code == 500


@pytest.mark.asyncio
async def test_delete_tool(tool_manager):
    """Test deleting a tool from the system."""
    tool_id = "tool-del"
    await tool_manager.delete_tool(tool_id)
    tool_manager.data.delete_document.assert_awaited_once_with("tools", tool_id)


@pytest.mark.asyncio
async def test_delete_tool_missing(tool_manager):
    """Test delete_tool raises HTTPException when tool is not found."""
    tool_manager.data.delete_document.side_effect = HTTPException(
        status_code=404, detail="Not found"
    )

    with pytest.raises(HTTPException, match="Not found"):
        await tool_manager.delete_tool("nonexistent-tool")


@pytest.fixture
def patched_tool_manager():
    """ToolManager with mocked data and connection clients."""
    with patch("app.managers.tools.DataServiceClient", autospec=True), patch(
        "app.managers.tools.ConnectionsServiceClient", autospec=True
    ) as mock_conn_cls:
        mock_conn = AsyncMock()
        mock_conn_cls.return_value = mock_conn
        manager = ToolManager()
        manager.connections_client = mock_conn
        yield manager


@pytest.mark.asyncio
async def test_validate_connection_id_success(patched_tool_manager):
    """Should pass without error when connection ID exists."""
    patched_tool_manager.connections_client.get_connection = AsyncMock(
        return_value={"id": "conn-123"}
    )

    # Should not raise
    await patched_tool_manager._validate_connection_id("conn-123")
    patched_tool_manager.connections_client.get_connection.assert_awaited_once()


@pytest.mark.asyncio
async def test_validate_connection_id_not_found_raises_validation_error(
    patched_tool_manager,
):
    """Should raise HTTPException 422 when connection ID is not found (404)."""
    response = AsyncMock()
    response.status_code = 404
    patched_tool_manager.connections_client.get_connection.side_effect = (
        HTTPStatusError("Not Found", request=AsyncMock(), response=response)
    )

    with pytest.raises(HTTPException) as exc:
        await patched_tool_manager._validate_connection_id("bad-id")

    assert exc.value.status_code == 422
    assert isinstance(exc.value.detail, list)
    assert exc.value.detail[0]["loc"] == ["connection_id"]
    assert "does not exist" in exc.value.detail[0]["msg"]


@pytest.mark.asyncio
async def test_validate_connection_id_retries_and_raises_503(patched_tool_manager):
    """Should retry and raise HTTPException(503) if service is unavailable."""
    patched_tool_manager.connections_client.get_connection.side_effect = (
        ConnectionsServiceUnavailable("service down")
    )

    with pytest.raises(HTTPException) as exc:
        await patched_tool_manager._validate_connection_id("any-id")
    assert exc.value.status_code == 503
    assert "connections service" in exc.value.detail
    assert patched_tool_manager.connections_client.get_connection.call_count == 3


@pytest.mark.asyncio
async def test_validate_connection_id_retries_then_success(patched_tool_manager):
    """Should succeed if the service recovers before 3rd retry."""
    patched_tool_manager.connections_client.get_connection.side_effect = [
        ConnectionsServiceUnavailable("fail 1"),
        ConnectionsServiceUnavailable("fail 2"),
        {"id": "conn-123"},  # Success on 3rd attempt
    ]

    await patched_tool_manager._validate_connection_id("conn-123")
    assert patched_tool_manager.connections_client.get_connection.call_count == 3


@pytest.mark.asyncio
async def test_validate_connection_id_other_http_error_raises_503(patched_tool_manager):
    """Should raise 503 after retries if connection service returns non-404 error."""
    response = AsyncMock()
    response.status_code = 500  # Any non-404 error

    patched_tool_manager.connections_client.get_connection.side_effect = (
        HTTPStatusError("Internal Server Error", request=AsyncMock(), response=response)
    )

    with pytest.raises(HTTPException) as exc:
        await patched_tool_manager._validate_connection_id("some-id")

    assert exc.value.status_code == 503
    assert "connections service" in exc.value.detail.lower()

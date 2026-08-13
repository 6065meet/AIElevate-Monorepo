"""Tests for /active-tools endpoint using MCPServiceClient."""

from unittest.mock import AsyncMock, patch

import pytest
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)
ACTIVE_TOOLS_PATH = "/api/v1/tools/active-tools"

MOCK_MCP_TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "Summarize",
            "description": "Summarize long documents",
            "parameters": {
                "type": "object",
                "properties": {"text": {"type": "string"}},
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "Search",
            "description": "Search across corpora",
            "parameters": {
                "type": "object",
                "properties": {"query": {"type": "string"}},
            },
        },
    },
]


@pytest.mark.asyncio
async def test_get_active_tools_success():
    """Test successful response from /active-tools endpoint."""
    with patch(
        "app.api.v1.endpoints.tools.tool_service.prepare_mcp_tools",
        new_callable=AsyncMock,
        return_value=MOCK_MCP_TOOLS,
    ):
        response = client.get(ACTIVE_TOOLS_PATH)
        assert response.status_code == 200
        body = response.json()
        assert "tools" in body
        assert isinstance(body["tools"], list)
        assert body["tools"][0]["function"]["name"] == "Summarize"


@pytest.mark.asyncio
async def test_get_active_tools_empty_list():
    """Test empty list response from /active-tools endpoint."""
    with patch(
        "app.api.v1.endpoints.tools.tool_service.prepare_mcp_tools",
        new_callable=AsyncMock,
        return_value=[],
    ):
        response = client.get(ACTIVE_TOOLS_PATH)
        assert response.status_code == 200
        assert response.json()["tools"] == []


@pytest.mark.asyncio
async def test_get_active_tools_failure():
    """Test error response from /active-tools endpoint."""
    with patch(
        "app.api.v1.endpoints.tools.tool_service.prepare_mcp_tools",
        new_callable=AsyncMock,
        side_effect=Exception("MCP is unreachable"),
    ):
        response = client.get(ACTIVE_TOOLS_PATH)
        assert response.status_code == 500
        assert "MCP is unreachable" in response.text


@pytest.mark.asyncio
async def test_tool_with_missing_description():
    """Test fallback to default description when missing."""
    tools = [
        {
            "type": "function",
            "function": {
                "name": "NoDescriptionTool",
                "description": None,
                "parameters": {"type": "object", "properties": {}},
            },
        }
    ]
    with patch(
        "app.api.v1.endpoints.tools.tool_service.prepare_mcp_tools",
        new_callable=AsyncMock,
        return_value=tools,
    ):
        response = client.get(ACTIVE_TOOLS_PATH)
        assert response.status_code == 200
        result = response.json()["tools"][0]
        assert result["function"]["name"] == "NoDescriptionTool"


@pytest.mark.asyncio
async def test_tool_with_malformed_parameters():
    """Test tool with malformed inputSchema still serializes."""
    tools = [
        {
            "type": "function",
            "function": {
                "name": "BrokenSchema",
                "description": "This tool has a malformed schema",
                "parameters": "INVALID_SCHEMA",  # string instead of dict
            },
        }
    ]
    with patch(
        "app.api.v1.endpoints.tools.tool_service.prepare_mcp_tools",
        new_callable=AsyncMock,
        return_value=tools,
    ):
        response = client.get(ACTIVE_TOOLS_PATH)
        assert response.status_code == 200
        tool = response.json()["tools"][0]
        assert tool["function"]["parameters"] == "INVALID_SCHEMA"


@pytest.mark.asyncio
async def test_duplicate_tool_names_allowed():
    """Ensure endpoint can return multiple tools with the same name."""
    duplicate_tools = [MOCK_MCP_TOOLS[0], MOCK_MCP_TOOLS[0]]
    with patch(
        "app.api.v1.endpoints.tools.tool_service.prepare_mcp_tools",
        new_callable=AsyncMock,
        return_value=duplicate_tools,
    ):
        response = client.get(ACTIVE_TOOLS_PATH)
        assert response.status_code == 200
        tools = response.json()["tools"]
        assert len(tools) == 2
        assert tools[0]["function"]["name"] == tools[1]["function"]["name"]


@pytest.mark.asyncio
async def test_tool_response_timeout_simulation():
    """Simulate tool listing timing out or hanging."""

    async def fake_slow_prepare():
        import asyncio

        await asyncio.sleep(0.1)
        raise TimeoutError("Timeout while fetching tools")

    with patch(
        "app.api.v1.endpoints.tools.tool_service.prepare_mcp_tools",
        new_callable=AsyncMock,
        side_effect=fake_slow_prepare,
    ):
        response = client.get(ACTIVE_TOOLS_PATH)
        assert response.status_code == 500
        assert "Timeout while fetching tools" in response.text

"""Test suite for MCPServiceClient in app/services/mcp.py."""

from unittest.mock import AsyncMock, MagicMock, patch

import pytest


class MockContent:
    """Mock class for tool response content."""

    def __init__(self, text):
        """Initialize mock content with text."""
        self.text = text


def test_tool_call_to_dict_from_dict(mcp_service):
    """Test tool call conversion from dict to dict."""
    tool_call = {
        "id": "call_123",
        "type": "function",
        "function": {"name": "test", "arguments": '{"x":1}'},
    }
    result = mcp_service.tool_call_to_dict(tool_call)
    assert result == tool_call


def test_tool_call_to_dict_from_object(mcp_service):
    """Test tool call conversion from object to dict."""
    obj = MagicMock()
    obj.id = "call_abc"
    obj.type = "function"
    obj.function.name = "func"
    obj.function.arguments = '{"a": 1}'
    result = mcp_service.tool_call_to_dict(obj)
    assert result["id"] == "call_abc"
    assert result["function"]["name"] == "func"


@pytest.mark.asyncio
async def test_execute_tool_call_success(mcp_service):
    """Test successful tool execution."""
    tool_call = {
        "id": "call_tool",
        "function": {"name": "my_tool", "arguments": '{"param": "value"}'},
    }

    mock_result = MockContent("result here")

    with patch("app.services.mcp.Client") as mock_client_cls:
        mock_client = AsyncMock()
        mock_client_cls.return_value.__aenter__.return_value = mock_client
        mock_client.call_tool.return_value = mock_result

        response = await mcp_service.execute_tool_call(tool_call)

    assert response["role"] == "tool"
    assert response["name"] == "my_tool"
    assert "result here" in response["content"]


@pytest.mark.asyncio
async def test_execute_tool_call_invalid_json(mcp_service):
    """Test tool execution with invalid JSON arguments."""
    tool_call = {
        "id": "call_broken",
        "function": {"name": "broken", "arguments": "not_json"},
    }

    response = await mcp_service.execute_tool_call(tool_call)
    assert "ERROR" in response["content"]
    assert response["tool_call_id"] == "call_broken"


@pytest.mark.asyncio
async def test_execute_tool_call_failure(mcp_service):
    """Test tool execution failure scenarios."""
    tool_call = {
        "id": "call_fail",
        "function": {"name": "fail_tool", "arguments": '{"x":1}'},
    }

    with patch("app.services.mcp.Client") as mock_client_cls:
        mock_client = AsyncMock()
        mock_client_cls.return_value.__aenter__.return_value = mock_client
        mock_client.call_tool.side_effect = Exception("Failure!")

        response = await mcp_service.execute_tool_call(tool_call)

    assert "ERROR" in response["content"]
    assert response["name"] == "fail_tool"


@pytest.mark.asyncio
async def test_execute_all_tool_calls_parallel(mcp_service):
    """Test executing multiple tool calls in parallel."""
    calls = [
        {
            "id": "call_1",
            "function": {"name": "tool1", "arguments": '{"p":1}'},
        },
        {
            "id": "call_2",
            "function": {"name": "tool2", "arguments": '{"q":2}'},
        },
    ]

    with patch.object(
        mcp_service,
        "execute_tool_call",
        side_effect=lambda x: {
            "role": "tool",
            "content": f"done {x['function']['name']}",
            "tool_call_id": x["id"],
            "name": x["function"]["name"],
        },
    ) as mock_exec:
        results = await mcp_service.execute_all_tool_calls(calls)

    assert len(results) == 2
    assert results[0]["name"] == "tool1"
    assert results[1]["name"] == "tool2"
    assert mock_exec.call_count == 2


def test_create_assistant_message(mcp_service):
    """Test assistant message creation with tool calls."""
    calls = [
        {
            "id": "call_a",
            "type": "function",
            "function": {"name": "tool", "arguments": '{"x": 1}'},
        }
    ]
    message = mcp_service.create_assistant_message("Assistant says hi", calls)
    assert message["role"] == "assistant"
    assert message["content"] == "Assistant says hi"
    assert message["tool_calls"][0]["function"]["name"] == "tool"


@pytest.mark.asyncio
async def test_prepare_mcp_tools_success(mcp_service):
    """Test successful MCP tool preparation for OpenAI API."""
    mock_tool = MagicMock()
    mock_tool.name = "tool_a"
    mock_tool.description = "does things"
    mock_tool.inputSchema = {"type": "object"}

    with patch("app.services.mcp.Client") as mock_client_cls:
        mock_client = AsyncMock()
        mock_client_cls.return_value.__aenter__.return_value = mock_client
        mock_client.list_tools.return_value = [mock_tool]

        tools = await mcp_service.prepare_mcp_tools()

    assert len(tools) == 1
    assert tools[0]["function"]["name"] == "tool_a"


@pytest.mark.asyncio
async def test_prepare_mcp_tools_failure(mcp_service):
    """Test MCP tool preparation failures."""
    with patch("app.services.mcp.Client") as mock_client_cls:
        mock_client = AsyncMock()
        mock_client_cls.return_value.__aenter__.return_value = mock_client
        mock_client.list_tools.side_effect = Exception("fail")

        with pytest.raises(RuntimeError, match="Tool preparation error"):
            await mcp_service.prepare_mcp_tools()


def test_format_result_content_variants(mcp_service):
    """Test result content formatting variants."""
    # List of text objects
    list_result = [MockContent("one"), MockContent("two")]
    assert mcp_service._format_result_content(list_result) == "one two"

    # Dict with result
    assert mcp_service._format_result_content({"result": "ok"}) == "ok"

    # Dict with error fallback
    assert mcp_service._format_result_content({"error": "fail"}) == "fail"

    # Dict with no result/error
    assert mcp_service._format_result_content({"foo": "bar"}) == "{'foo': 'bar'}"

    # Single text object
    assert mcp_service._format_result_content(MockContent("textual")) == "textual"

    # Raw string
    assert mcp_service._format_result_content("raw") == "raw"

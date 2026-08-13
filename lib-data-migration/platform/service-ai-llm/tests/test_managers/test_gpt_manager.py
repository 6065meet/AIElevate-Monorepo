"""Test suite for GPTManager in app/gpt_managers/gpt.py."""

from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.managers.gpt import GPTManager


def test_gpt_gpt_manager_init_creates_clients():
    """Test that the GPTManager initializes LLM and MCP clients."""
    mgr = GPTManager()
    assert mgr.llm_client is not None
    assert mgr.mcp_client is not None


@pytest.mark.asyncio
async def test_handle_conversation_basic_response(gpt_manager):
    """Test that the handle_conversation method returns the expected response."""
    gpt_manager.llm_client.send_chat_completion = AsyncMock()
    gpt_manager.llm_client.send_chat_completion.return_value.choices = [
        MagicMock(message=MagicMock(content="Hello from GPT"))
    ]
    response = await gpt_manager.handle_conversation("Hello")
    assert response == "Hello from GPT"


@pytest.mark.asyncio
async def test_handle_conversation_json_formatting(gpt_manager):
    """Test that the handle_conversation method returns the expected response."""
    gpt_manager.llm_client.send_chat_completion = AsyncMock()
    gpt_manager.llm_client.send_chat_completion.return_value.choices = [
        MagicMock(message=MagicMock(content='{"json": "data"}'))
    ]
    response = await gpt_manager.handle_conversation("Hi", json_response=True)
    assert '{"json": "data"}' in response


@pytest.mark.asyncio
async def test_handle_conversation_handles_value_error(gpt_manager):
    """Test that the handle_conversation method returns the expected response."""
    gpt_manager.llm_client.send_chat_completion = AsyncMock(
        side_effect=ValueError("bad input")
    )
    with pytest.raises(ValueError):
        await gpt_manager.handle_conversation("oops")


@pytest.mark.asyncio
async def test_handle_conversation_handles_unexpected_exception(gpt_manager):
    """Test that the handle_conversation method returns the expected response."""
    gpt_manager.llm_client.send_chat_completion = AsyncMock(
        side_effect=Exception("unexpected")
    )
    with pytest.raises(Exception) as excinfo:
        await gpt_manager.handle_conversation("fail")
    assert "AI processing error" in str(excinfo.value)


@pytest.mark.asyncio
async def test_handle_conversation_with_mcp_success(gpt_manager):
    """Test that the handle_conversation method returns the expected response."""
    tools = [
        {
            "type": "function",
            "function": {"name": "test", "description": "d", "parameters": {}},
        }
    ]
    gpt_manager.mcp_client.prepare_mcp_tools = AsyncMock(return_value=tools)
    gpt_manager._process_with_tools = AsyncMock(return_value="Final answer")
    response = await gpt_manager.handle_conversation("Tool this", use_mcp=True)
    assert response == "Final answer"


@pytest.mark.asyncio
async def test_handle_conversation_mcp_tool_preparation_fails(gpt_manager):
    """Test that the handle_conversation method returns the expected response."""
    gpt_manager.mcp_client.prepare_mcp_tools = AsyncMock(
        side_effect=Exception("load fail")
    )
    with pytest.raises(RuntimeError):
        await gpt_manager.handle_conversation("fail", use_mcp=True)


@pytest.mark.asyncio
async def test_process_with_tools_completes_on_final_message(gpt_manager):
    """Test that the _process_with_tools method returns the expected response."""
    response_mock = MagicMock()
    response_mock.choices = [
        MagicMock(message=MagicMock(content="Done!", tool_calls=None))
    ]
    gpt_manager.llm_client.send_chat_completion = AsyncMock(return_value=response_mock)
    result = await gpt_manager._process_with_tools(
        {"messages": [], "tools": [], "tool_choice": "auto"}
    )
    assert result == "Done!"


@pytest.mark.asyncio
async def test_process_with_tools_handles_xml_tool_calls(gpt_manager):
    """Test that the _process_with_tools method returns the expected response."""
    xml_call = {
        "function": {"name": "tool", "arguments": "{}"},
        "id": "call_tool_0",
        "type": "function",
    }
    response_mock = MagicMock()
    response_mock.choices = [
        MagicMock(
            message=MagicMock(
                content='<tool_call>{"name": "tool", "arguments": {}}</tool_call>',
                tool_calls=[xml_call],
            )
        )
    ]

    with patch("app.managers.gpt.extract_xml_tool_calls", return_value=[xml_call]):
        gpt_manager.llm_client.send_chat_completion = AsyncMock(
            return_value=response_mock
        )
        gpt_manager.mcp_client.execute_all_tool_calls = AsyncMock(return_value=[])
        gpt_manager.mcp_client.create_assistant_message = MagicMock(
            return_value={"role": "assistant", "content": "", "tool_calls": [xml_call]}
        )

        result = await gpt_manager._process_with_tools(
            {"messages": [], "tools": [], "tool_choice": "auto"}
        )
        assert isinstance(result, str)


@pytest.mark.asyncio
async def test_process_with_tools_reaches_max_iterations(gpt_manager):
    """Test that the _process_with_tools method returns the expected response."""
    tool_call = {
        "function": {"name": "t", "arguments": "{}"},
        "id": "call_t_0",
        "type": "function",
    }
    msg_mock = MagicMock(content="tool call", tool_calls=[tool_call])
    response_mock = MagicMock()
    response_mock.choices = [MagicMock(message=msg_mock)]

    gpt_manager.llm_client.send_chat_completion = AsyncMock(return_value=response_mock)
    gpt_manager.mcp_client.execute_all_tool_calls = AsyncMock(return_value=[])
    gpt_manager.mcp_client.create_assistant_message = MagicMock(
        return_value={"role": "assistant", "content": "", "tool_calls": [tool_call]}
    )

    result = await gpt_manager._process_with_tools(
        {"messages": [], "tools": [], "tool_choice": "auto"}
    )
    assert "Maximum tool iterations" in result


@pytest.mark.asyncio
async def test_process_with_tools_fails_mid_iteration(gpt_manager):
    """Test that the _process_with_tools method returns the expected response."""
    gpt_manager.llm_client.send_chat_completion = AsyncMock(
        side_effect=Exception("mid-fail")
    )
    result = await gpt_manager._process_with_tools(
        {"messages": [], "tools": [], "tool_choice": "auto"}
    )
    assert "SYSTEM ERROR" in result


@pytest.mark.asyncio
async def test_stream_conversation_to_websocket_delegates_to_client(gpt_manager):
    """Test that the stream_conversation_to_websocket method returns the expected."""
    mock_ws = AsyncMock()
    gpt_manager.llm_client.stream_to_websocket = AsyncMock()
    await gpt_manager.stream_conversation_to_websocket("Say hi", mock_ws)
    gpt_manager.llm_client.stream_to_websocket.assert_awaited_once()


@pytest.mark.asyncio
async def test_stream_conversation_to_rest_delegates_to_client(gpt_manager):
    """Test that the stream_conversation_to_rest method returns the expected."""
    gpt_manager.llm_client.stream_to_rest = AsyncMock(return_value="streamed text")
    result = await gpt_manager.stream_conversation_to_rest("stream it")
    assert result == "streamed text"


@pytest.mark.asyncio
async def test_handle_conversation_strips_think_prefix(gpt_manager):
    """Test that the fixed <think> prefix is stripped from the response."""
    gpt_manager.llm_client.send_chat_completion = AsyncMock()
    gpt_manager.llm_client.send_chat_completion.return_value.choices = [
        MagicMock(message=MagicMock(content="<think>\n\n</think>\n\nFinal result."))
    ]
    response = await gpt_manager.handle_conversation(
        "reasoning test", json_response=False
    )
    assert response == "Final result."


@pytest.mark.asyncio
async def test_handle_conversation_retains_response_without_think_prefix(gpt_manager):
    """Test that the response is unchanged if the <think> prefix is not present."""
    gpt_manager.llm_client.send_chat_completion = AsyncMock()
    gpt_manager.llm_client.send_chat_completion.return_value.choices = [
        MagicMock(message=MagicMock(content="Already clean response."))
    ]
    response = await gpt_manager.handle_conversation("clean test", json_response=False)
    assert response == "Already clean response."


@pytest.mark.asyncio
async def test_handle_conversation_does_not_strip_think_prefix_on_json(gpt_manager):
    """Ensure <think> prefix is preserved when json_response=True."""
    gpt_manager.llm_client.send_chat_completion = AsyncMock()
    gpt_manager.llm_client.send_chat_completion.return_value.choices = [
        MagicMock(message=MagicMock(content='<think>\n\n</think>\n\n{"key": "value"}'))
    ]
    response = await gpt_manager.handle_conversation("json case", json_response=True)
    assert response.startswith("<think>")

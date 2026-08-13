"""Unit tests for GPTManager with metrics instrumentation."""

from unittest.mock import AsyncMock, MagicMock

import pytest

from app.managers.gpt import GPTManager


@pytest.fixture
def mock_llm_client():
    """Mock GPTServiceClient."""
    mock_client = MagicMock()
    mock_response = MagicMock()
    mock_choice = MagicMock()
    mock_message = MagicMock()
    mock_message.content = "Test response from LLM"
    mock_choice.message = mock_message
    mock_response.choices = [mock_choice]
    mock_client.send_chat_completion = AsyncMock(return_value=mock_response)
    mock_client.stream_to_rest = AsyncMock(return_value="Streaming response")
    mock_client.stream_to_websocket = AsyncMock()
    return mock_client


@pytest.fixture
def mock_mcp_client():
    """Mock MCPServiceClient."""
    mock_client = MagicMock()
    mock_client.prepare_mcp_tools = AsyncMock(return_value=[])
    return mock_client


@pytest.fixture
def gpt_manager_with_mocks(mock_llm_client, mock_mcp_client):
    """GPTManager with mocked dependencies."""
    manager = GPTManager()
    manager.llm_client = mock_llm_client
    manager.mcp_client = mock_mcp_client
    return manager


class TestGPTManagerMetrics:
    """Test suite for GPTManager metrics integration."""

    @pytest.mark.asyncio
    async def test_handle_conversation_without_mcp_passes_correct_flag(
        self, gpt_manager_with_mocks
    ):
        """Test that handle_conversation passes correct MCP flag to service client."""
        response = await gpt_manager_with_mocks.handle_conversation(
            user_message="Hello",
            use_mcp=False,
        )

        assert response == "Test response from LLM"
        
        # Verify that send_chat_completion was called with mcp_enabled=False
        gpt_manager_with_mocks.llm_client.send_chat_completion.assert_called_once()
        call_args = gpt_manager_with_mocks.llm_client.send_chat_completion.call_args
        assert call_args[1]["mcp_enabled"] is False
        
        # Verify that messages are passed correctly
        assert "messages" in call_args[1]
        assert len(call_args[1]["messages"]) == 2
        assert call_args[1]["messages"][0]["role"] == "system"
        assert call_args[1]["messages"][1]["role"] == "user"

    @pytest.mark.asyncio
    async def test_handle_conversation_with_mcp_uses_tool_processing(
        self, gpt_manager_with_mocks
    ):
        """Test that handle_conversation with MCP uses the tool processing path."""
        # Mock _process_with_tools method
        gpt_manager_with_mocks._process_with_tools = AsyncMock(
            return_value="MCP tool response"
        )

        response = await gpt_manager_with_mocks.handle_conversation(
            user_message="Hello",
            use_mcp=True,
        )

        assert response == "MCP tool response"
        
        # Verify that _process_with_tools was called
        gpt_manager_with_mocks._process_with_tools.assert_called_once()

    @pytest.mark.asyncio
    async def test_process_with_tools_passes_mcp_enabled_flag(
        self, gpt_manager_with_mocks
    ):
        """Test that _process_with_tools passes MCP enabled flag to service client."""
        # Setup mock tool response
        mock_response = MagicMock()
        mock_message = MagicMock()
        mock_message.content = "Tool response"
        mock_message.tool_calls = None  # No tool calls to avoid iteration
        mock_choice = MagicMock()
        mock_choice.message = mock_message
        mock_response.choices = [mock_choice]
        
        gpt_manager_with_mocks.llm_client.send_chat_completion.return_value = (
            mock_response
        )

        payload = {
            "messages": [{"role": "user", "content": "Test"}],
            "tools": [],
            "tool_choice": "auto",
        }

        response = await gpt_manager_with_mocks._process_with_tools(payload)

        assert response == "Tool response"
        
        # Verify that send_chat_completion was called with mcp_enabled=True
        gpt_manager_with_mocks.llm_client.send_chat_completion.assert_called_once()
        call_args = gpt_manager_with_mocks.llm_client.send_chat_completion.call_args
        assert call_args[1]["mcp_enabled"] is True

    @pytest.mark.asyncio
    async def test_stream_conversation_to_rest_passes_mcp_flag(
        self, gpt_manager_with_mocks
    ):
        """Test that stream_conversation_to_rest passes MCP flag correctly."""
        response = await gpt_manager_with_mocks.stream_conversation_to_rest(
            "Test message", mcp_enabled=True
        )

        assert response == "Streaming response"
        
        # Verify that stream_to_rest was called with mcp_enabled=True
        gpt_manager_with_mocks.llm_client.stream_to_rest.assert_called_once_with(
            "Test message", mcp_enabled=True
        )

    @pytest.mark.asyncio
    async def test_stream_conversation_to_websocket_passes_mcp_flag(
        self, gpt_manager_with_mocks
    ):
        """Test that stream_conversation_to_websocket passes MCP flag correctly."""
        mock_websocket = MagicMock()
        
        await gpt_manager_with_mocks.stream_conversation_to_websocket(
            "Test message", mock_websocket, mcp_enabled=False
        )
        
        # Verify that stream_to_websocket was called with mcp_enabled=False
        gpt_manager_with_mocks.llm_client.stream_to_websocket.assert_called_once_with(
            "Test message", mock_websocket, mcp_enabled=False
        )

    @pytest.mark.asyncio
    async def test_handle_conversation_json_response_mode(
        self, gpt_manager_with_mocks
    ):
        """Test that handle_conversation works with JSON response mode."""
        response = await gpt_manager_with_mocks.handle_conversation(
            user_message="Hello",
            json_response=True,
            use_mcp=False,
        )

        assert response == "Test response from LLM"
        
        # Verify that send_chat_completion was called
        gpt_manager_with_mocks.llm_client.send_chat_completion.assert_called_once()

    @pytest.mark.asyncio
    async def test_handle_conversation_error_handling(
        self, gpt_manager_with_mocks
    ):
        """Test that handle_conversation properly handles and propagates errors."""
        gpt_manager_with_mocks.llm_client.send_chat_completion.side_effect = (
            ValueError("Service error")
        )

        with pytest.raises(ValueError, match="Invalid input: Service error"):
            await gpt_manager_with_mocks.handle_conversation(
                user_message="Hello",
                use_mcp=False,
            )

    @pytest.mark.asyncio
    async def test_handle_conversation_mcp_error_handling(
        self, gpt_manager_with_mocks
    ):
        """Test that handle_conversation handles MCP tool errors properly."""
        gpt_manager_with_mocks.mcp_client.prepare_mcp_tools.side_effect = (
            Exception("MCP error")
        )

        with pytest.raises(RuntimeError, match="MCP tool processing error: MCP error"):
            await gpt_manager_with_mocks.handle_conversation(
                user_message="Hello",
                use_mcp=True,
            )

    @pytest.mark.asyncio
    async def test_handle_conversation_think_mode_disabled(
        self, gpt_manager_with_mocks
    ):
        """Test that handle_conversation appends /no_think when think=False."""
        await gpt_manager_with_mocks.handle_conversation(
            user_message="Hello",
            think=False,
            use_mcp=False,
        )

        # Verify that the message was modified to include /no_think
        call_args = gpt_manager_with_mocks.llm_client.send_chat_completion.call_args
        messages = call_args[1]["messages"]
        user_message = next(msg for msg in messages if msg["role"] == "user")
        assert "/no_think" in user_message["content"]

    @pytest.mark.asyncio
    async def test_handle_conversation_think_mode_enabled(
        self, gpt_manager_with_mocks
    ):
        """Test that handle_conversation doesn't modify message when think=True."""
        await gpt_manager_with_mocks.handle_conversation(
            user_message="Hello",
            think=True,
            use_mcp=False,
        )

        # Verify that the message was not modified
        call_args = gpt_manager_with_mocks.llm_client.send_chat_completion.call_args
        messages = call_args[1]["messages"]
        user_message = next(msg for msg in messages if msg["role"] == "user")
        assert "/no_think" not in user_message["content"]
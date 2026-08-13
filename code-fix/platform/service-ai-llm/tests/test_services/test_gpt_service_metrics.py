"""Unit tests for the instrumented GPTServiceClient with metrics."""

from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.services.gpt import GPTServiceClient


@pytest.fixture
def mock_openai_client():
    """Mock AsyncOpenAI client."""
    mock_client = MagicMock()
    mock_response = MagicMock()
    mock_choice = MagicMock()
    mock_message = MagicMock()
    mock_message.content = "Test response"
    mock_choice.message = mock_message
    mock_response.choices = [mock_choice]
    mock_client.chat.completions.create = AsyncMock(return_value=mock_response)
    return mock_client


@pytest.fixture
def gpt_service_with_mock_client(mock_openai_client):
    """GPTServiceClient with mocked OpenAI client."""
    service = GPTServiceClient(
        api_key="test-key",
        endpoint="http://test-endpoint",
        model_name="test-model",
        temperature=0.7,
        max_tokens=512,
    )
    service.client = mock_openai_client
    return service


@pytest.fixture
def mock_metrics_collector():
    """Mock the metrics collector."""
    with patch("app.services.gpt.metrics_collector") as mock:
        # Create a proper async context manager mock
        async_context_mock = AsyncMock()
        async_context_mock.__aenter__ = AsyncMock(return_value=None)
        async_context_mock.__aexit__ = AsyncMock(return_value=None)
        mock.time_vllm_request.return_value = async_context_mock
        
        mock.record_stream_first_token = MagicMock()
        mock.record_stream_total_duration = MagicMock()
        yield mock


class TestGPTServiceClientMetrics:
    """Test suite for GPTServiceClient metrics instrumentation."""

    @pytest.mark.asyncio
    async def test_send_chat_completion_records_metrics(
        self, gpt_service_with_mock_client, mock_metrics_collector
    ):
        """Test that send_chat_completion records metrics correctly."""
        messages = [{"role": "user", "content": "Hello"}]

        result = await gpt_service_with_mock_client.send_chat_completion(
            messages=messages,
            stream=False,
            mcp_enabled=True,
        )

        # Verify metrics were called with correct parameters
        mock_metrics_collector.time_vllm_request.assert_called_once_with(
            model_name="test-model",
            mcp_enabled=True,
            request_type="completion",
            stream_mode=False,
        )

        # Verify OpenAI client was called
        gpt_service_with_mock_client.client.chat.completions.create.assert_called_once()
        assert result is not None

    @pytest.mark.asyncio
    async def test_send_chat_completion_with_tools_metrics(
        self, gpt_service_with_mock_client, mock_metrics_collector
    ):
        """Test that send_chat_completion records correct request type for tools."""
        messages = [{"role": "user", "content": "Hello"}]
        tools = [{"type": "function", "function": {"name": "test_tool"}}]

        await gpt_service_with_mock_client.send_chat_completion(
            messages=messages,
            stream=True,
            mcp_enabled=False,
            tools=tools,
        )

        # Verify metrics were called with tool_completion type
        mock_metrics_collector.time_vllm_request.assert_called_once_with(
            model_name="test-model",
            mcp_enabled=False,
            request_type="tool_completion",
            stream_mode=True,
        )

    @pytest.mark.asyncio
    async def test_stream_to_rest_records_streaming_metrics(
        self, gpt_service_with_mock_client, mock_metrics_collector
    ):
        """Test that stream_to_rest records streaming metrics."""
        # Mock streaming response
        mock_chunk1 = MagicMock()
        mock_chunk1.choices = [MagicMock()]
        mock_chunk1.choices[0].delta.content = "Hello"
        
        mock_chunk2 = MagicMock()
        mock_chunk2.choices = [MagicMock()]
        mock_chunk2.choices[0].delta.content = " world"
        
        mock_chunk3 = MagicMock()
        mock_chunk3.choices = [MagicMock()]
        mock_chunk3.choices[0].delta.content = None  # End of stream
        
        async def mock_stream_generator():
            yield mock_chunk1
            yield mock_chunk2
            yield mock_chunk3

        gpt_service_with_mock_client.client.chat.completions.create.return_value = (
            mock_stream_generator()
        )

        result = await gpt_service_with_mock_client.stream_to_rest(
            "Test message", mcp_enabled=True
        )

        # Verify the result
        assert result == "Hello world"

        # Verify metrics were recorded
        mock_metrics_collector.record_stream_first_token.assert_called_once()
        mock_metrics_collector.record_stream_total_duration.assert_called_once()
        
        # Verify the parameters passed to metrics
        first_token_call = mock_metrics_collector.record_stream_first_token.call_args
        assert first_token_call[1]["model_name"] == "test-model"
        assert first_token_call[1]["mcp_enabled"] is True
        assert first_token_call[1]["duration"] > 0

        total_duration_call = (
            mock_metrics_collector.record_stream_total_duration.call_args
        )
        assert total_duration_call[1]["model_name"] == "test-model"
        assert total_duration_call[1]["mcp_enabled"] is True
        assert total_duration_call[1]["duration"] > 0

    @pytest.mark.asyncio
    async def test_stream_to_websocket_records_streaming_metrics(
        self, gpt_service_with_mock_client, mock_metrics_collector
    ):
        """Test that stream_to_websocket records streaming metrics."""
        # Mock WebSocket
        mock_websocket = MagicMock()
        mock_websocket.send_text = AsyncMock()
        mock_websocket.close = AsyncMock()  # Make close async-compatible

        # Mock streaming response
        mock_chunk = MagicMock()
        mock_chunk.choices = [MagicMock()]
        mock_chunk.choices[0].delta.content = "Test content"
        
        async def mock_stream_generator():
            yield mock_chunk

        gpt_service_with_mock_client.client.chat.completions.create.return_value = (
            mock_stream_generator()
        )

        await gpt_service_with_mock_client.stream_to_websocket(
            "Test message", mock_websocket, mcp_enabled=False
        )

        # Verify metrics were recorded
        mock_metrics_collector.record_stream_first_token.assert_called_once()
        mock_metrics_collector.record_stream_total_duration.assert_called_once()

    @pytest.mark.asyncio
    async def test_stream_error_handling(
        self, gpt_service_with_mock_client, mock_metrics_collector
    ):
        """Test that streaming methods handle errors gracefully."""
        # Mock an error in the OpenAI client
        gpt_service_with_mock_client.client.chat.completions.create.side_effect = (
            Exception("API Error")
        )

        result = await gpt_service_with_mock_client.stream_to_rest(
            "Test message", mcp_enabled=False
        )

        # Should return error message
        assert "Error: API Error" in result

    @pytest.mark.asyncio 
    async def test_send_chat_completion_error_propagation(
        self, gpt_service_with_mock_client, mock_metrics_collector
    ):
        """Test that errors in send_chat_completion are properly propagated."""
        messages = [{"role": "user", "content": "Hello"}]
        
        gpt_service_with_mock_client.client.chat.completions.create.side_effect = (
            ValueError("Test error")
        )

        with pytest.raises(ValueError, match="Test error"):
            await gpt_service_with_mock_client.send_chat_completion(
                messages=messages,
                stream=False,
                mcp_enabled=False,
            )
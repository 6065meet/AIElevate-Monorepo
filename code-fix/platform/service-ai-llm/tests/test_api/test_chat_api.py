"""Tests for the WebSocket GPT chat endpoint."""

from unittest.mock import AsyncMock, patch

import pytest
from fastapi import WebSocketDisconnect

from app.api.v1.endpoints import chat

TEST_MESSAGE = "Tell me a joke"
TEST_REPLY = "Why did the chicken cross the road?"


@pytest.mark.timeout(2)
def test_websocket_chat_stream_success(test_client):
    """Test full WebSocket chat cycle with one message exchange."""
    mock_stream = AsyncMock()
    mock_stream.return_value = None

    with patch.object(
        chat.gpt_manager,
        "stream_conversation_to_websocket",
        mock_stream,
    ), test_client.websocket_connect("/api/v1/chat") as websocket:
        websocket.send_text(TEST_MESSAGE)

        # Trigger shutdown by closing the socket after one message
        websocket.close()

        mock_stream.assert_awaited_once()
        args, kwargs = mock_stream.await_args
        assert args[0] == TEST_MESSAGE


@pytest.mark.asyncio
async def test_websocket_chat_disconnect_handling(test_client, caplog):
    """Ensure graceful handling of client disconnection."""
    with patch.object(
        chat.gpt_manager,
        "stream_conversation_to_websocket",
        new_callable=AsyncMock,
    ) as mock_stream, patch.object(
        chat.WebSocket, "receive_text", side_effect=WebSocketDisconnect
    ):
        with test_client.websocket_connect("/api/v1/chat") as websocket:
            websocket.close()

        # Disconnects should be logged
        disconnect_logs = [r for r in caplog.messages if "disconnected" in r.lower()]
        assert any(disconnect_logs)
        mock_stream.assert_not_awaited()


@pytest.mark.asyncio
async def test_websocket_chat_error_handling(test_client):
    """Test that exceptions in GPTManager cause WebSocket to close."""
    with patch.object(
        chat.gpt_manager,
        "stream_conversation_to_websocket",
        new_callable=AsyncMock,
        side_effect=RuntimeError("streaming failure"),
    ), test_client.websocket_connect("/api/v1/chat") as websocket:
        websocket.send_text(TEST_MESSAGE)
        with pytest.raises(WebSocketDisconnect):
            websocket.receive_text()  # Will be forcibly closed by the server

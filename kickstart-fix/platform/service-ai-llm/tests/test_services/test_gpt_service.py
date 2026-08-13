"""Test suite for GPTServiceClient in app/services/gpt.py."""

import json
from unittest.mock import AsyncMock, MagicMock

import pytest


@pytest.mark.asyncio
async def test_send_chat_completion_builds_payload(gpt_service):
    """Ensure payload is constructed and sent correctly."""
    mock_response = {"id": "chatcmpl-mock"}
    mock_create = AsyncMock(return_value=mock_response)

    gpt_service.client.chat.completions.create = mock_create

    messages = [{"role": "user", "content": "Hello"}]
    result = await gpt_service.send_chat_completion(
        messages, stream=False, stop=["END"]
    )

    assert result == mock_response
    mock_create.assert_awaited_once()
    kwargs = mock_create.call_args.kwargs

    assert kwargs["model"] == "gpt-test"
    assert kwargs["messages"] == messages
    assert kwargs["stream"] is False
    assert kwargs["stop"] == ["END"]


@pytest.mark.asyncio
async def test_stream_to_rest_accumulates_output(gpt_service):
    """Test full response construction during stream-to-REST."""
    mock_chunks = [
        MagicMock(choices=[MagicMock(delta=MagicMock(content="Hello "))]),
        MagicMock(choices=[MagicMock(delta=MagicMock(content="world!"))]),
    ]

    async def fake_stream():
        for chunk in mock_chunks:
            yield chunk

    gpt_service.send_chat_completion = AsyncMock(return_value=fake_stream())
    result = await gpt_service.stream_to_rest("Hi")
    assert result == "Hello world!"


@pytest.mark.asyncio
async def test_stream_to_rest_handles_exception(gpt_service):
    """Test REST streaming returns error string on failure."""
    gpt_service.send_chat_completion = AsyncMock(side_effect=Exception("LLM failed"))
    result = await gpt_service.stream_to_rest("fail me")
    assert "Error: LLM failed" in result


@pytest.mark.asyncio
async def test_stream_to_websocket_sends_chunks(gpt_service):
    """Test that streaming to WebSocket sends all data chunks."""
    mock_chunks = [
        MagicMock(choices=[MagicMock(delta=MagicMock(content="First "))]),
        MagicMock(choices=[MagicMock(delta=MagicMock(content="chunk"))]),
    ]

    async def fake_stream():
        for chunk in mock_chunks:
            yield chunk

    gpt_service.send_chat_completion = AsyncMock(return_value=fake_stream())

    mock_websocket = AsyncMock()

    await gpt_service.stream_to_websocket("Stream it", mock_websocket)

    assert mock_websocket.send_text.call_count == 3
    sent = [
        json.loads(call.args[0]) for call in mock_websocket.send_text.call_args_list
    ]
    assert sent[0]["reply"].startswith("First")
    assert sent[1]["reply"].startswith("chunk")
    assert sent[2]["is_final_chunk"] is True


@pytest.mark.asyncio
async def test_stream_to_websocket_closes_on_error(gpt_service):
    """Test WebSocket closes on exception."""
    gpt_service.send_chat_completion = AsyncMock(side_effect=Exception("Boom"))
    mock_websocket = AsyncMock()

    await gpt_service.stream_to_websocket("Fail now", mock_websocket)
    mock_websocket.close.assert_awaited_once()

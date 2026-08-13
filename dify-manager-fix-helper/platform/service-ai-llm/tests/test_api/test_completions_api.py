"""Tests for the Completions REST endpoints."""

import asyncio
from unittest.mock import AsyncMock, patch

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.api.v1.endpoints import completions

# Build a minimal app just for this router (no prefix to keep paths as defined)
app = FastAPI()
app.include_router(completions.router, prefix="/api/v1/chat/completions")

client = TestClient(app)


@pytest.mark.asyncio
async def test_non_stream_success():
    """Test successful non-streaming chat completion."""
    expected = {
        "id": "chatcmpl-1",
        "model": "test-model",
        "created": 1,
        "choices": [
            {
                "index": 0,
                "message": {"role": "assistant", "content": "OK", "tool_calls": []},
                "finish_reason": "stop",
            }
        ],
        "usage": {
            "prompt_tokens": None,
            "completion_tokens": None,
            "total_tokens": None,
        },
    }
    with patch.object(completions, "_manager") as mgr:
        mgr.chat = AsyncMock(return_value=expected)

        resp = client.post(
            "/api/v1/chat/completions",
            json={"messages": [{"role": "user", "content": "Hello"}]},
        )

    assert resp.status_code == 200
    assert resp.json() == expected
    mgr.chat.assert_awaited_once()


@pytest.mark.asyncio
async def test_non_stream_missing_messages_400():
    """Test missing `messages` field in non-streaming request."""
    resp = client.post("/api/v1/chat/completions", json={})
    assert resp.status_code == 400
    assert "`messages` field is required" in resp.text


@pytest.mark.asyncio
async def test_non_stream_rejects_stream_param_400():
    """Test that non-streaming endpoint rejects `stream: true`."""
    resp = client.post(
        "/api/v1/chat/completions",
        json={"messages": [{"role": "user", "content": "Hi"}], "stream": True},
    )
    assert resp.status_code == 400
    assert "Use /stream" in resp.text


def _build_client():
    app = FastAPI()
    app.include_router(completions.router, prefix="/api/v1/chat/completions")
    # We can keep defaults; exception is handled and converted to SSE error event.
    return TestClient(app)


@pytest.mark.asyncio
async def test_stream_manager_sync_boom_returns_sse_error_event_200():
    """Manager.stream raises synchronously => SSE error event with HTTP 200."""
    with patch.object(completions, "_manager") as mgr:

        def boom(_body):
            raise RuntimeError("kaboom")

        mgr.stream = boom  # sync; raises immediately

        client = _build_client()
        resp = client.post(
            "/api/v1/chat/completions/stream",
            json={"messages": [{"role": "user", "content": "x"}]},
        )

    assert resp.status_code == 200
    # Endpoint sends text/event-stream with an "error" event
    assert resp.headers.get("content-type", "").startswith("text/event-stream")
    body = resp.text
    assert "event: error" in body
    assert "kaboom" in body


@pytest.mark.asyncio
async def test_stream_manager_mid_iter_boom_returns_sse_error_event_200():
    """Async generator yields some data, then raises => SSE error event with 200."""

    async def gen():
        yield 'data: {"id":"1","object":"chat.completion.chunk"}\n\n'
        await asyncio.sleep(0)  # give the event loop a tick
        raise RuntimeError("mid-stream kaboom")

    with patch.object(completions, "_manager") as mgr:
        # Return an async generator (not a coroutine)
        mgr.stream = lambda _body: gen()

        client = _build_client()
        resp = client.post(
            "/api/v1/chat/completions/stream",
            json={"messages": [{"role": "user", "content": "hi"}]},
        )

    assert resp.status_code == 200
    assert resp.headers.get("content-type", "").startswith("text/event-stream")
    body = resp.text
    # Should contain the first chunk and then an error event
    assert 'object":"chat.completion.chunk' in body
    assert "event: error" in body
    assert "mid-stream kaboom" in body


@pytest.mark.asyncio
async def test_stream_success_yields_sse():
    """Test successful streaming chat completion yielding SSE lines."""

    # Simulate manager.stream yielding two chunks + DONE
    async def gen():
        yield 'data: {"choices":[{"delta":{"content":"A"}}]}\n\n'
        yield 'data: {"choices":[{"delta":{"content":"B"}}]}\n\n'
        yield "data: [DONE]\n\n"

    with patch.object(completions, "_manager") as mgr:
        # IMPORTANT: assign a plain callable returning an async generator object
        mgr.stream = lambda body: gen()

        resp = client.post(
            "/api/v1/chat/completions/stream",
            json={"messages": [{"role": "user", "content": "stream it"}]},
        )

    assert resp.status_code == 200
    text = resp.text
    assert 'data: {"choices":[{"delta":{"content":"A"}}]}' in text
    assert 'data: {"choices":[{"delta":{"content":"B"}}]}' in text
    assert "data: [DONE]" in text
    assert resp.headers["content-type"].startswith("text/event-stream")


@pytest.mark.asyncio
async def test_stream_missing_messages_400():
    """Test missing `messages` field in streaming request."""
    resp = client.post("/api/v1/chat/completions/stream", json={})
    assert resp.status_code == 400
    assert "`messages` field is required" in resp.text

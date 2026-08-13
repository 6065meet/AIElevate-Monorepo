"""Tests for CompletionsManager."""

from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

import pytest

from app.managers.completions import CompletionsManager


def _chunk(text: str):
    """Build a minimal chunk object like OpenAI/vLLM stream yields."""
    # shape: choices[0].delta.content
    delta = SimpleNamespace(content=text)
    choice = SimpleNamespace(delta=delta)
    return SimpleNamespace(choices=[choice])


async def _aiter_chunks(parts):
    for p in parts:
        yield _chunk(p)


@pytest.fixture
def manager():
    """CompletionsManager fixture."""
    return CompletionsManager()


@pytest.mark.asyncio
async def test_chat_aggregates_streamed_chunks(manager):
    """Test that chat method aggregates streamed chunks correctly."""
    parts = ["Hello ", "world", "!"]
    with patch.object(manager, "svc") as svc:
        svc.send_chat_completion = AsyncMock(return_value=_aiter_chunks(parts))

        # Act
        body = {"messages": [{"role": "user", "content": "Say hi"}]}
        result = await manager.chat(body)

    # Assert
    assert result["choices"][0]["message"]["content"] == "Hello world!"
    assert result["choices"][0]["finish_reason"] == "stop"
    assert set(result["usage"].keys()) == {
        "prompt_tokens",
        "completion_tokens",
        "total_tokens",
    }


@pytest.mark.asyncio
async def test_chat_handles_empty_delta(manager):
    """Test that chat method handles chunks with empty deltas."""
    parts = ["", "", "done"]
    with patch.object(manager, "svc") as svc:
        svc.send_chat_completion = AsyncMock(return_value=_aiter_chunks(parts))
        body = {"messages": [{"role": "user", "content": "X"}]}
        result = await manager.chat(body)

    assert result["choices"][0]["message"]["content"] == "done"


@pytest.mark.asyncio
async def test_chat_propagates_exception(manager):
    """Test that chat method propagates exceptions from svc."""
    with patch.object(manager, "svc") as svc:
        svc.send_chat_completion = AsyncMock(side_effect=RuntimeError("vllm down"))
        with pytest.raises(RuntimeError, match="vllm down"):
            await manager.chat({"messages": [{"role": "user", "content": "x"}]})


@pytest.mark.asyncio
async def test_stream_yields_sse_lines_and_done(manager):
    """Test that stream method yields SSE lines and DONE."""
    parts = ["a", "b", "c"]
    with patch.object(manager, "svc") as svc:
        svc.send_chat_completion = AsyncMock(return_value=_aiter_chunks(parts))

        body = {"messages": [{"role": "user", "content": "stream"}]}
        # Collect lines from async generator
        lines = []
        async for line in manager.stream(body):
            lines.append(line)

    # Must contain three data lines + DONE
    data_lines = [line for line in lines if line.startswith("data: ")]
    assert data_lines[-1].strip() == "data: [DONE]"
    assert any('"content": "a"' in line for line in data_lines)
    assert any('"content": "b"' in line for line in data_lines)
    assert any('"content": "c"' in line for line in data_lines)


@pytest.mark.asyncio
async def test_stream_emits_error_line_on_exception(manager):
    """Test that stream method yields an error line on exception."""
    with patch.object(manager, "svc") as svc:
        svc.send_chat_completion = AsyncMock(side_effect=Exception("boom"))

        body = {"messages": [{"role": "user", "content": "x"}]}
        lines = []
        async for line in manager.stream(body):
            lines.append(line)

    # First payload should contain an error, last one must be DONE
    assert any('"error"' in line for line in lines)
    assert lines[-1].strip() == "data: [DONE]"

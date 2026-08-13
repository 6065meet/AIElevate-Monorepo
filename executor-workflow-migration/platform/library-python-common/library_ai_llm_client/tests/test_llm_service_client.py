"""Unit tests for the LLMServiceClient class."""

from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from httpx import HTTPStatusError, Request, RequestError, Response, TimeoutException

from library_ai_llm_client.llm_service_client import (
    LLMServiceClient,
    LLMServiceUnavailable,
)


# -----------------------------
# Fixtures
# -----------------------------
@pytest.fixture
def mock_api_client():
    """Patch APIClient used by LLMServiceClient.

    Provides AsyncMocks for HTTP verbs and a configurable .stream() for SSE.
    """
    with patch("library_ai_llm_client.llm_service_client.APIClient") as MockClient:
        instance = MockClient.return_value
        instance.get = AsyncMock()
        instance.post = AsyncMock()
        instance.put = AsyncMock()
        instance.delete = AsyncMock()
        instance.close = AsyncMock()

        # Default .stream mock can be overridden per test
        async def _default_stream(*args, **kwargs):
            # Will be monkeypatched in tests that need SSE behavior
            class _NoopCtx:
                async def __aenter__(self):
                    # Mimic httpx.Response subset
                    self.status_code = 200
                    return self

                async def __aexit__(self, exc_type, exc, tb):
                    return False

                def raise_for_status(self):
                    return None

                async def aiter_lines(self):
                    if False:  # pragma: no cover
                        yield ""  # never reached
                    return

            return _NoopCtx()

        instance.stream = _default_stream
        yield instance


@pytest.fixture
def mock_logger():
    """Patch setup_logging to return a simple object with debug/error methods."""
    with patch("library_ai_llm_client.llm_service_client.setup_logging") as mock_setup:
        logger = MagicMock()
        mock_setup.return_value = logger
        yield logger


@pytest.fixture
def base_url():
    """Return Base URL for the LLM service."""
    return "http://llm.service.local/"


@pytest.fixture
def llm_client(mock_api_client, mock_logger, base_url):
    """Construct the client after patches so it picks up the mocked APIClient."""
    return LLMServiceClient(base_url=base_url)


# -----------------------------
# Happy-path tests (existing)
# -----------------------------
@pytest.mark.asyncio
async def test_prompt_returns_response_string(llm_client, mock_api_client):
    """Test that prompt() returns the 'response' string from the JSON payload."""
    # Arrange
    mock_api_client.post.return_value.json = MagicMock(return_value={"response": "ok!"})

    # Act
    out = await llm_client.prompt("hello world")

    # Assert
    assert out == "ok!"
    mock_api_client.post.assert_awaited_once_with(
        "/prompt",
        params={"mcp": "false", "think": "false"},
        data={"message": "hello world", "json_response": False, "system_prompt": None},
        headers=None,  # <-- add this
    )


@pytest.mark.asyncio
async def test_prompt_return_raw_true_returns_full_json(llm_client, mock_api_client):
    """Test that prompt() with return_raw=True returns full JSON payload."""
    payload = {"response": "raw", "usage": {"tokens": 42}}
    mock_api_client.post.return_value.json = MagicMock(return_value=payload)

    out = await llm_client.prompt("hi", return_raw=True)
    assert out == payload


@pytest.mark.asyncio
async def test_prompt_passes_flags_lowercased(llm_client, mock_api_client):
    """Test that prompt() passes mcp and think flags as lowercase strings."""
    mock_api_client.post.return_value.json = MagicMock(return_value={"response": "y"})
    await llm_client.prompt("x", mcp=True, think=True)
    mock_api_client.post.assert_awaited_once_with(
        "/prompt",
        params={"mcp": "true", "think": "true"},
        data={"message": "x", "json_response": False, "system_prompt": None},
        headers=None,  # <-- add this
    )


@pytest.mark.asyncio
async def test_prompt_json_wrapper_sets_json_response_true(llm_client, mock_api_client):
    """Test that prompt_json() sets json_response=True in the payload."""
    mock_api_client.post.return_value.json = MagicMock(return_value={"response": "{}"})
    await llm_client.prompt_json("json please")
    args, kwargs = mock_api_client.post.await_args
    assert kwargs["data"]["json_response"] is True
    assert kwargs["data"]["message"] == "json please"


@pytest.mark.asyncio
async def test_prompt_with_system_wrapper_sets_fields(llm_client, mock_api_client):
    """Test that prompt_with_system() sets system_prompt and message correctly."""
    mock_api_client.post.return_value.json = MagicMock(return_value={"response": "ok"})
    await llm_client.prompt_with_system("SYS", "USER", json_response=True, mcp=True)
    mock_api_client.post.assert_awaited_once()
    _, kwargs = mock_api_client.post.await_args
    assert kwargs["data"]["system_prompt"] == "SYS"
    assert kwargs["data"]["message"] == "USER"
    assert kwargs["data"]["json_response"] is True
    assert kwargs["params"]["mcp"] == "true"


@pytest.mark.asyncio
async def test_prompt_stream_basic_success(llm_client, mock_api_client):
    """Test that prompt_stream() calls the correct endpoint and returns response."""
    mock_api_client.post.return_value.json = MagicMock(
        return_value={"response": "streamed"}
    )
    out = await llm_client.prompt_stream("hello stream")
    assert out == "streamed"
    mock_api_client.post.assert_awaited_once_with(
        "/prompt-stream",
        params=None,
        data={"message": "hello stream", "json_response": False, "system_prompt": None},
        headers=None,  # <-- add this
    )


@pytest.mark.asyncio
async def test_prompt_missing_response_key_returns_empty_string(
    llm_client, mock_api_client
):
    """Test that prompt() returns empty string if 'response' key is missing."""
    mock_api_client.post.return_value.json = MagicMock(
        return_value={"not_response": "x"}
    )
    out = await llm_client.prompt("no key here")
    assert out == ""


# -----------------------------
# New: chat completions (non-streaming)
# -----------------------------
@pytest.mark.asyncio
async def test_chat_completions_returns_text_default(llm_client, mock_api_client):
    """chat_completions() returns assistant content by default."""
    payload = {
        "id": "chatcmpl-1",
        "choices": [
            {"index": 0, "message": {"role": "assistant", "content": "Hello!"}}
        ],
    }
    mock_api_client.post.return_value.json = MagicMock(return_value=payload)

    text = await llm_client.chat_completions(
        messages=[{"role": "user", "content": "Say hi"}]
    )
    assert text == "Hello!"
    mock_api_client.post.assert_awaited_once()
    _, kwargs = mock_api_client.post.await_args
    assert kwargs["data"]["messages"][0]["content"] == "Say hi"
    # path should be default completions_base
    assert _[0] == "/api/v1/chat/completions"


@pytest.mark.asyncio
async def test_chat_completions_return_raw(llm_client, mock_api_client):
    """chat_completions(..., return_raw=True) returns full payload."""
    payload = {"id": "x", "choices": [{"message": {"content": "C"}}]}
    mock_api_client.post.return_value.json = MagicMock(return_value=payload)

    out = await llm_client.chat_completions(
        messages=[{"role": "user", "content": "hi"}], return_raw=True
    )
    assert out == payload


@pytest.mark.asyncio
async def test_chat_completions_includes_optional_fields_when_provided(
    llm_client, mock_api_client
):
    """Only provided optional fields should be sent in the body."""
    mock_api_client.post.return_value.json = MagicMock(
        return_value={"choices": [{"message": {"content": ""}}]}
    )
    await llm_client.chat_completions(
        messages=[{"role": "user", "content": "x"}],
        model="gpt-test",
        temperature=0.1,
        max_tokens=256,
        tools=[{"type": "function", "function": {"name": "f", "parameters": {}}}],
        tool_choice="auto",
        response_format={"type": "json_object"},
    )
    _, kwargs = mock_api_client.post.await_args
    body = kwargs["data"]
    assert body["model"] == "gpt-test"
    assert body["temperature"] == 0.1
    assert body["max_tokens"] == 256
    assert "tools" in body and isinstance(body["tools"], list)
    assert body["tool_choice"] == "auto"
    assert body["response_format"] == {"type": "json_object"}


# -----------------------------
# New: chat completions (SSE streaming)
# -----------------------------
class _MockSSEContext:
    """Async context manager to simulate httpx stream() with SSE lines."""

    def __init__(
        self,
        lines,
        status=200,
        request_url="http://llm.service.local/api/v1/chat/completions/stream",
    ):
        self._lines = lines
        self.status_code = status
        self._request_url = request_url

    async def __aenter__(self):
        return self

    async def __aexit__(self, exc_type, exc, tb):
        return False

    def raise_for_status(self):
        if self.status_code >= 400:
            req = Request("POST", self._request_url)
            resp = Response(self.status_code, request=req, text="bad")
            raise HTTPStatusError("bad", request=req, response=resp)

    async def aiter_lines(self):
        for line in self._lines:
            yield line


@pytest.mark.asyncio
async def test_chat_completions_stream_parses_data_and_error(
    llm_client, mock_api_client
):
    """Streaming yields parsed dicts for data lines and raw 'event: error'."""
    lines = [
        'data: {"choices":[{"delta":{"content":"A"}}]}',
        "event: error",
        'data: {"error":{"message":"kaboom"}}',
        "data: [DONE]",
    ]

    def _stream(method, endpoint, data=None, headers=None):
        assert endpoint == "/api/v1/chat/completions/stream"
        return _MockSSEContext(lines)

    mock_api_client.stream = _stream

    events = []
    async for evt in llm_client.chat_completions_stream(
        messages=[{"role": "user", "content": "stream"}]
    ):
        events.append(evt)

    # Expect parsed dict for data lines, and raw event line preserved
    assert isinstance(events[0], dict) and "choices" in events[0]
    assert events[1] == "event: error"
    assert isinstance(events[2], dict) and "error" in events[2]


@pytest.mark.asyncio
async def test_chat_completions_stream_raw_mode(llm_client, mock_api_client):
    """parse_json=False should return raw 'data: ...' strings (and raw event lines)."""
    lines = [
        'data: {"choices":[{"delta":{"content":"X"}}]}',
        "event: error",
        'data: {"error":{"message":"oops"}}',
        "data: [DONE]",
    ]

    def _stream(method, endpoint, data=None, headers=None):
        return _MockSSEContext(lines)

    mock_api_client.stream = _stream

    out = []
    async for evt in llm_client.chat_completions_stream(
        messages=[{"role": "user", "content": "go"}],
        parse_json=False,
    ):
        out.append(evt)

    # event line is raw; data lines are returned as "data: <payload>"
    assert out[0].startswith("data: {")
    assert out[1] == "event: error"
    assert out[2].startswith("data: {")  # error payload as raw data line


@pytest.mark.asyncio
async def test_chat_completions_stream_timeout_raises_unavailable(
    llm_client, mock_api_client
):
    """Timeout/transport errors should map to LLMServiceUnavailable for SSE."""

    def _stream(*args, **kwargs):
        # Simulate failure when acquiring the context manager
        raise TimeoutException("slow")

    mock_api_client.stream = _stream

    with pytest.raises(LLMServiceUnavailable) as ei:
        async for _ in llm_client.chat_completions_stream(
            messages=[{"role": "user", "content": "x"}]
        ):
            pass
    assert "Failed to stream /api/v1/chat/completions/stream" in str(ei.value)


# -----------------------------
# Error handling tests (existing)
# -----------------------------
@pytest.mark.asyncio
async def test_timeout_raises_unavailable(llm_client, mock_api_client):
    """Test that a TimeoutException raises LLMServiceUnavailable."""
    mock_api_client.post.side_effect = TimeoutException("timeout")
    with pytest.raises(LLMServiceUnavailable) as ei:
        await llm_client.prompt("will timeout")
    # Verify the message includes endpoint path
    assert "Failed to contact /prompt" in str(ei.value)


@pytest.mark.asyncio
async def test_transport_error_raises_unavailable(llm_client, mock_api_client):
    """Test that a RequestError raises LLMServiceUnavailable."""
    mock_api_client.post.side_effect = RequestError(
        "boom", request=Request("POST", "http://x")
    )
    with pytest.raises(LLMServiceUnavailable):
        await llm_client.prompt("will fail")


@pytest.mark.asyncio
async def test_http_status_error_is_propagated(llm_client, mock_api_client):
    """Test that an HTTPStatusError from APIClient is propagated."""
    req = Request("POST", "http://llm.service.local/prompt")
    resp = Response(500, request=req, text="internal error")
    mock_api_client.post.side_effect = HTTPStatusError(
        "server error", request=req, response=resp
    )

    with pytest.raises(HTTPStatusError) as ei:
        await llm_client.prompt("server 500")
    assert ei.value.response.status_code == 500


# -----------------------------
# Lifecycle / misc tests (existing)
# -----------------------------
@pytest.mark.asyncio
async def test_close_calls_api_client_close(llm_client, mock_api_client):
    """Test that close() calls APIClient.close()."""
    await llm_client.close()
    mock_api_client.close.assert_awaited_once()


def test_base_url_is_stripped_in_ctor(mock_api_client, mock_logger):
    """Test that base_url is set correctly in the constructor."""
    c = LLMServiceClient(base_url="http://llm.service.local/")
    assert c.base_url == "http://llm.service.local"

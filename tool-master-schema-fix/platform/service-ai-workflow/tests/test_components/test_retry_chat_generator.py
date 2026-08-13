"""Tests for RetryableChatGenerator component."""

from unittest.mock import AsyncMock, patch

import pytest
from haystack.dataclasses import ChatMessage
from haystack.utils import Secret
from httpx import Request, Response, TimeoutException
from openai import APIStatusError, RateLimitError

from app.components.llm.retry_chat_generator import RetryableChatGenerator


@pytest.fixture
def mock_response():
    """Create a mock successful response from OpenAI."""
    return {
        "replies": [
            ChatMessage.from_assistant("This is a successful response"),
        ]
    }


@pytest.fixture
def generator():
    """Create a RetryableChatGenerator instance for testing."""
    return RetryableChatGenerator(
        model="test-model",
        api_base_url="http://test-llm:8000",
        api_key=Secret.from_token("test-key"),
        max_retries=3,
        wait_start=0,  # No wait for tests
        max_wait=0,
    )


@pytest.mark.asyncio
async def test_successful_generation(generator, mock_response):
    """Test successful generation on first attempt."""
    messages = [ChatMessage.from_user("Test message")]

    with patch.object(
        generator.generator,  # Wrapped OpenAIChatGenerator
        "run_async",
        new_callable=AsyncMock,
        return_value=mock_response,
    ) as mock_run:
        result = await generator.run_async(messages=messages)

        assert result == mock_response
        assert mock_run.call_count == 1


@pytest.mark.asyncio
async def test_retry_on_timeout(generator, mock_response):
    """Test that the generator retries on timeout exceptions."""
    messages = [ChatMessage.from_user("Test message")]

    with patch.object(
        generator.generator,  # Wrapped OpenAIChatGenerator
        "run_async",
        new_callable=AsyncMock,
        side_effect=[
            TimeoutException("Request timed out"),
            TimeoutException("Request timed out again"),
            mock_response,
        ],
    ) as mock_run:
        result = await generator.run_async(messages=messages)

        assert result == mock_response
        assert mock_run.call_count == 3


@pytest.mark.asyncio
async def test_retry_on_connection_error(generator, mock_response):
    """Test that the generator retries on connection errors."""
    messages = [ChatMessage.from_user("Test message")]

    with patch.object(
        generator.generator,  # Wrapped OpenAIChatGenerator
        "run_async",
        new_callable=AsyncMock,
        side_effect=[
            ConnectionError("Connection failed"),
            mock_response,
        ],
    ) as mock_run:
        result = await generator.run_async(messages=messages)

        assert result == mock_response
        assert mock_run.call_count == 2


@pytest.mark.asyncio
async def test_retry_on_rate_limit_error(generator, mock_response):
    """Standard chat path should retry RateLimitError responses."""
    messages = [ChatMessage.from_user("Test message")]
    response = Response(
        429,
        headers={"Retry-After": "0"},
        request=Request("POST", "http://test-llm:8000/v1/chat/completions"),
    )

    with patch.object(
        generator.generator,
        "run_async",
        new_callable=AsyncMock,
        side_effect=[
            RateLimitError("Too many requests", response=response, body=None),
            mock_response,
        ],
    ) as mock_run:
        result = await generator.run_async(messages=messages)

        assert result == mock_response
        assert mock_run.call_count == 2


@pytest.mark.asyncio
async def test_retry_on_api_status_error_429(generator, mock_response):
    """Standard chat path should retry APIStatusError when status is retryable."""
    messages = [ChatMessage.from_user("Test message")]
    response = Response(
        429,
        request=Request("POST", "http://test-llm:8000/v1/chat/completions"),
    )

    with patch.object(
        generator.generator,
        "run_async",
        new_callable=AsyncMock,
        side_effect=[
            APIStatusError(
                "rate limited",
                response=response,
                body=None,
            ),
            mock_response,
        ],
    ) as mock_run:
        result = await generator.run_async(messages=messages)

        assert result == mock_response
        assert mock_run.call_count == 2


@pytest.mark.asyncio
async def test_max_retries_exceeded(generator):
    """Test that exception is raised after max retries are exhausted."""
    messages = [ChatMessage.from_user("Test message")]

    with patch.object(
        generator.generator,  # Wrapped OpenAIChatGenerator
        "run_async",
        new_callable=AsyncMock,
        side_effect=TimeoutException("Persistent timeout"),
    ) as mock_run:
        with pytest.raises(TimeoutException, match="Persistent timeout"):
            await generator.run_async(messages=messages)

        # Should attempt 4 times total (1 initial + 3 retries)
        assert mock_run.call_count == 4


@pytest.mark.asyncio
async def test_retry_with_generation_kwargs(generator, mock_response):
    """Test retry logic works with custom generation_kwargs."""
    messages = [ChatMessage.from_user("Test message")]
    gen_kwargs = {"temperature": 0.7, "max_tokens": 100}

    with patch.object(
        generator.generator,  # Wrapped OpenAIChatGenerator
        "run_async",
        new_callable=AsyncMock,
        side_effect=[
            TimeoutException("Request timed out"),
            mock_response,
        ],
    ) as mock_run:
        result = await generator.run_async(
            messages=messages, generation_kwargs=gen_kwargs
        )

        assert result == mock_response
        assert mock_run.call_count == 2
        # Verify generation_kwargs were passed through
        mock_run.assert_called_with(messages=messages, generation_kwargs=gen_kwargs)


@pytest.mark.asyncio
async def test_custom_max_retries(mock_response):
    """Test that custom max_retries configuration is respected."""
    generator = RetryableChatGenerator(
        model="test-model",
        api_base_url="http://test-llm:8000",
        api_key=Secret.from_token("test-key"),
        max_retries=2,  # Custom value
        wait_start=0,  # No wait for tests
        max_wait=0,
    )

    messages = [ChatMessage.from_user("Test message")]

    with patch.object(
        generator.generator,  # Wrapped OpenAIChatGenerator
        "run_async",
        new_callable=AsyncMock,
        side_effect=TimeoutException("Persistent timeout"),
    ) as mock_run:
        with pytest.raises(TimeoutException):
            await generator.run_async(messages=messages)

        # Should attempt 3 times total (1 initial + 2 retries)
        assert mock_run.call_count == 3


def test_synchronous_run_calls_parent(generator, mock_response):
    """Test that synchronous run method delegates to wrapped generator without retry."""
    messages = [ChatMessage.from_user("Test message")]

    with (
        patch.object(
            generator.generator,  # Wrapped OpenAIChatGenerator
            "run",
            side_effect=TimeoutException("Persistent timeout"),
        ) as mock_run,
        pytest.raises(TimeoutException),
    ):
        result = generator.run(messages=messages)

        assert result == mock_response
        assert mock_run.call_count == 1


@pytest.mark.asyncio
async def test_retry_logs_warning(generator, mock_response, caplog):
    """Test that retry attempts are logged as warnings."""
    messages = [ChatMessage.from_user("Test message")]

    with patch.object(
        generator.generator,  # Wrapped OpenAIChatGenerator
        "run_async",
        new_callable=AsyncMock,
        side_effect=[
            TimeoutException("Request timed out"),
            mock_response,
        ],
    ):
        caplog.set_level("WARNING")
        await generator.run_async(messages=messages)

        # Check that retry was logged
        assert any(
            "Generator retry" in record.message and "TimeoutException" in record.message
            for record in caplog.records
        )


def test_compute_retry_delay_prefers_retry_after_header(generator):
    """Retry-After header should override exponential backoff delay."""
    response = Response(
        429,
        headers={"Retry-After": "7"},
        request=Request("POST", "http://test-llm:8000/v1/chat/completions"),
    )
    exc = APIStatusError("rate limited", response=response, body=None)

    assert generator._compute_retry_delay(exc, attempt=3) == 7.0


def test_extract_retry_after_invalid_header_returns_none():
    """Non-numeric Retry-After values should be ignored."""
    response = Response(
        429,
        headers={"Retry-After": "later"},
        request=Request("POST", "http://test-llm:8000/v1/chat/completions"),
    )
    exc = APIStatusError("rate limited", response=response, body=None)

    assert RetryableChatGenerator._extract_retry_after_seconds(exc) is None


@pytest.mark.asyncio
async def test_custom_increment_and_max_wait(mock_response):
    """Test that custom wait_start and max_wait parameters are respected."""
    generator = RetryableChatGenerator(
        model="test-model",
        api_base_url="http://test-llm:8000",
        api_key=Secret.from_token("test-key"),
        max_retries=3,
        wait_start=0,  # No wait for tests
        max_wait=0,  # No wait for tests
    )

    messages = [ChatMessage.from_user("Test message")]

    with patch.object(
        generator.generator,
        "run_async",
        new_callable=AsyncMock,
        side_effect=[
            TimeoutException("Request timed out"),
            mock_response,
        ],
    ) as mock_run:
        result = await generator.run_async(messages=messages)

        assert result == mock_response
        assert mock_run.call_count == 2


@pytest.mark.asyncio
async def test_chat_completions_success(generator):
    """Test successful chat.completions call on first attempt."""
    messages = [ChatMessage.from_user("Use tools if needed")]
    completion_response = {"id": "cmpl-1", "choices": []}

    with patch.object(
        generator._chat_completions_client.chat.completions,
        "create",
        new_callable=AsyncMock,
        return_value=completion_response,
    ) as mock_create:
        result = await generator.run_chat_completions_async(
            messages=messages,
            tools=[{"type": "function", "function": {"name": "x", "parameters": {}}}],
            tool_choice="auto",
            temperature=0.1,
            max_tokens=128,
        )

        assert result == completion_response
        assert mock_create.call_count == 1
        kwargs = mock_create.call_args.kwargs
        assert kwargs["model"] == "test-model"
        assert kwargs["messages"][0]["role"] == "user"
        assert kwargs["messages"][0]["content"] == "Use tools if needed"
        assert kwargs["tool_choice"] == "auto"


@pytest.mark.asyncio
async def test_chat_completions_retries_on_timeout(generator):
    """Test chat.completions path retries transient timeout errors."""
    messages = [{"role": "user", "content": "retry please"}]
    completion_response = {"id": "cmpl-2", "choices": []}

    with patch.object(
        generator._chat_completions_client.chat.completions,
        "create",
        new_callable=AsyncMock,
        side_effect=[
            TimeoutException("Timed out"),
            completion_response,
        ],
    ) as mock_create:
        result = await generator.run_chat_completions_async(messages=messages)

        assert result == completion_response
        assert mock_create.call_count == 2


@pytest.mark.asyncio
async def test_chat_completions_honors_retry_after_header(generator):
    """429 responses should honor Retry-After for chat.completions retries."""
    messages = [{"role": "user", "content": "retry please"}]
    completion_response = {"id": "cmpl-3", "choices": []}
    response = Response(
        429,
        headers={"Retry-After": "7"},
        request=Request("POST", "http://test-llm:8000/v1/chat/completions"),
    )

    with (
        patch.object(
            generator._chat_completions_client.chat.completions,
            "create",
            new_callable=AsyncMock,
            side_effect=[
                RateLimitError("rate limited", response=response, body=None),
                completion_response,
            ],
        ) as mock_create,
        patch(
            "app.components.llm.retry_chat_generator.asyncio.sleep",
            new_callable=AsyncMock,
        ) as mock_sleep,
    ):
        result = await generator.run_chat_completions_async(messages=messages)

        assert result == completion_response
        assert mock_create.call_count == 2
        mock_sleep.assert_awaited_once_with(7.0)


def test_chat_completions_retry_helper_methods(generator):
    """Helper methods should classify exceptions and compute backoff correctly."""
    retry_response = Response(
        503,
        request=Request("POST", "http://test-llm:8000/v1/chat/completions"),
    )
    retry_exc = APIStatusError("server error", response=retry_response, body=None)
    assert generator._is_retryable_chat_completions_exception(retry_exc) is True
    assert (
        generator._is_retryable_chat_completions_exception(Exception("boom")) is False
    )

    invalid_retry_after = Response(
        429,
        headers={"Retry-After": "not-a-number"},
        request=Request("POST", "http://test-llm:8000/v1/chat/completions"),
    )
    invalid_exc = RateLimitError(
        "rate limited",
        response=invalid_retry_after,
        body=None,
    )
    assert generator._extract_retry_after_seconds(invalid_exc) is None
    assert generator._compute_retry_delay(invalid_exc, attempt=3) == 0.0


def test_to_openai_messages_normalizes_dicts_and_chat_messages():
    """Message normalization should preserve dicts and convert ChatMessage roles."""
    generator_module = __import__(
        "app.components.llm.retry_chat_generator",
        fromlist=["_to_openai_messages"],
    )
    messages = generator_module._to_openai_messages(
        [
            {"content": "implicit user"},
            ChatMessage.from_assistant("assistant reply"),
        ]
    )
    assert messages == [
        {"role": "user", "content": "implicit user"},
        {"role": "assistant", "content": "assistant reply"},
    ]


def test_to_openai_messages_preserves_tool_calls_on_assistant_dict():
    """Assistant dict messages with tool_calls must not lose the tool_calls field.

    The enhanced runner builds OpenAI-style dicts with tool metadata; stripping
    those fields degrades the model's tool-conversation context.
    """
    generator_module = __import__(
        "app.components.llm.retry_chat_generator",
        fromlist=["_to_openai_messages"],
    )
    tool_call_msg = {
        "role": "assistant",
        "content": None,
        "tool_calls": [
            {
                "id": "call_abc123",
                "type": "function",
                "function": {"name": "get_orders", "arguments": '{"claim_id": "42"}'},
            }
        ],
    }
    result = generator_module._to_openai_messages([tool_call_msg])
    assert len(result) == 1
    assert result[0]["role"] == "assistant"
    assert result[0]["content"] is None
    assert result[0]["tool_calls"] == tool_call_msg["tool_calls"]


def test_to_openai_messages_preserves_tool_result_dict():
    """Tool result dicts must retain tool_call_id and name."""
    generator_module = __import__(
        "app.components.llm.retry_chat_generator",
        fromlist=["_to_openai_messages"],
    )
    tool_result_msg = {
        "role": "tool",
        "tool_call_id": "call_abc123",
        "name": "get_orders",
        "content": '[{"order_id": "99", "status": "approved"}]',
    }
    result = generator_module._to_openai_messages([tool_result_msg])
    assert len(result) == 1
    assert result[0]["role"] == "tool"
    assert result[0]["tool_call_id"] == "call_abc123"
    assert result[0]["name"] == "get_orders"
    assert result[0]["content"] == tool_result_msg["content"]


def test_to_openai_messages_dict_is_shallow_copy():
    """The returned dict must be a copy; mutating it must not affect the original."""
    generator_module = __import__(
        "app.components.llm.retry_chat_generator",
        fromlist=["_to_openai_messages"],
    )
    original = {"role": "user", "content": "hello"}
    result = generator_module._to_openai_messages([original])
    result[0]["content"] = "mutated"
    assert original["content"] == "hello"

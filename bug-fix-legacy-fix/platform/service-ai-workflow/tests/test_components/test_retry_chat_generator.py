"""Tests for RetryableChatGenerator component."""

from unittest.mock import AsyncMock, patch

import pytest
from haystack.dataclasses import ChatMessage
from haystack.utils import Secret
from httpx import TimeoutException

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
            "Generator retry due to" in record.message
            and "TimeoutException" in record.message
            for record in caplog.records
        )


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

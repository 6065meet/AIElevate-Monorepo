"""Retry-enabled chat generator component for Haystack pipelines.

This component wraps Haystack's OpenAIChatGenerator with retry logic to handle
transient failures such as timeouts, connection errors, and API rate limits.
It follows the service's standard retry pattern using tenacity.
"""

from typing import Any

from haystack.components.generators.chat import OpenAIChatGenerator
from haystack.dataclasses import ChatMessage
from httpx import TimeoutException
from library_ai_logging.logging_config import setup_logging
from tenacity import (
    RetryCallState,
    retry,
    retry_if_exception_type,
    stop_after_attempt,
    wait_exponential,
)

from app.observability import described_component as component

logger = setup_logging()


def log_retry(retry_state: RetryCallState) -> None:
    """Log retry attempts with exception details and attempt number.

    Args:
        retry_state: The current state of the retry attempt

    """
    if retry_state.outcome is None:
        return

    exception = retry_state.outcome.exception()
    attempt = retry_state.attempt_number
    logger.warning(f"Generator retry due to: {repr(exception)} (Attempt {attempt})")


@component
class RetryableChatGenerator:
    """OpenAIChatGenerator wrapper with automatic retry on transient failures.

    This component wraps Haystack's OpenAIChatGenerator using composition to add
    retry logic for handling timeout errors, connection failures, and other transient
    issues. This pattern is preferred over inheritance due to Haystack's component
    metaclass system.

    The retry pattern follows the service-ai-executor standard:
    - Retry on: TimeoutException, ConnectionError, and OSError
    - Wait strategy: exponential backoff (doubles each retry)
        Default: start at 10s, multiply by 2, max 60s
    - Max attempts: total number of retries, not including initial attempt
        Default 2 retries
    - Timeout increases with retries to accommodate slower responses

    Usage in a Haystack pipeline:
        ```python
        generator = RetryableChatGenerator(
            model="gpt-4",
            api_base_url="http://llm-service:8000",
            timeout=300,  # 5 minute base timeout
            max_retries=2,
            wait_start=10,      # Start at 10s wait
            wait_multiplier=2,  # Double wait each retry
            max_wait=60,        # Cap wait time at 60s
            generation_kwargs={"temperature": 0.7}
        )
        ```

    Attributes:
        max_retries: Maximum number of retry attempts (excluding initial attempt)
        increment: Seconds to increment wait time between retries
        max_wait: Maximum wait time in seconds
        generator: Underlying OpenAIChatGenerator instance

    """

    def __init__(
        self,
        max_retries: int = 2,
        wait_start: int = 10,
        wait_multiplier: int = 2,
        max_wait: int = 60,
        **kwargs,
    ):
        """Initialize the retryable chat generator.

        Args:
            max_retries: Maximum number of retries (excluding initial attempt).
                Default: 2
            wait_start: Initial wait time in seconds before first retry.
                Default: 10
            wait_multiplier: Multiplier for exponential backoff.
                Default: 2 (wait time doubles each retry)
            max_wait: Maximum wait time in seconds between retries.
                Default: 60
            **kwargs: All arguments passed to OpenAIChatGenerator.
                Important: Pass 'timeout' to set per-request timeout.

        """
        # NOTE: total_attempts includes the initial attempt plus retries
        total_attempts = max_retries + 1
        self.max_retries = max_retries
        self._retry_decorator = retry(
            retry=retry_if_exception_type((TimeoutException, ConnectionError, OSError)),
            wait=wait_exponential(
                multiplier=wait_start,
                exp_base=wait_multiplier,
                max=max_wait,
            ),
            stop=stop_after_attempt(total_attempts),
            after=log_retry,
            reraise=True,
        )
        self.generator = OpenAIChatGenerator(**kwargs)

    @component.output_types(replies=list[ChatMessage])
    async def run_async(
        self,
        messages: list[ChatMessage],
        generation_kwargs: dict[str, Any] | None = None,
    ) -> dict[str, list[ChatMessage]]:
        """Generate chat responses with automatic retry on failures.

        This method wraps the parent's run_async with retry logic to handle
        transient failures. It will retry on timeout, connection errors, and
        other exceptions according to the configured retry strategy.

        Args:
            messages: List of ChatMessage objects for the conversation
            generation_kwargs: Optional generation parameters to override defaults

        Returns:
            Dictionary with 'replies' key containing list of ChatMessage responses

        Raises:
            TimeoutException: If all retry attempts are exhausted due to timeouts
            ConnectionError: If connection fails after all retries
            Exception: Any other exception after exhausting retries

        """
        # Wrap the generator's run_async with retry logic
        retryable_run = self._retry_decorator(self.generator.run_async)
        return await retryable_run(
            messages=messages, generation_kwargs=generation_kwargs
        )

    @component.output_types(replies=list[ChatMessage])
    def run(
        self,
        messages: list[ChatMessage],
        generation_kwargs: dict[str, Any] | None = None,
    ) -> dict[str, list[ChatMessage]]:
        """Generate chat responses (delegates to wrapped generator).

        Note: Retry logic is only applied to the async variant (run_async).
        For synchronous usage, consider using run_async with asyncio.run().

        Args:
            messages: List of ChatMessage objects for the conversation
            generation_kwargs: Optional generation parameters to override defaults

        Returns:
            Dictionary with 'replies' key containing list of ChatMessage responses

        """
        # Note: Synchronous run doesn't have retry logic since most pipeline
        # usage is async. Users should prefer run_async for retry benefits.
        return self.generator.run(
            messages=messages, generation_kwargs=generation_kwargs
        )

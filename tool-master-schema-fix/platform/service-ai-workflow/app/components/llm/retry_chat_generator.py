"""Retry-enabled chat generator component for Haystack pipelines."""

import asyncio
from typing import Any

from haystack.components.generators.chat import OpenAIChatGenerator
from haystack.dataclasses import ChatMessage
from haystack.utils import Secret
from httpx import TimeoutException
from library_ai_logging.logging_config import setup_logging
from openai import (
    APIConnectionError,
    APIStatusError,
    APITimeoutError,
    AsyncOpenAI,
    InternalServerError,
    RateLimitError,
)
from tenacity import (
    RetryCallState,
    retry,
    retry_if_exception,
    stop_after_attempt,
    wait_exponential,
)

from app.core.config import settings
from app.observability import described_component as component
from app.observability.context import llm_metrics_var

logger = setup_logging()

_CHAT_COMPLETIONS_RETRYABLE_STATUS_CODES = {429, 500, 502, 503, 504}


def _is_retryable_generator_exception(exc: Exception) -> bool:
    """Return whether the standard Haystack chat path should be retried."""
    if isinstance(
        exc,
        (
            TimeoutException,
            ConnectionError,
            OSError,
            APIConnectionError,
            APITimeoutError,
            InternalServerError,
            RateLimitError,
        ),
    ):
        return True
    if isinstance(exc, APIStatusError):
        return exc.status_code in _CHAT_COMPLETIONS_RETRYABLE_STATUS_CODES
    return False


def log_retry(retry_state: RetryCallState) -> None:
    """Log retry attempts with exception details, attempt number, and sleep time.

    Args:
        retry_state: The current state of the retry attempt

    """
    if retry_state.outcome is None:
        return

    exception = retry_state.outcome.exception()
    attempt = retry_state.attempt_number
    next_action = getattr(retry_state, "next_action", None)
    if next_action is None:
        return
    sleep_seconds = float(getattr(next_action, "sleep", 0.0) or 0.0)
    _record_llm_retry(wait_seconds=sleep_seconds)
    logger.warning(
        "Generator retry due to %s(%r) (attempt %s, sleep %.2fs)",
        type(exception).__name__,
        str(exception),
        attempt,
        sleep_seconds,
    )


def _record_llm_call() -> None:
    """Increment the number of LLM calls for the current execution context."""
    metrics = llm_metrics_var.get()
    if metrics is None:
        return
    metrics["llm_calls"] = int(metrics.get("llm_calls", 0)) + 1


def _record_llm_retry(*, wait_seconds: float) -> None:
    """Increment retry counters for the current execution context."""
    metrics = llm_metrics_var.get()
    if metrics is None:
        return
    metrics["retry_count"] = int(metrics.get("retry_count", 0)) + 1
    metrics["retry_wait_seconds"] = float(metrics.get("retry_wait_seconds", 0.0)) + (
        wait_seconds
    )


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
        kwargs.setdefault("timeout", settings.LLM_TIMEOUT)
        self.max_retries = max_retries
        self._total_attempts = total_attempts
        self._wait_start = wait_start
        self._wait_multiplier = wait_multiplier
        self._max_wait = max_wait
        self._retry_decorator = retry(
            retry=retry_if_exception(_is_retryable_generator_exception),
            wait=wait_exponential(
                multiplier=wait_start,
                exp_base=wait_multiplier,
                max=max_wait,
            ),
            stop=stop_after_attempt(total_attempts),
            before_sleep=log_retry,
            reraise=True,
        )
        self.generator = OpenAIChatGenerator(**kwargs)
        self._chat_completions_model = kwargs.get("model")

        api_key = kwargs.get("api_key")
        if isinstance(api_key, Secret):
            api_key = api_key.resolve_value()
        elif api_key is not None:
            api_key = str(api_key)
        api_base_url = kwargs.get("api_base_url")
        timeout = kwargs.get("timeout")
        self._chat_completions_client = AsyncOpenAI(
            api_key=api_key,
            base_url=api_base_url,
            timeout=timeout,
        )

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

        async def _run_once(
            *,
            messages: list[ChatMessage],
            generation_kwargs: dict[str, Any] | None,
        ) -> dict[str, list[ChatMessage]]:
            _record_llm_call()
            return await self.generator.run_async(
                messages=messages, generation_kwargs=generation_kwargs
            )

        retryable_run = self._retry_decorator(_run_once)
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

    async def run_chat_completions_async(
        self,
        messages: list[ChatMessage] | list[dict[str, Any]],
        model: str | None = None,
        tools: list[dict[str, Any]] | None = None,
        tool_choice: dict[str, Any] | str | None = None,
        response_format: dict[str, Any] | None = None,
        temperature: float | None = None,
        max_tokens: int | None = None,
        timeout: float | None = None,
        extra_body: dict[str, Any] | None = None,
    ) -> Any:
        """Call OpenAI chat.completions.create with retry behavior.

        This path is useful for tool-calling flows that need direct access to
        chat-completions response payloads.
        """
        chosen_model = model or self._chat_completions_model
        if not chosen_model:
            raise ValueError(
                "Model is required for chat completions. Pass model in __init__ "
                "or call run_chat_completions_async(..., model=...)."
            )

        oa_messages = _to_openai_messages(messages)
        payload: dict[str, Any] = {
            "model": chosen_model,
            "messages": oa_messages,
        }
        if tools is not None:
            payload["tools"] = tools
        if tool_choice is not None:
            payload["tool_choice"] = tool_choice
        if response_format is not None:
            payload["response_format"] = response_format
        if temperature is not None:
            payload["temperature"] = temperature
        if max_tokens is not None:
            payload["max_tokens"] = max_tokens
        if timeout is not None:
            payload["timeout"] = timeout
        if extra_body is not None:
            payload["extra_body"] = extra_body
        return await self._run_chat_completions_with_retry(payload)

    async def _run_chat_completions_with_retry(self, payload: dict[str, Any]) -> Any:
        """Run chat.completions with rate-limit-aware retry behavior."""
        attempt = 0
        while True:
            attempt += 1
            try:
                _record_llm_call()
                return await self._chat_completions_client.chat.completions.create(
                    **payload
                )
            except Exception as exc:
                if not self._is_retryable_chat_completions_exception(exc):
                    raise
                if attempt >= self._total_attempts:
                    raise

                delay = self._compute_retry_delay(exc, attempt)
                _record_llm_retry(wait_seconds=delay)
                logger.warning(
                    "Chat completions retry due to %s(%r) (attempt %s, sleep %.2fs)",
                    type(exc).__name__,
                    str(exc),
                    attempt,
                    delay,
                )
                await asyncio.sleep(delay)

    def _is_retryable_chat_completions_exception(self, exc: Exception) -> bool:
        """Return whether an exception should be retried for chat completions."""
        if isinstance(
            exc,
            (
                TimeoutException,
                ConnectionError,
                OSError,
                APIConnectionError,
                APITimeoutError,
                InternalServerError,
                RateLimitError,
            ),
        ):
            return True
        if isinstance(exc, APIStatusError):
            return exc.status_code in _CHAT_COMPLETIONS_RETRYABLE_STATUS_CODES
        return False

    def _compute_retry_delay(self, exc: Exception, attempt: int) -> float:
        """Compute retry delay, honoring Retry-After when present."""
        retry_after = self._extract_retry_after_seconds(exc)
        if retry_after is not None:
            return retry_after

        exponential_delay = self._wait_start * (self._wait_multiplier ** (attempt - 1))
        return float(min(exponential_delay, self._max_wait))

    @staticmethod
    def _extract_retry_after_seconds(exc: Exception) -> float | None:
        """Extract Retry-After header from supported API exceptions."""
        response = getattr(exc, "response", None)
        if response is None:
            return None
        headers = getattr(response, "headers", None)
        if not headers:
            return None
        raw_value = headers.get("Retry-After")
        if raw_value is None:
            return None
        try:
            return max(0.0, float(raw_value))
        except (TypeError, ValueError):
            return None


def _to_openai_messages(
    messages: list[ChatMessage] | list[dict[str, Any]],
) -> list[dict[str, Any]]:
    """Normalize Haystack ChatMessage objects into OpenAI message dicts.

    For dict messages (e.g. OpenAI-style tool-call payloads built by the
    enhanced runner) the full payload is preserved via a shallow copy so that
    ``tool_calls``, ``tool_call_id``, and ``name`` fields are not dropped.
    The ``role`` key is coerced to a string and defaults to ``"user"`` when
    absent, matching the previous behaviour for plain chat dicts.
    """
    normalized: list[dict[str, Any]] = []
    for msg in messages:
        if isinstance(msg, dict):
            normalized_msg = dict(msg)  # shallow copy — preserve all fields
            normalized_msg["role"] = str(msg.get("role", "user"))
            normalized.append(normalized_msg)
            continue

        role = msg.role.value if hasattr(msg.role, "value") else str(msg.role)
        normalized.append({"role": role, "content": msg.text or ""})
    return normalized

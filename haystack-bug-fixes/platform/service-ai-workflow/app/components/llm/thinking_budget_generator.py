"""Thinking budget generators with structured outputs for Qwen models."""

import json
import os
from typing import Any

from dotenv import load_dotenv
from haystack.dataclasses import ChatMessage
from httpx import TimeoutException
from library_ai_logging.logging_config import setup_logging
from openai import (
    APIConnectionError,
    APIStatusError,
    APITimeoutError,
    AsyncOpenAI,
    RateLimitError,
)
from tenacity import (
    RetryCallState,
    retry,
    retry_if_exception,
    retry_if_exception_type,
    stop_after_attempt,
    wait_exponential,
)

from app.observability import described_component as component

logger = setup_logging()


load_dotenv(override=True)


def _wrap_single_think(text: str) -> str:
    """Ensure exactly one <think>...</think> pair."""
    inner = text.replace("<think>", "").replace("</think>", "").strip()
    return f"<think>{inner}</think>" if inner else "<think></think>"


def _chatmessages_to_openai(messages: list[ChatMessage]) -> list[dict[str, str]]:
    """Convert Haystack ChatMessage objects to OpenAI-style dict messages."""
    oa_messages: list[dict[str, str]] = []
    for m in messages:
        role = m.role.value if hasattr(m.role, "value") else str(m.role)
        oa_messages.append(
            {
                "role": role,
                "content": m.text or "",
            }
        )
    return oa_messages


def _log_retry(retry_state: RetryCallState) -> None:
    """Log retry attempts with exception details and attempt number."""
    if retry_state.outcome is None:
        return

    exception = retry_state.outcome.exception()
    attempt = retry_state.attempt_number
    logger.warning(f"LLM retry due to: {repr(exception)} (Attempt {attempt})")


def _is_retryable_status_error(exc: BaseException) -> bool:
    """Return True for API status errors that should be retried."""
    if isinstance(exc, APIStatusError):
        return exc.status_code in {429, 500, 502, 503, 504}
    return False


class _OpenAIRetryMixin:
    def __init__(
        self,
        max_retries: int = 2,
        wait_start: int = 10,
        wait_multiplier: int = 2,
        max_wait: int = 60,
    ):
        total_attempts = max_retries + 1
        self._retry_decorator = retry(
            retry=retry_if_exception_type(
                (
                    APITimeoutError,
                    TimeoutException,
                    APIConnectionError,
                    ConnectionError,
                    RateLimitError,
                    OSError,
                )
            )
            | retry_if_exception(_is_retryable_status_error),
            wait=wait_exponential(
                multiplier=wait_start,
                exp_base=wait_multiplier,
                max=max_wait,
            ),
            stop=stop_after_attempt(total_attempts),
            after=_log_retry,
            reraise=True,
        )

    async def _chat_completion_with_retries(self, **kwargs: Any) -> Any:
        retryable_call = self._retry_decorator(self.client.chat.completions.create)
        return await retryable_call(**kwargs)


@component
class TwoStepToolThinkGenerator(_OpenAIRetryMixin):
    """Two-step generator with budgeted thinking + forced tool output.

      1. Phase 1: call with `enable_thinking=True` to get a short <think>…</think>,
         controlled by `think_budget`.
      2. Phase 2: call with `enable_thinking=False` and a **forced function tool**
         `structured_answer` that uses your JSON Schema.

    Output:
      - parsed_result: dict | str | None – parsed JSON if possible, else raw string.
      - think_text: str – the <think>…</think> block passed into phase 2.
      - work_messages: list[ChatMessage] – full message history used in phase 2.
    """

    def __init__(
        self,
        model: str = "GPT_MODEL_NAME",
        api_key_env: str = "CHAT_OPENAI_API_KEY",
        base_url_env: str = "LLM_SERVICE_URL",
        max_retries: int = 2,
        wait_start: int = 10,
        wait_multiplier: int = 2,
        max_wait: int = 60,
    ):
        """Create a TwoStepToolThinkGenerator.

        :param self: Description
        :param model: Description
        :type model: str
        :param api_key_env: Description
        :type api_key_env: str
        :param base_url_env: Description
        :type base_url_env: str
        """
        _OpenAIRetryMixin.__init__(
            self,
            max_retries=max_retries,
            wait_start=wait_start,
            wait_multiplier=wait_multiplier,
            max_wait=max_wait,
        )
        api_key = os.getenv(api_key_env)
        base_url = os.getenv(base_url_env) or None
        self.client = AsyncOpenAI(api_key=api_key, base_url=base_url)
        self.model = model

    @component.output_types(
        parsed_result=object,
        think_text=str,
        work_messages=list[ChatMessage],
    )
    def run(
        self,
        messages: list[ChatMessage],
        schema: dict[str, Any],
        think_budget: int = 128,
        temperature: float = 0.0,
        final_max_tokens: int | None = None,
    ) -> dict[str, Any]:
        """Run the two-step thinking + tool generator.

        This component only supports async execution. Use run_async() instead.
        """
        raise NotImplementedError(
            "TwoStepToolThinkGenerator only supports async execution. "
            "Use run_async() or add this component to an async pipeline."
        )

    @component.output_types(
        parsed_result=object,
        think_text=str,
        work_messages=list[ChatMessage],
    )
    async def run_async(
        self,
        messages: list[ChatMessage],
        schema: dict[str, Any],
        think_budget: int = 128,
        temperature: float = 0.0,
        final_max_tokens: int | None = None,
    ) -> dict[str, Any]:
        """Async variant to run the two-step thinking + tool generator."""
        # -------- Phase 1: thinking only --------
        oa_messages = _chatmessages_to_openai(messages)

        try:
            think_resp = await self._chat_completion_with_retries(
                model=self.model,
                messages=oa_messages,
                temperature=temperature,
                max_tokens=think_budget + 8,  # small cushion for closing tag, etc.
                stop=["</think>"],
                extra_body={"chat_template_kwargs": {"enable_thinking": True}},
            )
        except Exception:
            logger.error("Error during thinking phase", exc_info=True)
            raise

        choice = think_resp.choices[0].message if think_resp.choices else None
        ct = getattr(choice, "content", None) if choice else None
        raw_think = f"{ct or ''}".strip()
        think_text = _wrap_single_think(raw_think)

        # -------- Phase 2: structured answer via function tool (no thinking) --------
        tools = [
            {
                "type": "function",
                "function": {
                    "name": "structured_answer",
                    "description": "Return the final structured answer as JSON.",
                    "parameters": schema,
                },
            }
        ]

        work_messages: list[ChatMessage] = list(messages) + [
            ChatMessage.from_assistant(think_text),
            ChatMessage.from_user(
                "Provide the final answer based on the thinking above. "
                "Return the result ONLY via the `structured_answer` function, "
                "matching the given JSON schema."
            ),
        ]

        oa_work_messages = _chatmessages_to_openai(work_messages)

        kwargs: dict[str, Any] = dict(
            model=self.model,
            messages=oa_work_messages,
            temperature=temperature,
            tools=tools,
            # force the tool call, unlike your original commented block
            tool_choice={"type": "function", "function": {"name": "structured_answer"}},
            extra_body={"chat_template_kwargs": {"enable_thinking": False}},
        )
        if final_max_tokens is not None:
            kwargs["max_tokens"] = final_max_tokens

        try:
            final_resp = await self._chat_completion_with_retries(**kwargs)
        except Exception:
            logger.error("Error during final answer phase")
            raise

        parsed_result: Any = None

        if final_resp.choices:
            msg = final_resp.choices[0].message

            tool_calls = getattr(msg, "tool_calls", None)
            if tool_calls:
                tc = tool_calls[0]
                args_str = getattr(tc.function, "arguments", "") or ""
                try:
                    parsed_result = json.loads(args_str)
                except Exception:
                    parsed_result = args_str
            else:
                content = msg.content or ""
                try:
                    parsed_result = json.loads(content)
                except Exception:
                    parsed_result = content

        return {
            "parsed_result": parsed_result,
            "think_text": think_text,
            "work_messages": work_messages,
        }


@component
class TwoStepResponseFormatThinkGenerator(_OpenAIRetryMixin):
    """Two-step generator with budgeted thinking + `response_format` in the second step.

    Differences from `TwoStepToolThinkGenerator`:

      * Phase 1: identical thinking pass (<think>…</think>, budgeted).
      * Phase 2: **no tools**. Uses `response_format` for structured output.

    Intended usage: pass any `response_format` that your OpenAI-compatible
    endpoint understands (e.g. dict with JSON schema or a Pydantic model in a
    real OpenAI setup).

    Output:
      - parsed_result: best-effort parsed result (message.parsed if present,
        else JSON-parsed content, else raw string).
      - think_text: the <think>…</think> block.
      - work_messages: list[ChatMessage] used in phase 2.
    """

    def __init__(
        self,
        model: str = "Qwen/Qwen3-32B",
        api_key_env: str = "CHAT_OPENAI_API_KEY",
        base_url_env: str = "VLLM_API_URL",
        max_retries: int = 2,
        wait_start: int = 10,
        wait_multiplier: int = 2,
        max_wait: int = 60,
    ):
        """Create a TwoStepResponseFormatThinkGenerator."""
        _OpenAIRetryMixin.__init__(
            self,
            max_retries=max_retries,
            wait_start=wait_start,
            wait_multiplier=wait_multiplier,
            max_wait=max_wait,
        )
        api_key = os.getenv(api_key_env)
        base_url = os.getenv(base_url_env) or None
        self.client = AsyncOpenAI(api_key=api_key, base_url=base_url)
        self.model = model

    @component.output_types(
        parsed_result=object,
        think_text=str,
        work_messages=list[ChatMessage],
    )
    def run(
        self,
        messages: list[ChatMessage],
        response_format: Any,
        think_budget: int = 128,
        temperature: float = 0.0,
        final_max_tokens: int | None = None,
    ) -> dict[str, Any]:
        """Run the two-step thinking + response_format generator.

        This component only supports async execution. Use run_async() instead.
        """
        raise NotImplementedError(
            "TwoStepResponseFormatThinkGenerator only supports async execution. "
            "Use run_async() or add this component to an async pipeline."
        )

    @component.output_types(
        parsed_result=object,
        think_text=str,
        work_messages=list[ChatMessage],
    )
    async def run_async(
        self,
        messages: list[ChatMessage],
        response_format: Any,
        think_budget: int = 128,
        temperature: float = 0.0,
        final_max_tokens: int | None = None,
    ) -> dict[str, Any]:
        """Async variant to run the two-step thinking + response_format generator."""
        # -------- Phase 1: thinking only --------
        oa_messages = _chatmessages_to_openai(messages)

        try:
            think_resp = await self._chat_completion_with_retries(
                model=self.model,
                messages=oa_messages,
                temperature=temperature,
                max_tokens=think_budget + 8,
                stop=["</think>"],
                extra_body={"chat_template_kwargs": {"enable_thinking": True}},
            )
        except Exception:
            empty_think = "<think></think>"
            return {
                "parsed_result": None,
                "think_text": empty_think,
                "work_messages": list(messages),
            }

        choice = think_resp.choices[0].message if think_resp.choices else None
        ct = getattr(choice, "content", None) if choice else None
        raw_think = f"{ct or ''}".strip()
        think_text = _wrap_single_think(raw_think)

        # -------- Phase 2: final structured answer via response_format --------
        work_messages: list[ChatMessage] = list(messages) + [
            ChatMessage.from_assistant(think_text),
            ChatMessage.from_user(
                "Provide the final answer based on the thinking above. "
                "Return the result using the specified response_format."
            ),
        ]

        oa_work_messages = _chatmessages_to_openai(work_messages)

        kwargs: dict[str, Any] = dict(
            model=self.model,
            messages=oa_work_messages,
            temperature=temperature,
            response_format=response_format,
            extra_body={"chat_template_kwargs": {"enable_thinking": False}},
        )
        if final_max_tokens is not None:
            kwargs["max_tokens"] = final_max_tokens

        try:
            final_resp = await self._chat_completion_with_retries(**kwargs)
        except Exception:
            return {
                "parsed_result": None,
                "think_text": think_text,
                "work_messages": work_messages,
            }

        parsed_result: Any = None
        raw_content: str = ""

        if final_resp.choices:
            msg = final_resp.choices[0].message
            # If using real OpenAI Responses/parse, you might get a `.parsed`
            # attribute – use it if available.
            parsed_attr = getattr(msg, "parsed", None)
            if parsed_attr is not None:
                parsed_result = parsed_attr
                raw_content = getattr(msg, "content", "") or ""
            else:
                raw_content = msg.content or ""
                try:
                    parsed_result = json.loads(raw_content)
                except Exception:
                    parsed_result = raw_content

        return {
            "parsed_result": parsed_result,
            "think_text": think_text,
            "work_messages": work_messages,
        }


@component
class SingleStepResponseFormatThinkGenerator(_OpenAIRetryMixin):
    """Single-step generator with thinking + `response_format`.

    This is conceptually like your `chat_completion_struct` but:

      * `thinking=True` for the whole call (via `enable_thinking`).
      * Uses `response_format` for structured output instead of tools.
      * `think_budget` now acts as an overall `max_tokens` cap for the completion.

    Output:
      - parsed_result: as with the previous generator.
      - raw_message: the raw assistant text (may still contain <think> tags,
        depending on your Qwen template configuration).
    """

    def __init__(
        self,
        model: str = "Qwen/Qwen3-32B",
        api_key_env: str = "CHAT_OPENAI_API_KEY",
        base_url_env: str = "VLLM_API_URL",
        max_retries: int = 2,
        wait_start: int = 10,
        wait_multiplier: int = 2,
        max_wait: int = 60,
    ):
        """Create a SingleStepResponseFormatThinkGenerator."""
        _OpenAIRetryMixin.__init__(
            self,
            max_retries=max_retries,
            wait_start=wait_start,
            wait_multiplier=wait_multiplier,
            max_wait=max_wait,
        )
        api_key = os.getenv(api_key_env)
        base_url = os.getenv(base_url_env) or None
        self.client = AsyncOpenAI(api_key=api_key, base_url=base_url)
        self.model = model

    @component.output_types(
        parsed_result=object,
        raw_message=str,
    )
    def run(
        self,
        messages: list[ChatMessage],
        response_format: Any,
        think_budget: int = 256,
        temperature: float = 0.0,
    ) -> dict[str, Any]:
        """Single-step call with thinking enabled and response_format.

        This component only supports async execution. Use run_async() instead.
        """
        raise NotImplementedError(
            "SingleStepResponseFormatThinkGenerator only supports async execution. "
            "Use run_async() or add this component to an async pipeline."
        )

    @component.output_types(
        parsed_result=object,
        raw_message=str,
    )
    async def run_async(
        self,
        messages: list[ChatMessage],
        response_format: Any,
        think_budget: int = 256,
        temperature: float = 0.0,
    ) -> dict[str, Any]:
        """Async variant to run single-step call with thinking enabled and response_format.

        Note: unlike the two-step flows, `think_budget` here limits the
        *entire* completion (thinking + answer), since we only have one call.
        """  # noqa: E501
        oa_messages = _chatmessages_to_openai(messages)

        try:
            resp = await self._chat_completion_with_retries(
                model=self.model,
                messages=oa_messages,
                temperature=temperature,
                max_tokens=think_budget,
                response_format=response_format,
                extra_body={"chat_template_kwargs": {"enable_thinking": True}},
            )
        except Exception:
            return {
                "parsed_result": None,
                "raw_message": "",
            }

        parsed_result: Any = None
        raw_message: str = ""

        if resp.choices:
            msg = resp.choices[0].message
            raw_message = msg.content or ""
            parsed_attr = getattr(msg, "parsed", None)
            if parsed_attr is not None:
                parsed_result = parsed_attr
            else:
                try:
                    parsed_result = json.loads(raw_message)
                except Exception:
                    parsed_result = raw_message

        return {
            "parsed_result": parsed_result,
            "raw_message": raw_message,
        }

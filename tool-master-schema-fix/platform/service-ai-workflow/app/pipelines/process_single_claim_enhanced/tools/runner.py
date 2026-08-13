"""Shared tool-agent runner for enhanced single-claim components.

This module owns the reusable iterative tool loop used by the enhanced
coverage-verification and service-line recommendation paths. It handles tool
execution, tool-result caching, and the final structured-output request while
delegating message adaptation and JSON finalization to helper modules.
"""

from __future__ import annotations

import json
from collections.abc import Callable
from dataclasses import dataclass
from time import monotonic
from typing import Any

from haystack.components.tools import ToolInvoker
from haystack.dataclasses import ChatMessage, ToolCall
from library_ai_logging.logging_config import setup_logging
from pydantic import BaseModel

from app.components.llm.retry_chat_generator import RetryableChatGenerator
from app.components.llm.structured_chat import build_json_schema_response_format
from app.execution import raise_if_interrupt_requested
from app.pipelines.process_single_claim_enhanced.prompts.structured_output import (
    build_finalization_system_prompt,
)

from .finalization import (
    build_tool_call_payload_error,
    build_tool_evidence_block,
    is_tool_call_payload,
    make_tool_cache_key,
    parse_model_json,
    try_validate_existing_json,
)
from .logging import (
    summarize_chat_completion_response,
    tool_result_name,
    tool_result_preview,
    truncate_for_log,
)
from .openai_adapter import (
    assistant_message_to_openai_dict,
    extract_tool_calls,
    to_openai_tool,
    tool_message_to_openai_dict,
)

logger = setup_logging()


@dataclass
class ToolAgentRunResult:
    """Structured result returned by the shared tool agent runner."""

    final_model: BaseModel
    raw_text: str
    parsed: dict[str, Any]
    tool_calls_made: list[dict[str, Any]]
    iterations: int
    tool_calls_made_count: int
    tool_calls_executed_count: int
    tool_calls_cached_count: int
    tool_names_used: list[str]
    finalization_attempts: int
    finalization_duration_ms: int


class ToolAgentRunner:
    """DS-style tool loop followed by a separate structured finalization call."""

    def __init__(
        self,
        *,
        generator: RetryableChatGenerator,
        max_iterations: int,
        max_tokens: int,
        final_structured_retries: int = 3,
    ) -> None:
        """Initialize the shared tool-enabled runner."""
        self.generator = generator
        self.max_iterations = max_iterations
        self.max_tokens = max_tokens
        self.final_structured_retries = final_structured_retries

    async def run(
        self,
        *,
        context_label: str,
        system_prompt: str,
        user_prompt: str,
        tools: list[Any],
        output_model: type[BaseModel],
        temperature: float,
        inject_fields: dict[str, Any] | None = None,
        payload_validator: Callable[[dict[str, Any]], BaseModel] | None = None,
    ) -> ToolAgentRunResult:
        """Run tool-enabled reasoning, then request final structured output."""
        tool_invoker = ToolInvoker(
            tools=tools,
            raise_on_failure=True,
            convert_result_to_json_string=False,
            max_workers=1,
        )
        openai_tools = [to_openai_tool(tool) for tool in tools]
        messages: list[dict[str, Any]] = [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ]
        tool_calls_made: list[dict[str, Any]] = []
        cached_tool_results: dict[str, str] = {}
        tool_calls_executed_count = 0
        tool_calls_cached_count = 0
        tool_names_used: set[str] = set()
        iterations = 0
        raw_text = ""

        logger.info(
            "[%s] Starting tool-enabled run (max %s iterations)",
            context_label,
            self.max_iterations,
        )

        for iteration in range(1, self.max_iterations + 1):
            raise_if_interrupt_requested(f"{context_label}:tool_loop:{iteration}")
            iterations = iteration
            response = await self.generator.run_chat_completions_async(
                messages=messages,
                tools=openai_tools,
                tool_choice="auto",
                temperature=temperature,
                max_tokens=self.max_tokens,
            )
            message = response.choices[0].message
            raw_text = message.content or ""
            response_summary = summarize_chat_completion_response(response)
            logger.info(
                "[%s] Iteration %s response summary: finish_reason=%s tool_calls=%s "
                "prompt_tokens=%s completion_tokens=%s content_preview=%r",
                context_label,
                iteration,
                response_summary["finish_reason"],
                response_summary["tool_call_names"],
                response_summary["prompt_tokens"],
                response_summary["completion_tokens"],
                response_summary["content_preview"],
            )
            assistant_message = assistant_message_to_openai_dict(message)
            messages.append(assistant_message)

            tool_calls = extract_tool_calls(message)
            if not tool_calls:
                logger.info(
                    "[%s] Iteration %s returned no tool calls; ending tool loop",
                    context_label,
                    iteration,
                )
                break

            logger.info(
                "[%s] Iteration %s executing tools: %s",
                context_label,
                iteration,
                [call["name"] for call in tool_calls],
            )

            for call in tool_calls:
                raise_if_interrupt_requested(
                    f"{context_label}:tool_call:{call['name']}"
                )
                tool_names_used.add(call["name"])
                cache_key = make_tool_cache_key(call["name"], call["arguments"])
                cached_result = cached_tool_results.get(cache_key)
                if cached_result is not None:
                    tool_calls_cached_count += 1
                    logger.info(
                        "[%s] Iteration %s reusing cached tool result for %s(%s)",
                        context_label,
                        iteration,
                        call["name"],
                        truncate_for_log(
                            json.dumps(call["arguments"], ensure_ascii=False), 200
                        ),
                    )
                    tool_calls_made.append(
                        {
                            "iteration": iteration,
                            "tool_name": call["name"],
                            "arguments": call["arguments"],
                            "result": cached_result,
                            "cached": True,
                        }
                    )
                    messages.append(
                        {
                            "role": "tool",
                            "tool_call_id": call["id"],
                            "name": call["name"],
                            "content": cached_result,
                        }
                    )
                    continue

                haystack_call = ToolCall(
                    tool_name=call["name"],
                    arguments=call["arguments"],
                    id=call["id"],
                )
                invoker_output = await tool_invoker.run_async(
                    messages=[ChatMessage.from_assistant(tool_calls=[haystack_call])]
                )
                tool_calls_executed_count += 1
                tool_message = invoker_output["tool_messages"][0]
                openai_tool_message = tool_message_to_openai_dict(tool_message)
                cached_tool_results[cache_key] = openai_tool_message["content"]
                tool_calls_made.append(
                    {
                        "iteration": iteration,
                        "tool_name": call["name"],
                        "arguments": call["arguments"],
                        "result": openai_tool_message["content"],
                        "cached": False,
                    }
                )
                logger.info(
                    "[%s] Iteration %s tool %s returned content preview=%r",
                    context_label,
                    iteration,
                    tool_result_name(tool_message),
                    truncate_for_log(tool_result_preview(tool_message), 500),
                )
                messages.append(openai_tool_message)

        finalization_started = monotonic()
        (
            parsed,
            raw_text,
            finalization_attempts,
        ) = await self._finalize_structured_output(
            context_label=context_label,
            messages=messages,
            output_model=output_model,
            temperature=temperature,
            raw_text=raw_text,
            inject_fields=inject_fields,
            payload_validator=payload_validator,
        )
        finalization_duration_ms = max(
            0, int((monotonic() - finalization_started) * 1000)
        )
        final_model = (
            payload_validator(parsed)
            if payload_validator is not None
            else output_model.model_validate(parsed)
        )
        return ToolAgentRunResult(
            final_model=final_model,
            raw_text=raw_text,
            parsed=parsed,
            tool_calls_made=tool_calls_made,
            iterations=iterations,
            tool_calls_made_count=len(tool_calls_made),
            tool_calls_executed_count=tool_calls_executed_count,
            tool_calls_cached_count=tool_calls_cached_count,
            tool_names_used=sorted(tool_names_used),
            finalization_attempts=finalization_attempts,
            finalization_duration_ms=finalization_duration_ms,
        )

    async def _finalize_structured_output(
        self,
        *,
        context_label: str,
        messages: list[dict[str, Any]],
        output_model: type[BaseModel],
        temperature: float,
        raw_text: str,
        inject_fields: dict[str, Any] | None,
        payload_validator: Callable[[dict[str, Any]], BaseModel] | None,
    ) -> tuple[dict[str, Any], str, int]:
        parsed = try_validate_existing_json(
            raw_text,
            output_model,
            inject_fields,
            payload_validator,
        )
        if parsed is not None:
            logger.info(
                "[%s] Final response already matched structured output", context_label
            )
            return parsed, raw_text, 0

        response_format = build_json_schema_response_format(output_model)
        required_fields = output_model.model_json_schema().get("required", [])
        evidence_block = build_tool_evidence_block(messages)
        final_messages = [
            {
                "role": "system",
                "content": build_finalization_system_prompt(output_model),
            },
            *[message for message in messages if message.get("role") != "system"],
            {
                "role": "user",
                "content": (
                    "You have finished gathering evidence. Now return ONLY a "
                    "single raw JSON object matching the required schema. "
                    "Do not return prose, "
                    "markdown, reasoning, or code fences. "
                    "Tool use is over. Do NOT return JSON with `name` and "
                    "`arguments`; return the final schema fields directly. "
                    f"Required fields: {required_fields}."
                    f"{evidence_block}"
                ),
            },
        ]
        last_error: Exception | None = None
        last_text = raw_text

        for attempt in range(self.final_structured_retries + 1):
            raise_if_interrupt_requested(f"{context_label}:finalize:{attempt + 1}")
            if attempt > 0 and last_error is not None:
                logger.warning(
                    "[%s] Final structured attempt %s retrying after error: %s",
                    context_label,
                    attempt + 1,
                    truncate_for_log(str(last_error), 200),
                )
                final_messages.append(
                    {
                        "role": "user",
                        "content": (
                            "Your previous response did not match the required schema. "
                            "Return ONLY a single raw JSON object. "
                            "Do NOT return a tool call or JSON containing "
                            "`name` and `arguments`. "
                            f"Previous error: {truncate_for_log(str(last_error), 200)}"
                        ),
                    }
                )

            response = await self.generator.run_chat_completions_async(
                messages=final_messages,
                tools=[],
                tool_choice="none",
                response_format=response_format,
                temperature=temperature,
                max_tokens=self.max_tokens,
                extra_body={"chat_template_kwargs": {"enable_thinking": False}},
            )
            last_text = response.choices[0].message.content or ""
            logger.info(
                "[%s] Final structured attempt %s received %s chars",
                context_label,
                attempt + 1,
                len(last_text),
            )
            try:
                parsed = parse_model_json(last_text, inject_fields)
                if is_tool_call_payload(parsed):
                    raise build_tool_call_payload_error(parsed)
                if payload_validator is not None:
                    payload_validator(parsed)
                else:
                    output_model.model_validate(parsed)
                return parsed, last_text, attempt + 1
            except Exception as exc:  # noqa: BLE001
                last_error = exc

        assert last_error is not None
        raise RuntimeError(
            "Final structured output did not match the required JSON schema. "
            f"Last error: {last_error}"
        ) from last_error

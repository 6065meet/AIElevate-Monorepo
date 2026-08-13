"""Logging-oriented helpers for enhanced tool agents."""

from __future__ import annotations

from typing import Any

from haystack.dataclasses import ChatMessage


def tool_result_preview(tool_message: ChatMessage) -> Any:
    """Return the first tool result payload for logging."""
    results = tool_message.tool_call_results or []
    if not results:
        return None
    return results[0].result


def tool_result_name(tool_message: ChatMessage) -> str:
    """Return the originating tool name for a result message."""
    results = tool_message.tool_call_results or []
    if not results or not results[0].origin:
        return "<unknown>"
    return results[0].origin.tool_name


def truncate_for_log(value: Any, length: int = 500) -> str:
    """Truncate arbitrary values for structured logs."""
    text = str(value)
    if len(text) <= length:
        return text
    return text[:length] + "..."


def summarize_chat_completion_response(response: Any) -> dict[str, Any]:
    """Return a small logging summary for a chat completion response."""
    choice = response.choices[0]
    message = choice.message
    tool_calls = getattr(message, "tool_calls", None) or []
    usage = getattr(response, "usage", None)
    return {
        "finish_reason": getattr(choice, "finish_reason", None),
        "tool_call_names": [call.function.name for call in tool_calls],
        "prompt_tokens": getattr(usage, "prompt_tokens", None),
        "completion_tokens": getattr(usage, "completion_tokens", None),
        "content_preview": truncate_for_log(getattr(message, "content", "") or "", 500),
    }

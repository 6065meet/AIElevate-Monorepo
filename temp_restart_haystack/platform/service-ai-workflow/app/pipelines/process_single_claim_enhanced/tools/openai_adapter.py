"""OpenAI/Haystack tool-call adapter helpers for enhanced agents."""

from __future__ import annotations

import json
from typing import Any

from haystack.dataclasses import ChatMessage


def assistant_message_to_openai_dict(message: Any) -> dict[str, Any]:
    """Normalize assistant messages into OpenAI chat history payloads."""
    payload: dict[str, Any] = {
        "role": "assistant",
        "content": getattr(message, "content", None) or "",
    }
    tool_calls = getattr(message, "tool_calls", None) or []
    if tool_calls:
        payload["tool_calls"] = [
            {
                "id": tool_call.id,
                "type": "function",
                "function": {
                    "name": tool_call.function.name,
                    "arguments": tool_call.function.arguments,
                },
            }
            for tool_call in tool_calls
        ]
    return payload


def extract_tool_calls(message: Any) -> list[dict[str, Any]]:
    """Extract JSON arguments from assistant tool calls."""
    tool_calls = getattr(message, "tool_calls", None) or []
    extracted: list[dict[str, Any]] = []
    for tool_call in tool_calls:
        raw_arguments = tool_call.function.arguments or ""
        if not raw_arguments.strip():
            raise ValueError(
                f"Tool call {tool_call.function.name!r} returned empty arguments."
            )
        extracted.append(
            {
                "id": tool_call.id,
                "name": tool_call.function.name,
                "arguments": json.loads(raw_arguments),
            }
        )
    return extracted


def to_openai_tool(tool: Any) -> dict[str, Any]:
    """Convert a Haystack tool into OpenAI tool schema."""
    spec = tool.tool_spec
    return {
        "type": "function",
        "function": {
            "name": spec["name"],
            "parameters": spec.get("parameters", {}),
        },
    }


def tool_message_to_openai_dict(tool_message: ChatMessage) -> dict[str, Any]:
    """Normalize Haystack tool result messages into OpenAI chat history."""
    results = tool_message.tool_call_results or []
    if not results:
        raise RuntimeError("ToolInvoker returned a tool message without results.")
    result = results[0]
    content = result.result
    if not isinstance(content, str):
        content = json.dumps(content, ensure_ascii=False)
    return {
        "role": "tool",
        "tool_call_id": result.origin.id if result.origin else "",
        "name": result.origin.tool_name if result.origin else "",
        "content": content,
    }

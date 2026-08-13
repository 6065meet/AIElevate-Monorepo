"""Structured-output finalization helpers for enhanced tool agents."""

from __future__ import annotations

import json
from collections.abc import Callable
from typing import Any

from pydantic import BaseModel

from app.components.llm.structured_chat import _sanitize_json_response

from .logging import truncate_for_log


def parse_model_json(
    raw_text: str,
    inject_fields: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Parse a model response into a validated JSON object payload."""
    sanitized = _sanitize_json_response(raw_text)
    if not sanitized or not sanitized.strip():
        raise ValueError("Structured output response was empty.")
    if not sanitized.lstrip().startswith("{"):
        raise ValueError("Structured output response did not contain a JSON object.")
    parsed = json.loads(sanitized)
    if not isinstance(parsed, dict):
        raise ValueError("Structured output response was not a JSON object.")
    if inject_fields:
        parsed = {**parsed, **inject_fields}
    return parsed


def is_tool_call_payload(payload: dict[str, Any]) -> bool:
    """Return True when parsed JSON looks like a tool-call envelope."""
    return (
        isinstance(payload, dict)
        and isinstance(payload.get("name"), str)
        and isinstance(payload.get("arguments"), dict)
    )


def build_tool_call_payload_error(payload: dict[str, Any]) -> ValueError:
    """Return a targeted validation error for faux tool-call JSON payloads."""
    tool_name = payload.get("name", "<unknown>")
    return ValueError(
        "Structured output response returned a tool-call payload instead of the "
        f"final JSON object (tool={tool_name}). Tool use is over; return the "
        "schema fields directly, not `name`/`arguments`."
    )


def try_validate_existing_json(
    raw_text: str,
    output_model: type[BaseModel],
    inject_fields: dict[str, Any] | None,
    payload_validator: Callable[[dict[str, Any]], BaseModel] | None = None,
) -> dict[str, Any] | None:
    """Return existing model output when it already matches the final schema."""
    if not raw_text:
        return None
    sanitized = _sanitize_json_response(raw_text)
    if not sanitized or not sanitized.lstrip().startswith("{"):
        return None
    try:
        parsed = parse_model_json(raw_text, inject_fields)
        if is_tool_call_payload(parsed):
            return None
        if payload_validator is not None:
            payload_validator(parsed)
        else:
            output_model.model_validate(parsed)
        return parsed
    except Exception:  # noqa: BLE001
        return None


def build_tool_evidence_block(messages: list[dict[str, Any]]) -> str:
    """Build a condensed evidence block from tool output history."""
    evidence_lines: list[str] = []
    for message in messages:
        if message.get("role") != "tool":
            continue
        tool_name = message.get("name", "tool")
        tool_content = message.get("content", "")
        evidence_lines.append(
            f"[{tool_name}] {truncate_for_log(str(tool_content), 600)}"
        )
    if not evidence_lines:
        return ""
    return (
        "\n\nEvidence from your tool calls that you must use in the JSON fields:\n"
        + "\n---\n".join(evidence_lines)
    )


def make_tool_cache_key(tool_name: str, arguments: dict[str, Any]) -> str:
    """Build a stable cache key for tool results."""
    return f"{tool_name}:{json.dumps(arguments, sort_keys=True, ensure_ascii=False)}"

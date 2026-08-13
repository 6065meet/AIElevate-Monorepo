"""Helpers for strict structured output over the Haystack chat path."""

import re
from typing import TypeVar

from haystack.dataclasses import ChatMessage
from pydantic import BaseModel

from app.components.llm.retry_chat_generator import RetryableChatGenerator

_ModelT = TypeVar("_ModelT", bound=BaseModel)


def _escape_control_chars_in_strings(text: str) -> str:
    r"""Escape literal newlines/tabs/CRs that appear inside JSON string values.

    vLLM disables constrained decoding for Qwen3 reasoning models when they
    enter thinking mode, so the JSON schema guarantee is silently dropped on
    multi-paragraph responses. The model then emits raw line breaks inside the
    JSON string value instead of the required \n escape sequence, which causes
    Pydantic's strict jiter parser to raise json_invalid.

    This walks the JSON character-by-character so that only characters *inside*
    a quoted string are escaped — structural whitespace between tokens is left
    untouched.
    """
    result: list[str] = []
    in_string = False
    escaped = False
    _escapes = {"\n": "\\n", "\r": "\\r", "\t": "\\t"}
    for ch in text:
        if escaped:
            result.append(ch)
            escaped = False
        elif ch == "\\":
            escaped = True
            result.append(ch)
        elif ch == '"':
            in_string = not in_string
            result.append(ch)
        elif in_string and ch in _escapes:
            result.append(_escapes[ch])
        else:
            result.append(ch)
    return "".join(result)


def _sanitize_json_response(text: str) -> str:
    """Sanitize JSON response by removing control characters and other invalid chars.

    This addresses issues where LLM responses contain:
    - Control characters (\u0000-\u001f) in strings
    - Null bytes and other unprintable characters
    - Incomplete or malformed JSON structures
    """
    if not text:
        return text

    # Remove control characters (ASCII 0-31) except newline, tab, carriage return.
    # Those three must be handled separately because they may appear as literal
    # characters inside JSON string values (invalid per RFC 8259) when vLLM's
    # constrained decoding is disabled for Qwen3 reasoning models.
    sanitized = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f]", "", text)

    # Escape literal \n, \r, \t inside JSON string values so strict parsers
    # (e.g. Pydantic's jiter) don't reject them as control characters.
    sanitized = _escape_control_chars_in_strings(sanitized)

    # Also handle some common issues:
    # 1. Remove any leading/trailing whitespace and non-JSON chars
    sanitized = sanitized.strip()

    # 2. If response somehow got split or contains trailing garbage, try to extract JSON
    #    by finding the first { and last }
    if sanitized and not sanitized.startswith("{"):
        # Look for first { in the text
        first_brace = sanitized.find("{")
        if first_brace != -1:
            sanitized = sanitized[first_brace:]

    if sanitized and not sanitized.endswith("}"):
        # Find the last } and truncate there
        last_brace = sanitized.rfind("}")
        if last_brace != -1:
            sanitized = sanitized[: last_brace + 1]

    return sanitized


def build_json_schema_response_format(output_model: type[BaseModel]) -> dict:
    """Build the OpenAI-compatible json_schema response_format payload."""
    return {
        "type": "json_schema",
        "json_schema": {
            "name": output_model.__name__.lstrip("_") or output_model.__name__,
            "strict": True,
            "schema": output_model.model_json_schema(),
        },
    }


async def run_pydantic_chat_async(
    generator: RetryableChatGenerator,
    messages: list[ChatMessage],
    output_model: type[_ModelT],
    temperature: float,
    max_tokens: int,
) -> _ModelT:
    """Run a strict JSON-schema chat call and validate the assistant reply."""
    wrapped_generator = getattr(generator, "generator", None)
    configured_response_format = (
        getattr(wrapped_generator, "generation_kwargs", {}) or {}
    )
    generation_kwargs = {
        "temperature": temperature,
        "max_tokens": max_tokens,
    }
    if "response_format" not in configured_response_format:
        generation_kwargs["response_format"] = build_json_schema_response_format(
            output_model
        )
    result = await generator.run_async(
        messages=messages,
        generation_kwargs=generation_kwargs,
    )
    replies = result.get("replies") or []
    if not replies or not replies[0].text:
        raise ValueError(f"{output_model.__name__} chat reply was empty")

    # Sanitize the JSON response before parsing
    sanitized_text = _sanitize_json_response(replies[0].text)
    if not sanitized_text:
        raise ValueError(
            f"{output_model.__name__} chat reply was empty after sanitization. "
            f"Original text: {replies[0].text[:100]}..."
        )

    return output_model.model_validate_json(sanitized_text)

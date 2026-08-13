"""Tests for strict structured chat helper."""

from unittest.mock import AsyncMock

import pytest
from haystack.dataclasses import ChatMessage
from pydantic import BaseModel

from app.components.llm.structured_chat import (
    _escape_control_chars_in_strings,
    _sanitize_json_response,
    run_pydantic_chat_async,
)


class _Payload(BaseModel):
    value: str


@pytest.mark.asyncio
async def test_run_pydantic_chat_async_validates_assistant_json():
    """Structured chat helper should validate assistant JSON strictly."""
    generator = AsyncMock()
    generator.run_async.return_value = {
        "replies": [ChatMessage.from_assistant('{"value":"ok"}')]
    }

    result = await run_pydantic_chat_async(
        generator=generator,
        messages=[ChatMessage.from_user("format me")],
        output_model=_Payload,
        temperature=0.1,
        max_tokens=50,
    )

    assert result == _Payload(value="ok")
    kwargs = generator.run_async.call_args.kwargs
    assert kwargs["generation_kwargs"]["response_format"]["type"] == "json_schema"
    assert (
        kwargs["generation_kwargs"]["response_format"]["json_schema"]["strict"] is True
    )


@pytest.mark.asyncio
async def test_run_pydantic_chat_async_raises_on_invalid_json():
    """Strict helper should fail on non-JSON assistant output."""
    generator = AsyncMock()
    generator.run_async.return_value = {
        "replies": [ChatMessage.from_assistant("plain text")]
    }

    with pytest.raises(ValueError):
        await run_pydantic_chat_async(
            generator=generator,
            messages=[ChatMessage.from_user("format me")],
            output_model=_Payload,
            temperature=0.1,
            max_tokens=50,
        )


@pytest.mark.asyncio
async def test_run_pydantic_chat_async_respects_preconfigured_response_format():
    """Helper should not inject response_format when generator already has one."""
    wrapped = type(
        "Wrapped",
        (),
        {"generation_kwargs": {"response_format": {"type": "json_schema"}}},
    )()
    generator = AsyncMock()
    generator.generator = wrapped
    generator.run_async.return_value = {
        "replies": [ChatMessage.from_assistant('{"value":"ok"}')]
    }

    result = await run_pydantic_chat_async(
        generator=generator,
        messages=[ChatMessage.from_user("format me")],
        output_model=_Payload,
        temperature=0.1,
        max_tokens=50,
    )

    assert result == _Payload(value="ok")
    assert generator.run_async.call_args.kwargs["generation_kwargs"] == {
        "temperature": 0.1,
        "max_tokens": 50,
    }


@pytest.mark.asyncio
async def test_run_pydantic_chat_async_raises_on_empty_reply():
    """Empty assistant replies should raise a clear validation error."""
    generator = AsyncMock()
    generator.run_async.return_value = {"replies": []}

    with pytest.raises(ValueError, match="chat reply was empty"):
        await run_pydantic_chat_async(
            generator=generator,
            messages=[ChatMessage.from_user("format me")],
            output_model=_Payload,
            temperature=0.1,
            max_tokens=50,
        )


def test_sanitize_json_response_removes_control_characters():
    """Sanitizer should remove control characters from JSON strings."""
    # JSON with embedded null byte and other control characters
    dirty_json = '{"value":"hello\x00world\x01test"}'
    result = _sanitize_json_response(dirty_json)
    # Control characters \x00 and \x01 are removed
    assert result == '{"value":"helloworldtest"}'


def test_sanitize_json_response_handles_empty_string():
    """Sanitizer should return empty string for empty input."""
    assert _sanitize_json_response("") == ""
    assert _sanitize_json_response(None) is None


def test_sanitize_json_response_strips_whitespace():
    """Sanitizer should strip leading/trailing whitespace."""
    result = _sanitize_json_response('  {"value":"ok"}  ')
    assert result == '{"value":"ok"}'


def test_sanitize_json_response_extracts_json_from_garbage():
    """Sanitizer should extract valid JSON from surrounding garbage."""
    dirty = 'Some text before {"value":"ok"} and after'
    result = _sanitize_json_response(dirty)
    assert result == '{"value":"ok"}'


def test_sanitize_json_response_truncates_at_last_brace():
    """Sanitizer should find last closing brace and truncate."""
    dirty = '{"value":"ok"} some trailing garbage text'
    result = _sanitize_json_response(dirty)
    assert result == '{"value":"ok"}'


def test_sanitize_json_response_handles_nested_json():
    """Sanitizer should handle nested JSON structures."""
    clean_json = '{"outer":{"inner":"value"}}'
    result = _sanitize_json_response(clean_json)
    assert result == clean_json


def test_sanitize_json_response_with_newlines_and_tabs():
    """Sanitizer should preserve valid JSON formatting (newlines, tabs)."""
    formatted = '{\n  "value": "ok"\n}'
    result = _sanitize_json_response(formatted)
    # Newlines and tabs are valid in JSON, should be preserved
    assert '"value"' in result
    assert '"ok"' in result


# ---------------------------------------------------------------------------
# _escape_control_chars_in_strings — direct unit tests
# ---------------------------------------------------------------------------


def test_escape_control_chars_leaves_structural_whitespace():
    """Newlines between JSON tokens (structural) must NOT be escaped."""
    # Top-level newlines between tokens are structural — leave them alone so
    # the JSON remains valid for any downstream parser that expects them.
    formatted = '{\n  "k": "v"\n}'
    result = _escape_control_chars_in_strings(formatted)
    assert result == formatted


def test_escape_control_chars_escapes_newline_inside_string():
    r"""A raw newline inside a quoted value must become \n."""
    raw = '{"analysis": "line one\nline two"}'
    result = _escape_control_chars_in_strings(raw)
    assert "\\n" in result
    assert "\n" not in result.split('"analysis"')[1].split('"')[1]


def test_escape_control_chars_does_not_double_escape():
    r"""Already-escaped sequences like \n must not be touched."""
    already_escaped = '{"v": "line one\\nline two"}'
    result = _escape_control_chars_in_strings(already_escaped)
    assert result == already_escaped


def test_escape_control_chars_handles_empty_string():
    """Empty input passes through unchanged."""
    assert _escape_control_chars_in_strings("") == ""


def test_sanitize_json_response_escapes_literal_newline_inside_string():
    """Literal newline inside a JSON string value must be escaped.

    Ensures strict parsers like Pydantic's jiter do not reject the output.
    """
    from pydantic import BaseModel

    class _M(BaseModel):
        analysis: str

    # Simulate the exact failure: LLM returns a real \n inside the string value
    raw = '{"analysis": "line one\nline two"}'
    result = _sanitize_json_response(raw)
    parsed = _M.model_validate_json(result)
    assert "line one" in parsed.analysis
    assert "line two" in parsed.analysis


def test_sanitize_json_response_escapes_tab_and_cr_inside_string():
    """Literal tab and carriage-return inside a JSON string value are escaped."""
    from pydantic import BaseModel

    class _M(BaseModel):
        v: str

    raw = '{"v": "col1\tcol2\rend"}'
    result = _sanitize_json_response(raw)
    parsed = _M.model_validate_json(result)
    assert "col1" in parsed.v


@pytest.mark.asyncio
async def test_run_pydantic_chat_async_sanitizes_control_characters():
    """Structured chat should handle responses with control characters."""
    generator = AsyncMock()
    # JSON with embedded control character in a string value
    dirty_response = '{"value":"text\\u0000with\\u0001nullbytes"}'
    generator.run_async.return_value = {
        "replies": [ChatMessage.from_assistant(dirty_response)]
    }

    # Should sanitize and parse successfully
    result = await run_pydantic_chat_async(
        generator=generator,
        messages=[ChatMessage.from_user("format me")],
        output_model=_Payload,
        temperature=0.1,
        max_tokens=50,
    )

    assert isinstance(result, _Payload)


@pytest.mark.asyncio
async def test_run_pydantic_chat_async_handles_qwen3_multiline_response():
    """Simulate the exact Qwen3 reasoning-mode bug.

    A literal newline inside a JSON string value is caused by vLLM disabling
    constrained decoding in thinking mode. The sanitizer must escape it so
    Pydantic's jiter parser doesn't reject it.
    """

    class _ClinicalOutput(BaseModel):
        analysis: str

    generator = AsyncMock()
    # vLLM returns a raw newline inside the "analysis" string — the actual
    # failure pattern from the production error logged on 2026-03-24.
    multiline_response = (
        '{"analysis": "The clinical analysis shows severe symptoms.'
        '\nFurther therapeutic strategy is required."}'
    )
    generator.run_async.return_value = {
        "replies": [ChatMessage.from_assistant(multiline_response)]
    }

    result = await run_pydantic_chat_async(
        generator=generator,
        messages=[ChatMessage.from_user("analyze")],
        output_model=_ClinicalOutput,
        temperature=0.3,
        max_tokens=32000,
    )

    assert "clinical analysis" in result.analysis
    assert "therapeutic strategy" in result.analysis

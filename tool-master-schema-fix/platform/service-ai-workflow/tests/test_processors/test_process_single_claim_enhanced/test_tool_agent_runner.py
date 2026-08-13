"""Targeted tests for shared tool agent runner helpers and edge cases."""

import importlib
import json
from types import SimpleNamespace

import pytest
from pydantic import BaseModel

from app.execution import InterruptException
from app.pipelines.process_single_claim_enhanced.prompts.structured_output import (
    build_finalization_system_prompt,
)
from app.pipelines.process_single_claim_enhanced.tools import (
    openai_adapter as openai_adapter_module,
)
from app.pipelines.process_single_claim_enhanced.tools.finalization import (
    build_tool_call_payload_error,
    build_tool_evidence_block,
    is_tool_call_payload,
    parse_model_json,
    try_validate_existing_json,
)
from app.pipelines.process_single_claim_enhanced.tools.logging import (
    summarize_chat_completion_response,
    tool_result_name,
    tool_result_preview,
    truncate_for_log,
)

runner_module = importlib.import_module(
    "app.pipelines.process_single_claim_enhanced.tools.runner"
)


class _OutputModel(BaseModel):
    answer: str
    reference_id: str | None = None


class _FakeToolCall:
    def __init__(self, tool_id: str, name: str, arguments: dict):
        self.id = tool_id
        self.function = SimpleNamespace(
            name=name,
            arguments=json.dumps(arguments),
        )


class _FakeResponse:
    def __init__(self, tool_calls=None, content="", finish_reason="stop", usage=None):
        self.choices = [
            SimpleNamespace(
                message=SimpleNamespace(content=content, tool_calls=tool_calls or []),
                finish_reason=finish_reason,
            )
        ]
        self.usage = usage


@pytest.mark.asyncio
async def test_runner_reuses_cached_tool_results_and_retries_final_json(monkeypatch):
    """Duplicate tool calls should reuse cached results and final JSON should retry."""
    generator = SimpleNamespace()
    responses = iter(
        [
            _FakeResponse(
                tool_calls=[_FakeToolCall("call-1", "search_policy_text", {"q": "A"})],
                finish_reason="tool_calls",
            ),
            _FakeResponse(
                tool_calls=[_FakeToolCall("call-2", "search_policy_text", {"q": "A"})],
                finish_reason="tool_calls",
            ),
            _FakeResponse(
                tool_calls=[],
                content="done gathering",
                finish_reason="stop",
            ),
            _FakeResponse(tool_calls=[], content="not json", finish_reason="stop"),
            _FakeResponse(
                tool_calls=[],
                content='{"answer":"final answer"}',
                finish_reason="stop",
            ),
        ]
    )
    captured_messages = []

    async def _fake_run_chat_completions_async(**kwargs):
        captured_messages.append(kwargs["messages"])
        return next(responses)

    generator.run_chat_completions_async = _fake_run_chat_completions_async
    runner = runner_module.ToolAgentRunner(
        generator=generator,
        max_iterations=5,
        max_tokens=200,
        final_structured_retries=3,
    )

    class _FakeToolInvoker:
        def __init__(self, **kwargs):
            self.kwargs = kwargs

        async def run_async(self, messages):
            tool_call = messages[0].tool_calls[0]
            tool_message = SimpleNamespace(
                tool_call_results=[
                    SimpleNamespace(
                        result={"status": "ok", "query": tool_call.arguments["q"]},
                        origin=SimpleNamespace(
                            id=tool_call.id,
                            tool_name=tool_call.tool_name,
                        ),
                    )
                ]
            )
            return {"tool_messages": [tool_message]}

    monkeypatch.setattr(runner_module, "ToolInvoker", _FakeToolInvoker)

    result = await runner.run(
        context_label="test",
        system_prompt="system",
        user_prompt="user",
        tools=[SimpleNamespace(tool_spec={"name": "search_policy_text"})],
        output_model=_OutputModel,
        temperature=0.0,
        inject_fields={"reference_id": "R1"},
    )

    assert result.final_model.answer == "final answer"
    assert result.final_model.reference_id == "R1"
    assert result.tool_calls_made[0]["cached"] is False
    assert result.tool_calls_made[1]["cached"] is True
    assert result.tool_calls_made[1]["result"] == result.tool_calls_made[0]["result"]
    assert result.iterations == 3
    assert captured_messages[-1][-1]["role"] == "user"
    assert any(
        entry["role"] == "user"
        and "previous response did not match the required schema" in entry["content"]
        for entry in captured_messages[-1]
    )


@pytest.mark.asyncio
async def test_runner_disables_tools_during_final_structured_output(monkeypatch):
    """Final structured pass should disable tools and backend thinking."""
    generator = SimpleNamespace()
    calls = []

    async def _fake_run_chat_completions_async(**kwargs):
        calls.append(kwargs)
        if len(calls) == 1:
            return _FakeResponse(
                tool_calls=[],
                content="done gathering",
                finish_reason="stop",
            )
        return _FakeResponse(
            tool_calls=[],
            content='{"answer":"final answer"}',
            finish_reason="stop",
        )

    generator.run_chat_completions_async = _fake_run_chat_completions_async
    runner = runner_module.ToolAgentRunner(
        generator=generator,
        max_iterations=5,
        max_tokens=200,
    )

    class _FakeToolInvoker:
        def __init__(self, **kwargs):
            self.kwargs = kwargs

        async def run_async(self, messages):
            raise AssertionError("ToolInvoker should not be called for no-tool turns")

    monkeypatch.setattr(runner_module, "ToolInvoker", _FakeToolInvoker)

    result = await runner.run(
        context_label="test",
        system_prompt="system",
        user_prompt="user",
        tools=[SimpleNamespace(tool_spec={"name": "unused", "parameters": {}})],
        output_model=_OutputModel,
        temperature=0.0,
    )

    assert result.final_model.answer == "final answer"
    assert len(calls) == 2
    assert calls[1]["tools"] == []
    assert calls[1]["tool_choice"] == "none"
    assert calls[1]["extra_body"] == {
        "chat_template_kwargs": {"enable_thinking": False}
    }
    assert calls[1]["messages"][0]["role"] == "system"
    assert calls[1]["messages"][0]["content"] == build_finalization_system_prompt(
        _OutputModel
    )


@pytest.mark.asyncio
async def test_runner_retries_when_final_structured_output_is_tool_call_shape(
    monkeypatch,
):
    """Tool-call-shaped JSON should be rejected and retried as final output."""
    generator = SimpleNamespace()
    calls = []
    responses = iter(
        [
            _FakeResponse(
                tool_calls=[],
                content="done gathering",
                finish_reason="stop",
            ),
            _FakeResponse(
                tool_calls=[],
                content='{"name":"check_code_coverage","arguments":{"code":"99213"}}',
                finish_reason="stop",
            ),
            _FakeResponse(
                tool_calls=[],
                content='{"answer":"recovered final answer"}',
                finish_reason="stop",
            ),
        ]
    )

    async def _fake_run_chat_completions_async(**kwargs):
        calls.append(kwargs)
        return next(responses)

    generator.run_chat_completions_async = _fake_run_chat_completions_async
    runner = runner_module.ToolAgentRunner(
        generator=generator,
        max_iterations=5,
        max_tokens=200,
        final_structured_retries=2,
    )

    class _FakeToolInvoker:
        def __init__(self, **kwargs):
            self.kwargs = kwargs

        async def run_async(self, messages):
            raise AssertionError("ToolInvoker should not be called for no-tool turns")

    monkeypatch.setattr(runner_module, "ToolInvoker", _FakeToolInvoker)

    result = await runner.run(
        context_label="test",
        system_prompt="system",
        user_prompt="user",
        tools=[SimpleNamespace(tool_spec={"name": "unused", "parameters": {}})],
        output_model=_OutputModel,
        temperature=0.0,
    )

    assert result.final_model.answer == "recovered final answer"
    assert len(calls) == 3
    assert calls[1]["tool_choice"] == "none"
    assert calls[2]["tool_choice"] == "none"
    assert any(
        entry["role"] == "user"
        and "previous response did not match the required schema" in entry["content"]
        for entry in calls[2]["messages"]
    )


@pytest.mark.asyncio
async def test_runner_checks_for_interrupt_between_tool_iterations(monkeypatch):
    """The shared runner should stop before the next model call when interrupted."""
    generator = SimpleNamespace()
    calls = []
    responses = iter(
        [
            _FakeResponse(
                tool_calls=[],
                content="done gathering",
                finish_reason="stop",
            )
        ]
    )

    async def _fake_run_chat_completions_async(**kwargs):
        calls.append(kwargs)
        return next(responses)

    generator.run_chat_completions_async = _fake_run_chat_completions_async
    runner = runner_module.ToolAgentRunner(
        generator=generator,
        max_iterations=5,
        max_tokens=200,
    )

    checkpoints = iter(
        [
            None,
            InterruptException("Execution interrupted at finalize"),
        ]
    )

    def _fake_raise_if_interrupt_requested(_checkpoint):
        outcome = next(checkpoints)
        if outcome is not None:
            raise outcome

    monkeypatch.setattr(
        runner_module,
        "raise_if_interrupt_requested",
        _fake_raise_if_interrupt_requested,
    )

    class _FakeToolInvoker:
        def __init__(self, **kwargs):
            self.kwargs = kwargs

        async def run_async(self, messages):
            raise AssertionError("ToolInvoker should not be called for no-tool turns")

    monkeypatch.setattr(runner_module, "ToolInvoker", _FakeToolInvoker)

    with pytest.raises(InterruptException, match="Execution interrupted at finalize"):
        await runner.run(
            context_label="test",
            system_prompt="system",
            user_prompt="user",
            tools=[SimpleNamespace(tool_spec={"name": "unused", "parameters": {}})],
            output_model=_OutputModel,
            temperature=0.0,
        )

    assert len(calls) == 1


@pytest.mark.asyncio
async def test_runner_returns_existing_valid_json_without_finalization_call():
    """Valid JSON on the no-tool turn should skip the explicit finalization pass."""
    generator = SimpleNamespace()
    calls = []

    async def _fake_run_chat_completions_async(**kwargs):
        calls.append(kwargs)
        return _FakeResponse(
            tool_calls=[],
            content='{"answer":"inline answer","reference_id":"R1"}',
            finish_reason="stop",
        )

    generator.run_chat_completions_async = _fake_run_chat_completions_async
    runner = runner_module.ToolAgentRunner(
        generator=generator,
        max_iterations=5,
        max_tokens=200,
    )

    class _FakeToolInvoker:
        def __init__(self, **kwargs):
            self.kwargs = kwargs

        async def run_async(self, messages):
            raise AssertionError("ToolInvoker should not be called for no-tool turns")

    monkeypatch = pytest.MonkeyPatch()
    monkeypatch.setattr(runner_module, "ToolInvoker", _FakeToolInvoker)

    try:
        result = await runner.run(
            context_label="test",
            system_prompt="system",
            user_prompt="user",
            tools=[SimpleNamespace(tool_spec={"name": "unused", "parameters": {}})],
            output_model=_OutputModel,
            temperature=0.0,
        )
    finally:
        monkeypatch.undo()

    assert result.final_model.answer == "inline answer"
    assert len(calls) == 1


def test_tool_agent_runner_helper_branches():
    """Helper functions should cover empty, injected, and summarization branches."""
    assert try_validate_existing_json("", _OutputModel, None) is None
    assert try_validate_existing_json("plain text", _OutputModel, None) is None
    assert (
        try_validate_existing_json(
            '{"name":"check_code_coverage","arguments":{"procedure_code":"99213"}}',
            _OutputModel,
            None,
        )
        is None
    )
    assert parse_model_json(
        '{"answer":"x"}',
        {"reference_id": "R1"},
    ) == {"answer": "x", "reference_id": "R1"}
    assert (
        build_tool_evidence_block([{"role": "assistant", "content": "no tools"}]) == ""
    )
    assert tool_result_name(SimpleNamespace(tool_call_results=[])) == "<unknown>"
    assert tool_result_preview(SimpleNamespace(tool_call_results=[])) is None
    assert openai_adapter_module.assistant_message_to_openai_dict(
        SimpleNamespace(content="assistant", tool_calls=[])
    ) == {"role": "assistant", "content": "assistant"}
    assert truncate_for_log("abcdef", 3) == "abc..."
    assert summarize_chat_completion_response(
        _FakeResponse(tool_calls=[], content="body", finish_reason="stop", usage=None)
    ) == {
        "finish_reason": "stop",
        "tool_call_names": [],
        "prompt_tokens": None,
        "completion_tokens": None,
        "content_preview": "body",
    }


def test_parse_model_json_sanitizes_control_characters():
    """_parse_model_json should sanitize JSON before parsing."""
    # JSON with embedded control characters
    dirty_json = '{"answer":"hello\x00world"}'
    result = parse_model_json(dirty_json, None)
    assert result == {"answer": "helloworld"}


def test_parse_model_json_sanitizes_and_injects_fields():
    """_parse_model_json should sanitize and inject fields."""
    dirty_json = '{"answer":"test\x01value"}'
    result = parse_model_json(dirty_json, {"reference_id": "REF123"})
    assert result == {"answer": "testvalue", "reference_id": "REF123"}


def test_parse_model_json_extracts_json_from_garbage():
    """_parse_model_json should extract JSON from surrounding text."""
    # JSON embedded in surrounding text
    garbage_text = 'Some prefix text {"answer":"extracted"} some suffix'
    result = parse_model_json(garbage_text, None)
    assert result == {"answer": "extracted"}


def test_try_validate_existing_json_sanitizes_before_validation():
    """_try_validate_existing_json should sanitize before Pydantic validation."""
    # JSON with control characters that would break Pydantic
    dirty_json = '{"answer":"valid\x00text","reference_id":"REF1"}'
    result = try_validate_existing_json(dirty_json, _OutputModel, None)
    assert result is not None
    assert result["answer"] == "validtext"


def test_try_validate_existing_json_returns_none_for_empty():
    """_try_validate_existing_json should return None for empty input."""
    assert try_validate_existing_json("", _OutputModel, None) is None


def test_try_validate_existing_json_returns_none_for_non_json():
    """_try_validate_existing_json should return None if no JSON found."""
    assert (
        try_validate_existing_json("plain text without json", _OutputModel, None)
        is None
    )


def test_try_validate_existing_json_with_inject_fields():
    """_try_validate_existing_json should inject fields and validate."""
    clean_json = '{"answer":"test"}'
    result = try_validate_existing_json(
        clean_json,
        _OutputModel,
        {"reference_id": "INJ1"},
    )
    assert result is not None
    assert result["answer"] == "test"
    assert result["reference_id"] == "INJ1"


@pytest.mark.asyncio
async def test_runner_retries_empty_final_structured_output(monkeypatch):
    """Empty final structured responses should retry instead of surfacing JSONDecodeError."""  # noqa
    generator = SimpleNamespace()
    responses = iter(
        [
            _FakeResponse(
                tool_calls=[], content="done gathering", finish_reason="stop"
            ),
            _FakeResponse(tool_calls=[], content="", finish_reason="stop"),
            _FakeResponse(
                tool_calls=[],
                content='{"answer":"recovered"}',
                finish_reason="stop",
            ),
        ]
    )

    async def _fake_run_chat_completions_async(**kwargs):
        return next(responses)

    generator.run_chat_completions_async = _fake_run_chat_completions_async
    runner = runner_module.ToolAgentRunner(
        generator=generator,
        max_iterations=5,
        max_tokens=200,
        final_structured_retries=2,
    )

    class _FakeToolInvoker:
        def __init__(self, **kwargs):
            self.kwargs = kwargs

        async def run_async(self, messages):
            raise AssertionError("ToolInvoker should not be called for no-tool turns")

    monkeypatch.setattr(runner_module, "ToolInvoker", _FakeToolInvoker)

    result = await runner.run(
        context_label="test",
        system_prompt="system",
        user_prompt="user",
        tools=[SimpleNamespace(tool_spec={"name": "unused", "parameters": {}})],
        output_model=_OutputModel,
        temperature=0.0,
    )

    assert result.final_model.answer == "recovered"


@pytest.mark.asyncio
async def test_runner_raises_after_exhausting_final_structured_retries(monkeypatch):
    """Malformed final JSON should fail after normal retries, without extra repair."""
    generator = SimpleNamespace()
    calls = []
    responses = iter(
        [
            _FakeResponse(
                tool_calls=[], content="done gathering", finish_reason="stop"
            ),
            _FakeResponse(
                tool_calls=[],
                content='{"answer": }',
                finish_reason="stop",
            ),
        ]
    )

    async def _fake_run_chat_completions_async(**kwargs):
        calls.append(kwargs)
        return next(responses)

    generator.run_chat_completions_async = _fake_run_chat_completions_async
    runner = runner_module.ToolAgentRunner(
        generator=generator,
        max_iterations=5,
        max_tokens=200,
        final_structured_retries=0,
    )

    class _FakeToolInvoker:
        def __init__(self, **kwargs):
            self.kwargs = kwargs

        async def run_async(self, messages):
            raise AssertionError("ToolInvoker should not be called for no-tool turns")

    monkeypatch.setattr(runner_module, "ToolInvoker", _FakeToolInvoker)

    with pytest.raises(
        RuntimeError,
        match="Final structured output did not match the required JSON schema",
    ):
        await runner.run(
            context_label="test",
            system_prompt="system",
            user_prompt="user",
            tools=[SimpleNamespace(tool_spec={"name": "unused", "parameters": {}})],
            output_model=_OutputModel,
            temperature=0.0,
        )

    assert len(calls) == 2
    assert calls[1]["extra_body"] == {
        "chat_template_kwargs": {"enable_thinking": False}
    }


def test_parse_model_json_raises_clear_error_for_empty_response():
    """Empty structured output should raise a clear validation error."""
    with pytest.raises(ValueError, match="response was empty"):
        parse_model_json("", None)


def test_tool_call_payload_helpers():
    """Tool-call payloads should be detected and reported clearly."""
    payload = {"name": "check_code_coverage", "arguments": {"procedure_code": "99213"}}
    assert is_tool_call_payload(payload) is True
    with pytest.raises(ValueError, match="tool-call payload"):
        raise build_tool_call_payload_error(payload)


def test_build_finalization_system_prompt_mentions_disabled_tools():
    """Finalization system prompt should clearly separate from tool mode."""
    prompt = build_finalization_system_prompt(_OutputModel)
    assert "structured-output specialist" in prompt
    assert "Tool use is disabled" in prompt
    assert "`name`, `arguments`, `tool_calls`" in prompt

"""Tests for Thinking Budget Generators."""

import json
from typing import Any

import pytest
from haystack.dataclasses import ChatMessage

from app.components.llm.thinking_budget_generator import (
    SingleStepResponseFormatThinkGenerator,
    TwoStepResponseFormatThinkGenerator,
    TwoStepToolThinkGenerator,
)

# ---------- Fake OpenAI-like structures for testing ----------


class FakeFunction:
    """Fake function object for testing."""

    def __init__(self, arguments: str) -> None:
        """Initialize the fake function."""
        self.arguments = arguments


class FakeToolCall:
    """Fake tool call object for testing."""

    def __init__(self, arguments: str) -> None:
        """Initialize the fake tool call."""
        self.function = FakeFunction(arguments=arguments)


class FakeMessage:
    """Minimal stand-in for openai.types.chat.ChatCompletionMessage."""

    def __init__(
        self,
        content: str = "",
        tool_calls: list[FakeToolCall] | None = None,
        parsed: Any = None,
    ) -> None:
        """Initialize the fake message."""
        self.content = content
        self.tool_calls = tool_calls
        # Only set .parsed if explicitly provided
        if parsed is not None:
            self.parsed = parsed


class FakeChoice:
    """Fake choice object containing a message."""

    def __init__(self, message: FakeMessage) -> None:
        """Initialize the fake choice."""
        self.message = message


class FakeChatCompletionResponse:
    """Fake chat completion response containing choices."""

    def __init__(self, choices: list[FakeChoice]) -> None:
        """Initialize the fake response."""
        self.choices = choices


class FakeChatCompletions:
    """Fake chat completions manager for testing."""

    def __init__(
        self, responses: list[FakeChatCompletionResponse], raise_on_call: bool = False
    ) -> None:
        """Initialize the fake chat completions manager."""
        self._responses = responses
        self._raise_on_call = raise_on_call
        self.calls: list[dict[str, Any]] = []

    async def create(self, **kwargs) -> FakeChatCompletionResponse:
        """Return next response or raise if configured."""
        call_index = len(self.calls)

        # Record every call (even the one that raises) for observability
        self.calls.append(kwargs)

        if self._raise_on_call:
            # Simulate client failure regardless of call index
            raise RuntimeError("Simulated OpenAI client failure")

        if call_index >= len(self._responses):
            raise IndexError("Not enough fake responses configured for calls")

        return self._responses[call_index]


class FakeChat:
    """Fake chat client for testing."""

    def __init__(
        self, responses: list[FakeChatCompletionResponse], raise_on_call: bool = False
    ) -> None:
        """Initialize the fake chat client."""
        self.completions = FakeChatCompletions(responses, raise_on_call=raise_on_call)


class FakeOpenAIClient:
    """Fake AsyncOpenAI client for testing."""

    def __init__(
        self, responses: list[FakeChatCompletionResponse], raise_on_call: bool = False
    ) -> None:
        """Initialize the fake OpenAI client."""
        self.chat = FakeChat(responses, raise_on_call=raise_on_call)


# ---------- Test data helpers ----------


def make_basic_messages() -> list[ChatMessage]:
    """Create a basic list of ChatMessages for testing."""
    return [ChatMessage.from_user("What is 2 + 2?")]


def assert_think_wrapped(think_text: str) -> None:
    """Assert that think_text is wrapped in <think>...</think> tags."""
    assert think_text.startswith("<think>")
    assert think_text.endswith("</think>")


# ---------- Pytest Fixtures ----------


@pytest.fixture
def mock_openai_client(mocker):
    """Fixture to mock AsyncOpenAI client creation inside the generators."""
    return mocker.patch("app.components.llm.thinking_budget_generator.AsyncOpenAI")


# ---------- Tests for TwoStepToolThinkGenerator ----------


def test_two_step_tool_generator_run_raises_to_enforce_async_usage(
    mock_openai_client,
) -> None:
    """Test that run() raises NotImplementedError to enforce async usage."""
    gen = TwoStepToolThinkGenerator(model="test-model")
    with pytest.raises(NotImplementedError):
        gen.run(messages=[], schema={})  # type: ignore[arg-type]


@pytest.mark.asyncio
async def test_two_step_tool_generator_happy_path(mock_openai_client) -> None:
    """Test TwoStepToolThinkGenerator with a successful response."""
    messages = make_basic_messages()
    schema = {
        "type": "object",
        "properties": {"answer": {"type": "string"}},
        "required": ["answer"],
    }

    # Phase 1: think-only response
    think_msg = FakeMessage("<think>Perform reasoning here</think>")
    think_response = FakeChatCompletionResponse([FakeChoice(think_msg)])

    # Phase 2: tool call response with JSON arguments
    tool_args = json.dumps({"answer": "4"})
    tool_call = FakeToolCall(arguments=tool_args)
    final_msg = FakeMessage(content="", tool_calls=[tool_call])
    final_response = FakeChatCompletionResponse([FakeChoice(final_msg)])

    fake_client = FakeOpenAIClient([think_response, final_response])
    mock_openai_client.return_value = fake_client

    gen = TwoStepToolThinkGenerator(model="test-model")
    # Ensure the generator uses our fake client (constructor is already patched)
    gen.client = fake_client

    result = await gen.run_async(messages=messages, schema=schema, think_budget=64)

    assert result["parsed_result"] == {"answer": "4"}
    assert_think_wrapped(result["think_text"])

    work_messages = result["work_messages"]
    assert len(work_messages) == 3
    assert work_messages[0].text == "What is 2 + 2?"
    assert (
        "Provide the final answer based on the thinking above."
        in work_messages[-1].text
    )

    calls = fake_client.chat.completions.calls
    assert len(calls) == 2

    # First call: thinking enabled, budget respected
    first_call = calls[0]
    assert first_call["model"] == "test-model"
    assert first_call["extra_body"]["chat_template_kwargs"]["enable_thinking"] is True
    assert first_call["max_tokens"] == 64 + 8
    assert "stop" in first_call and "</think>" in first_call["stop"]

    # Second call: tools + forced tool_choice, thinking disabled
    second_call = calls[1]
    assert second_call["extra_body"]["chat_template_kwargs"]["enable_thinking"] is False
    assert "tools" in second_call
    assert "tool_choice" in second_call
    assert second_call["tool_choice"]["function"]["name"] == "structured_answer"


@pytest.mark.asyncio
async def test_two_step_tool_generator_fallback_on_toolless_response(
    mock_openai_client,
) -> None:
    """If phase-2 has no tool_calls, parse JSON from content; else return raw."""
    messages = make_basic_messages()
    schema = {
        "type": "object",
        "properties": {"answer": {"type": "string"}},
        "required": ["answer"],
    }

    think_msg = FakeMessage("Internal reasoning")
    think_response = FakeChatCompletionResponse([FakeChoice(think_msg)])

    final_msg = FakeMessage(content='{"answer": "four"}', tool_calls=None)
    final_response = FakeChatCompletionResponse([FakeChoice(final_msg)])

    fake_client = FakeOpenAIClient([think_response, final_response])
    mock_openai_client.return_value = fake_client

    gen = TwoStepToolThinkGenerator(model="test-model")
    gen.client = fake_client

    result = await gen.run_async(messages=messages, schema=schema, think_budget=32)

    assert result["parsed_result"] == {"answer": "four"}
    assert_think_wrapped(result["think_text"])


@pytest.mark.asyncio
async def test_two_step_tool_generator_think_phase_failure_returns_empty_think(
    mock_openai_client,
) -> None:
    """Think phase failure returns empty think tags and original work_messages."""
    messages = make_basic_messages()
    schema = {
        "type": "object",
        "properties": {"answer": {"type": "string"}},
        "required": ["answer"],
    }

    fake_client = FakeOpenAIClient([], raise_on_call=True)
    mock_openai_client.return_value = fake_client

    gen = TwoStepToolThinkGenerator(model="test-model")
    gen.client = fake_client

    result = await gen.run_async(messages=messages, schema=schema, think_budget=16)

    assert result["parsed_result"] is None
    assert result["think_text"] == "<think></think>"
    assert result["work_messages"] == messages


@pytest.mark.asyncio
async def test_two_step_tool_generator_second_phase_failure_returns_think_only(
    mock_openai_client,
) -> None:
    """Second phase failure returns think_text + work_messages, parsed_result None."""
    messages = make_basic_messages()
    schema = {
        "type": "object",
        "properties": {"answer": {"type": "string"}},
        "required": ["answer"],
    }

    think_msg = FakeMessage("Some reasoning")
    think_response = FakeChatCompletionResponse([FakeChoice(think_msg)])

    # Raise on second call: easiest is to use a client that raises on any call,
    # but we need phase 1 to succeed. So: provide phase 1 response, then set
    # raise_on_call=True and directly swap the completions object after phase 1
    # would be over is overkill; instead, use two clients: not possible.
    #
    # Simple approach: configure fake_client to raise on any call, and then
    # override its completions after first call isn't feasible inside component.
    #
    # So: implement by returning a valid phase-1 response and then raising
    # via insufficient responses on phase 2 (IndexError), which is caught.
    fake_client = FakeOpenAIClient([think_response])
    mock_openai_client.return_value = fake_client

    gen = TwoStepToolThinkGenerator(model="test-model")
    gen.client = fake_client

    result = await gen.run_async(messages=messages, schema=schema, think_budget=16)

    assert result["parsed_result"] is None
    assert_think_wrapped(result["think_text"])
    assert len(result["work_messages"]) == 3


# ---------- Tests for TwoStepResponseFormatThinkGenerator ----------


def test_two_step_response_format_generator_run_raises_to_enforce_async_usage(
    mock_openai_client,
) -> None:
    """Test that run() raises NotImplementedError to enforce async usage."""
    gen = TwoStepResponseFormatThinkGenerator(model="test-model")
    with pytest.raises(NotImplementedError):
        gen.run(messages=[], response_format={})  # type: ignore[arg-type]


@pytest.mark.asyncio
async def test_two_step_response_format_generator_uses_parsed_attribute_if_present(
    mock_openai_client,
) -> None:
    """Test TwoStepResponseFormatThinkGenerator with parsed attribute present."""
    messages = make_basic_messages()
    response_format = {"type": "json_object"}

    think_msg = FakeMessage("Reasoning content")
    think_response = FakeChatCompletionResponse([FakeChoice(think_msg)])

    parsed_payload = {"value": 123}
    final_msg = FakeMessage(content="ignored text", parsed=parsed_payload)
    final_response = FakeChatCompletionResponse([FakeChoice(final_msg)])

    fake_client = FakeOpenAIClient([think_response, final_response])
    mock_openai_client.return_value = fake_client

    gen = TwoStepResponseFormatThinkGenerator(model="test-model")
    gen.client = fake_client

    result = await gen.run_async(
        messages=messages,
        response_format=response_format,
        think_budget=48,
        temperature=0.1,
        final_max_tokens=42,
    )

    assert result["parsed_result"] == {"value": 123}
    assert_think_wrapped(result["think_text"])

    calls = fake_client.chat.completions.calls
    assert len(calls) == 2

    # Phase 1 call: thinking enabled
    assert calls[0]["extra_body"]["chat_template_kwargs"]["enable_thinking"] is True
    assert calls[0]["max_tokens"] == 48 + 8

    # Phase 2 call: thinking disabled, response_format passed through
    assert calls[1]["extra_body"]["chat_template_kwargs"]["enable_thinking"] is False
    assert calls[1]["response_format"] == response_format
    assert calls[1]["max_tokens"] == 42


@pytest.mark.asyncio
async def test_two_step_response_format_generator_falls_back_to_json_content(
    mock_openai_client,
) -> None:
    """Test that if .parsed is not present, content is parsed as JSON."""
    messages = make_basic_messages()
    response_format = {"type": "json_object"}

    think_msg = FakeMessage("Some think text")
    think_response = FakeChatCompletionResponse([FakeChoice(think_msg)])

    final_msg = FakeMessage(content='{"ok": true}')
    final_response = FakeChatCompletionResponse([FakeChoice(final_msg)])

    fake_client = FakeOpenAIClient([think_response, final_response])
    mock_openai_client.return_value = fake_client

    gen = TwoStepResponseFormatThinkGenerator(model="test-model")
    gen.client = fake_client

    result = await gen.run_async(messages=messages, response_format=response_format)

    assert result["parsed_result"] == {"ok": True}
    assert_think_wrapped(result["think_text"])


@pytest.mark.asyncio
async def test_two_step_response_format_generator_think_phase_failure(
    mock_openai_client,
) -> None:
    """Test that think phase failure returns empty think tags and original work_messages."""  # noqa
    messages = make_basic_messages()
    response_format = {"type": "json_object"}

    fake_client = FakeOpenAIClient([], raise_on_call=True)
    mock_openai_client.return_value = fake_client

    gen = TwoStepResponseFormatThinkGenerator(model="test-model")
    gen.client = fake_client

    result = await gen.run_async(messages=messages, response_format=response_format)

    assert result["parsed_result"] is None
    assert result["think_text"] == "<think></think>"
    assert result["work_messages"] == messages


@pytest.mark.asyncio
async def test_two_step_response_format_generator_second_phase_failure(
    mock_openai_client,
) -> None:
    """Test that second phase failure returns think_text + work_messages, parsed_result None."""  # noqa
    messages = make_basic_messages()
    response_format = {"type": "json_object"}

    think_msg = FakeMessage("Think text")
    think_response = FakeChatCompletionResponse([FakeChoice(think_msg)])

    # Cause phase 2 to error by not providing a second response (IndexError caught)
    fake_client = FakeOpenAIClient([think_response])
    mock_openai_client.return_value = fake_client

    gen = TwoStepResponseFormatThinkGenerator(model="test-model")
    gen.client = fake_client

    result = await gen.run_async(messages=messages, response_format=response_format)

    assert result["parsed_result"] is None
    assert_think_wrapped(result["think_text"])
    assert len(result["work_messages"]) == 3


# ---------- Tests for SingleStepResponseFormatThinkGenerator ----------


def test_single_step_response_format_generator_run_raises_to_enforce_async_usage(
    mock_openai_client,
) -> None:
    """Test that run() raises NotImplementedError to enforce async usage."""
    gen = SingleStepResponseFormatThinkGenerator(model="test-model")
    with pytest.raises(NotImplementedError):
        gen.run(messages=[], response_format={})  # type: ignore[arg-type]


@pytest.mark.asyncio
async def test_single_step_response_format_generator_uses_parsed_and_think_budget_as_max_tokens(  # noqa
    mock_openai_client,
) -> None:
    """Test SingleStepResponseFormatThinkGenerator with parsed attribute and think_budget."""  # noqa
    messages = make_basic_messages()
    response_format = {"type": "json_object"}

    parsed_payload = {"result": "done"}
    final_msg = FakeMessage(
        content='<think>hidden</think>\n{"result": "done"}', parsed=parsed_payload
    )
    final_response = FakeChatCompletionResponse([FakeChoice(final_msg)])

    fake_client = FakeOpenAIClient([final_response])
    mock_openai_client.return_value = fake_client

    gen = SingleStepResponseFormatThinkGenerator(model="test-model")
    gen.client = fake_client

    result = await gen.run_async(
        messages=messages,
        response_format=response_format,
        think_budget=77,
        temperature=0.2,
    )

    assert result["parsed_result"] == {"result": "done"}
    assert "<think>" in result["raw_message"]

    calls = fake_client.chat.completions.calls
    assert len(calls) == 1
    call = calls[0]
    assert call["max_tokens"] == 77
    assert call["extra_body"]["chat_template_kwargs"]["enable_thinking"] is True
    assert call["response_format"] == response_format


@pytest.mark.asyncio
async def test_single_step_response_format_generator_falls_back_to_json_parse_if_no_parsed(  # noqa
    mock_openai_client,
) -> None:
    """Test that if .parsed is not present, content is parsed as JSON."""
    messages = make_basic_messages()
    response_format = {"type": "json_object"}

    content = '{"foo": "bar"}'
    final_msg = FakeMessage(content=content)
    final_response = FakeChatCompletionResponse([FakeChoice(final_msg)])

    fake_client = FakeOpenAIClient([final_response])
    mock_openai_client.return_value = fake_client

    gen = SingleStepResponseFormatThinkGenerator(model="test-model")
    gen.client = fake_client

    result = await gen.run_async(messages=messages, response_format=response_format)

    assert result["parsed_result"] == {"foo": "bar"}
    assert result["raw_message"] == content


@pytest.mark.asyncio
async def test_single_step_response_format_generator_failure_returns_empty_result(
    mock_openai_client,
) -> None:
    """Test that failures return None parsed_result and empty raw_message."""
    messages = make_basic_messages()
    response_format = {"type": "json_object"}

    fake_client = FakeOpenAIClient([], raise_on_call=True)
    mock_openai_client.return_value = fake_client

    gen = SingleStepResponseFormatThinkGenerator(model="test-model")
    gen.client = fake_client

    result = await gen.run_async(
        messages=messages, response_format=response_format, think_budget=10
    )

    assert result["parsed_result"] is None
    assert result["raw_message"] == ""

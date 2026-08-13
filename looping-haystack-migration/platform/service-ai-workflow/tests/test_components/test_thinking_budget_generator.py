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
        """Initialize with JSON arguments string."""
        self.arguments = arguments


class FakeToolCall:
    """Fake tool call object for testing."""

    def __init__(self, arguments: str) -> None:
        """Initialize with function arguments."""
        self.function = FakeFunction(arguments=arguments)


class FakeMessage:
    """Minimal stand-in for openai.types.chat.ChatCompletionMessage."""

    def __init__(
        self,
        content: str = "",
        tool_calls: list[FakeToolCall] | None = None,
        parsed: Any = None,
    ) -> None:
        """Initialize message with content, optional tool calls, and parsed data."""
        self.content = content
        self.tool_calls = tool_calls
        # Simulate optional `.parsed` attribute that some response_format
        # implementations expose
        if parsed is not None:
            # only set the attribute if explicitly passed to avoid
            # getattr(msg, "parsed", None) always returning something
            self.parsed = parsed


class FakeChoice:
    """Fake choice object containing a message."""

    def __init__(self, message: FakeMessage) -> None:
        """Initialize with a message."""
        self.message = message


class FakeChatCompletionResponse:
    """Fake chat completion response containing choices."""

    def __init__(self, choices: list[FakeChoice]) -> None:
        """Initialize with a list of choices."""
        self.choices = choices


class FakeChatCompletions:
    """Fake chat completions manager for testing."""

    def __init__(
        self, responses: list[FakeChatCompletionResponse], raise_on_call: bool = False
    ) -> None:
        """Initialize with responses list.

        Args:
            responses: One response per call, in order.
            raise_on_call: If True, raise an Exception instead of returning response.

        """
        self._responses = responses
        self._raise_on_call = raise_on_call
        self.calls: list[dict[str, Any]] = []

    def create(self, **kwargs) -> FakeChatCompletionResponse:
        """Return next response or raise if configured."""
        call_index = len(self.calls)

        # Consume all responses first if not raising
        if not self._raise_on_call or call_index < len(self._responses):
            if call_index >= len(self._responses):
                raise IndexError("Not enough fake responses configured for calls")
            self.calls.append(kwargs)
            return self._responses[call_index]

        # If raise_on_call is True and we've exhausted responses, raise
        if self._raise_on_call:
            raise RuntimeError("Simulated OpenAI client failure")

        # Fallback (shouldn't reach here)
        raise IndexError("Not enough fake responses configured for calls")


class FakeChat:
    """Fake chat client for testing."""

    def __init__(
        self, responses: list[FakeChatCompletionResponse], raise_on_call: bool = False
    ) -> None:
        """Initialize with responses."""
        self.completions = FakeChatCompletions(responses, raise_on_call=raise_on_call)


class FakeOpenAIClient:
    """Fake OpenAI client for testing."""

    def __init__(
        self, responses: list[FakeChatCompletionResponse], raise_on_call: bool = False
    ) -> None:
        """Initialize with responses."""
        self.chat = FakeChat(responses, raise_on_call=raise_on_call)


# ---------- Test data helpers ----------


def make_basic_messages() -> list[ChatMessage]:
    """Create basic test messages."""
    return [ChatMessage.from_user("What is 2 + 2?")]


def assert_think_wrapped(think_text: str) -> None:
    """Assert that think text is wrapped in <think> tags."""
    assert think_text.startswith("<think>")
    assert think_text.endswith("</think>")


# ---------- Pytest Fixtures ----------


@pytest.fixture
def mock_openai_client(mocker):
    """Fixture to mock OpenAI client creation."""
    return mocker.patch("app.components.llm.thinking_budget_generator.OpenAI")


# ---------- Tests for TwoStepToolThinkGenerator ----------


def test_two_step_tool_generator_happy_path(mock_openai_client) -> None:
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
    # Client is now the mocked fake client
    gen.client = fake_client

    result = gen.run(messages=messages, schema=schema, think_budget=64, temperature=0.0)

    # Basic result checks
    assert result["parsed_result"] == {"answer": "4"}
    think_text = result["think_text"]
    assert_think_wrapped(think_text)

    work_messages = result["work_messages"]
    # Original + think + final user instruction
    assert len(work_messages) == 3
    assert work_messages[0].text == "What is 2 + 2?"
    assert (
        "Provide the final answer based on the thinking above."
        in work_messages[-1].text
    )

    # Check underlying client calls
    calls = fake_client.chat.completions.calls
    assert len(calls) == 2

    # First call: thinking enabled, budget respected
    first_call = calls[0]
    assert first_call["model"] == "test-model"
    assert first_call["extra_body"]["chat_template_kwargs"]["enable_thinking"] is True
    assert first_call["max_tokens"] == 64 + 8
    assert "stop" in first_call and "</think>" in first_call["stop"]

    # Second call: tools, forced tool_choice, thinking disabled
    second_call = calls[1]
    assert second_call["extra_body"]["chat_template_kwargs"]["enable_thinking"] is False
    assert "tools" in second_call
    assert "tool_choice" in second_call
    assert second_call["tool_choice"]["function"]["name"] == "structured_answer"


def test_two_step_tool_generator_fallback_on_toolless_response(
    mock_openai_client,
) -> None:
    """Test fallback when second response has no tool calls.

    Generator should try to parse content as JSON and fall back to raw string
    if parsing fails.
    """
    messages = make_basic_messages()
    schema = {
        "type": "object",
        "properties": {"answer": {"type": "string"}},
        "required": ["answer"],
    }

    # Phase 1: think
    think_msg = FakeMessage("Internal reasoning")
    think_response = FakeChatCompletionResponse([FakeChoice(think_msg)])

    # Phase 2: content as JSON, no tool_calls
    final_msg = FakeMessage(content='{"answer": "four"}', tool_calls=None)
    final_response = FakeChatCompletionResponse([FakeChoice(final_msg)])

    fake_client = FakeOpenAIClient([think_response, final_response])
    mock_openai_client.return_value = fake_client

    gen = TwoStepToolThinkGenerator(model="test-model")
    gen.client = fake_client

    result = gen.run(messages=messages, schema=schema, think_budget=32)

    assert result["parsed_result"] == {"answer": "four"}
    assert_think_wrapped(result["think_text"])


def test_two_step_tool_generator_think_phase_failure_returns_empty_think(
    mock_openai_client,
) -> None:
    """Test that think phase failure returns empty think tags."""
    messages = make_basic_messages()
    schema = {
        "type": "object",
        "properties": {"answer": {"type": "string"}},
        "required": ["answer"],
    }

    # Client that always raises on create()
    fake_client = FakeOpenAIClient([], raise_on_call=True)
    mock_openai_client.return_value = fake_client

    gen = TwoStepToolThinkGenerator(model="test-model")
    gen.client = fake_client

    result = gen.run(messages=messages, schema=schema, think_budget=16)

    assert result["parsed_result"] is None
    assert result["think_text"] == "<think></think>"
    # work_messages should just be original messages in this error path
    assert result["work_messages"] == messages


def test_two_step_tool_generator_second_phase_failure_returns_think_only(
    mock_openai_client,
) -> None:
    """Test that second phase failure returns think result only."""
    messages = make_basic_messages()
    schema = {
        "type": "object",
        "properties": {"answer": {"type": "string"}},
        "required": ["answer"],
    }

    # Phase 1: ok
    think_msg = FakeMessage("Some reasoning")
    think_response = FakeChatCompletionResponse([FakeChoice(think_msg)])

    # Phase 2: will fail via raise_on_call=True
    fake_client = FakeOpenAIClient([think_response], raise_on_call=True)
    mock_openai_client.return_value = fake_client

    gen = TwoStepToolThinkGenerator(model="test-model")
    gen.client = fake_client

    result = gen.run(messages=messages, schema=schema, think_budget=16)

    assert result["parsed_result"] is None
    assert_think_wrapped(result["think_text"])
    # Work messages should include the think step + final user instruction
    assert len(result["work_messages"]) == 3


# ---------- Tests for TwoStepResponseFormatThinkGenerator ----------


def test_two_step_response_format_generator_uses_parsed_attribute_if_present(
    mock_openai_client,
) -> None:
    """Test that parsed attribute is used when present."""
    messages = make_basic_messages()
    response_format = {"type": "json_object"}  # opaque to the test

    # Phase 1: think
    think_msg = FakeMessage("Reasoning content")
    think_response = FakeChatCompletionResponse([FakeChoice(think_msg)])

    # Phase 2: structured response with `.parsed` attribute
    parsed_payload = {"value": 123}
    final_msg = FakeMessage(content="ignored text", parsed=parsed_payload)
    final_response = FakeChatCompletionResponse([FakeChoice(final_msg)])

    fake_client = FakeOpenAIClient([think_response, final_response])
    mock_openai_client.return_value = fake_client
    gen = TwoStepResponseFormatThinkGenerator(model="test-model")
    gen.client = fake_client

    result = gen.run(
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


def test_two_step_response_format_generator_falls_back_to_json_content(
    mock_openai_client,
) -> None:
    """Test fallback to JSON content parsing when parsed is unavailable."""
    messages = make_basic_messages()
    response_format = {"type": "json_object"}

    think_msg = FakeMessage("Some think text")
    think_response = FakeChatCompletionResponse([FakeChoice(think_msg)])

    # No `.parsed`, but JSON content
    final_msg = FakeMessage(content='{"ok": true}')
    final_response = FakeChatCompletionResponse([FakeChoice(final_msg)])

    fake_client = FakeOpenAIClient([think_response, final_response])
    mock_openai_client.return_value = fake_client
    gen = TwoStepResponseFormatThinkGenerator(model="test-model")
    gen.client = fake_client

    result = gen.run(
        messages=messages, response_format=response_format, think_budget=32
    )

    assert result["parsed_result"] == {"ok": True}
    assert_think_wrapped(result["think_text"])


def test_two_step_response_format_generator_think_phase_failure(
    mock_openai_client,
) -> None:
    """Test think phase failure behavior."""
    messages = make_basic_messages()
    response_format = {"type": "json_object"}

    fake_client = FakeOpenAIClient([], raise_on_call=True)
    mock_openai_client.return_value = fake_client
    gen = TwoStepResponseFormatThinkGenerator(model="test-model")
    gen.client = fake_client

    result = gen.run(
        messages=messages, response_format=response_format, think_budget=16
    )

    assert result["parsed_result"] is None
    assert result["think_text"] == "<think></think>"
    assert result["work_messages"] == messages


def test_two_step_response_format_generator_second_phase_failure(
    mock_openai_client,
) -> None:
    """Test second phase failure behavior."""
    messages = make_basic_messages()
    response_format = {"type": "json_object"}

    think_msg = FakeMessage("Think text")
    think_response = FakeChatCompletionResponse([FakeChoice(think_msg)])

    fake_client = FakeOpenAIClient([think_response], raise_on_call=True)
    mock_openai_client.return_value = fake_client
    gen = TwoStepResponseFormatThinkGenerator(model="test-model")
    gen.client = fake_client

    result = gen.run(
        messages=messages, response_format=response_format, think_budget=16
    )

    assert result["parsed_result"] is None
    assert_think_wrapped(result["think_text"])
    assert (
        len(result["work_messages"]) == 3
    )  # original + assistant think + final user prompt


# ---------- Tests for SingleStepResponseFormatThinkGenerator ----------


def test_single_step_response_format_generator_uses_parsed_and_think_budget_as_max_tokens(  # noqa: E501
    mock_openai_client,
) -> None:
    """Test that think_budget is used as max_tokens in single step."""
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

    result = gen.run(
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


def test_single_step_response_format_generator_falls_back_to_json_parse_if_no_parsed(  # noqa: E501
    mock_openai_client,
) -> None:
    """Test fallback to JSON parsing when parsed attribute is unavailable."""
    messages = make_basic_messages()
    response_format = {"type": "json_object"}

    content = '{"foo": "bar"}'
    final_msg = FakeMessage(content=content)
    final_response = FakeChatCompletionResponse([FakeChoice(final_msg)])

    fake_client = FakeOpenAIClient([final_response])
    mock_openai_client.return_value = fake_client
    gen = SingleStepResponseFormatThinkGenerator(model="test-model")
    gen.client = fake_client

    result = gen.run(
        messages=messages, response_format=response_format, think_budget=64
    )

    assert result["parsed_result"] == {"foo": "bar"}
    assert result["raw_message"] == content


def test_single_step_response_format_generator_failure_returns_empty_result(
    mock_openai_client,
) -> None:
    """Test that failures return empty results."""
    messages = make_basic_messages()
    response_format = {"type": "json_object"}

    fake_client = FakeOpenAIClient([], raise_on_call=True)
    mock_openai_client.return_value = fake_client
    gen = SingleStepResponseFormatThinkGenerator(model="test-model")
    gen.client = fake_client

    result = gen.run(
        messages=messages, response_format=response_format, think_budget=10
    )

    assert result["parsed_result"] is None
    assert result["raw_message"] == ""

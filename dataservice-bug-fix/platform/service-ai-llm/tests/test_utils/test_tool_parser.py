"""Test tool parsing utility functions."""

import json

from app.utils.tool_parser import extract_xml_tool_calls


def test_extract_valid_single_tool_call():
    """Test XML tool call extraction."""
    content = """
    <tool_call>
    {
        "name": "test_tool",
        "arguments": {"param": "value"}
    }
    </tool_call>
    """

    result = extract_xml_tool_calls(content)
    assert len(result) == 1
    assert result[0]["function"]["name"] == "test_tool"
    assert json.loads(result[0]["function"]["arguments"]) == {"param": "value"}
    assert result[0]["id"].startswith("call_test_tool_")


def test_extract_multiple_tool_calls():
    """Test XML tool call extraction."""
    content = """
    <tool_call>{"name": "first_tool", "arguments": {"a": 1}}</tool_call>
    <tool_call>{"name": "second_tool", "arguments": {"b": 2}}</tool_call>
    """

    result = extract_xml_tool_calls(content)
    assert len(result) == 2
    assert result[0]["function"]["name"] == "first_tool"
    assert result[1]["function"]["name"] == "second_tool"


def test_extract_with_invalid_json():
    """Test XML tool call extraction with invalid JSON."""
    content = """
    <tool_call>{"name": "broken_tool", "arguments": }</tool_call>
    <tool_call>{"name": "valid_tool", "arguments": {"x": true}}</tool_call>
    """

    result = extract_xml_tool_calls(content)
    assert len(result) == 1
    assert result[0]["function"]["name"] == "valid_tool"


def test_extract_with_missing_fields():
    """Test XML tool call extraction with missing fields."""
    content = """
    <tool_call>{"name": "incomplete_tool"}</tool_call>
    <tool_call>{"arguments": {"foo": "bar"}}</tool_call>
    """

    result = extract_xml_tool_calls(content)
    assert result == []


def test_extract_no_tool_tags():
    """Test XML tool call extraction with no tool tags."""
    content = "This message contains no tool call tags."

    result = extract_xml_tool_calls(content)
    assert result == []


def test_extract_partial_or_malformed_tags():
    """Test XML tool call extraction with partial or malformed tags."""
    content = """
    <tool_call>{"name": "ok_tool", "arguments": {"p": "v"}}</tool_call
    <tool_call>{"name": "another_tool", "arguments": {"x": 1}}</tool_call>
    """

    result = extract_xml_tool_calls(content)
    assert len(result) == 0

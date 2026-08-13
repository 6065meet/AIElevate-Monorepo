"""Shared tool-agent runtime helpers for enhanced single-claim processing."""

from .finalization import (
    build_tool_evidence_block,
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
from .runner import ToolAgentRunner, ToolAgentRunResult

__all__ = [
    "ToolAgentRunResult",
    "ToolAgentRunner",
    "assistant_message_to_openai_dict",
    "build_tool_evidence_block",
    "extract_tool_calls",
    "make_tool_cache_key",
    "parse_model_json",
    "summarize_chat_completion_response",
    "to_openai_tool",
    "tool_message_to_openai_dict",
    "tool_result_name",
    "tool_result_preview",
    "truncate_for_log",
    "try_validate_existing_json",
]

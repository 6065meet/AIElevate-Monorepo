"""Shared MCP (Model Context Protocol) utilities.

Provides helpers for parsing and normalizing structured MCP result payloads
returned by tool invocations across the codebase.
"""

import json
from typing import Any


def parse_mcp_result(raw_result: str | dict[str, Any]) -> dict[str, Any]:
    """Normalize a structured MCP result into a dictionary payload.

    MCP tools can return responses in several envelope shapes depending
    on the server implementation. This function handles:
    - Direct dict with ``result`` key
    - ``structuredContent.result`` envelope
    - ``content[0].text`` JSON-encoded list
    - ``content[0].text`` JSON-encoded dict containing a ``result`` list

    Args:
        raw_result: Raw return value from ``MCPTool.ainvoke()``.

    Returns:
        Normalized dict with a ``result`` list, or empty dict on failure.

    Notes:
        This helper is intentionally scoped to structured result-list payloads.
        Text-document responses such as ``query_policy_text`` may use different
        envelopes and should be handled by a text-specific extractor.

    """
    if isinstance(raw_result, dict):
        payload = raw_result
    elif not isinstance(raw_result, str):
        return {}
    else:
        try:
            parsed = json.loads(raw_result)
        except json.JSONDecodeError:
            return {}

        if isinstance(parsed, dict):
            payload = parsed
        else:
            return {}

    # Fast path: already in expected shape
    if isinstance(payload.get("result"), list):
        return payload

    # MCP envelope shape: structuredContent.result
    structured_content = payload.get("structuredContent")
    if isinstance(structured_content, dict) and isinstance(
        structured_content.get("result"), list
    ):
        return {"result": structured_content["result"]}

    # Fallback: parse content[0].text when server wraps output as text content
    content = payload.get("content")
    if isinstance(content, list):
        for block in content:
            if isinstance(block, dict) and block.get("type") == "text":
                text = block.get("text")
                if not isinstance(text, str):
                    continue
                try:
                    parsed_text = json.loads(text)
                except json.JSONDecodeError:
                    continue
                if isinstance(parsed_text, list):
                    return {"result": parsed_text}
                if isinstance(parsed_text, dict):
                    if isinstance(parsed_text.get("result"), list):
                        return {"result": parsed_text["result"]}
                    if isinstance(
                        parsed_text.get("structuredContent"), dict
                    ) and isinstance(
                        parsed_text["structuredContent"].get("result"), list
                    ):
                        return {"result": parsed_text["structuredContent"]["result"]}

    return {}

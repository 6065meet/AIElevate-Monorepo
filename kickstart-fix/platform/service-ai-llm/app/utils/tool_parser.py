"""Utility functions for parsing tool calls from LLM responses."""

import json
import logging
from typing import Any

logger = logging.getLogger("service-ai-llm")


def extract_xml_tool_calls(content: str) -> list[dict[str, Any]]:
    """Extract multiple XML-formatted tool calls from content."""
    tool_calls = []
    start_idx = 0

    while True:
        start_tag = content.find("<tool_call>", start_idx)
        if start_tag == -1:
            break

        end_tag = content.find("</tool_call>", start_tag)
        if end_tag == -1:
            break

        json_start = start_tag + len("<tool_call>")
        tool_json = content[json_start:end_tag].strip()

        try:
            tool_data = json.loads(tool_json)
            tool_calls.append(
                {
                    "id": f"call_{tool_data['name']}_{len(tool_calls)}",
                    "type": "function",
                    "function": {
                        "name": tool_data["name"],
                        "arguments": json.dumps(tool_data["arguments"]),
                    },
                }
            )
        except (json.JSONDecodeError, KeyError) as e:
            logger.error(f"Error parsing tool call: {str(e)}")

        start_idx = end_tag + len("</tool_call>")

    return tool_calls

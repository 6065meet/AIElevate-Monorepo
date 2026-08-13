"""Manual debug script for validating MCP policy-text parsing.

This is intentionally not a pytest test. Run it directly when you have local
or port-forwarded access to the MCP server.

Example:
    python tests/manual_test_mcp_parsing.py \
      --server-url http://127.0.0.1:8080/mcp \
      --policy-id 91bd37d6-a211-4b51-9842-57165c669a36

The script will:
1. Call the real ``query_policy_text`` MCP tool
2. Print the raw response type and payload
3. Run the shared structured-result parser
4. Run the internal MCP text extractor used by ``fetch_policy_text()``
5. Reproduce each branch inside ``fetch_policy_text()``
6. Print the final extracted text result

This is useful for validating whether the current parser is actually missing
real-world response shapes from your MCP deployment.

"""

from __future__ import annotations

import argparse
import asyncio
import json
import textwrap
from typing import Any

from haystack_integrations.tools.mcp import MCPTool, StreamableHttpServerInfo

from app.pipelines.process_single_claim_enhanced.coverage.policy_fetch import (
    _extract_policy_text_from_mcp_payload,
    fetch_policy_text,
)
from app.utils.mcp import parse_mcp_result


def _truncate(value: Any, limit: int = 1500) -> str:
    """Return a debug-friendly string with bounded length."""
    try:
        if isinstance(value, str):
            text = value
        else:
            text = json.dumps(value, indent=2, default=str)
    except Exception:
        text = repr(value)
    if len(text) <= limit:
        return text
    return f"{text[:limit]}\n... [truncated {len(text) - limit} chars]"


def _print_header(title: str) -> None:
    print()
    print("=" * 100)
    print(title)
    print("=" * 100)


def _print_branch_result(name: str, value: Any) -> None:
    print(f"[branch] {name}:")
    print(textwrap.indent(_truncate(value), prefix="    "))


async def _debug_fetch_policy_text(server_url: str, policy_id: str) -> None:
    _print_header("MCP Setup")
    print(f"Server URL: {server_url}")
    print(f"Policy ID : {policy_id}")

    server_info = StreamableHttpServerInfo(url=server_url)
    tool = MCPTool(
        name="query_policy_text",
        server_info=server_info,
        description="Manual debug tool for query_policy_text parsing.",
    )

    _print_header("Calling MCP Tool")
    raw = await tool.ainvoke(policy_id=policy_id)

    print(f"Raw Python type: {type(raw).__name__}")
    if isinstance(raw, dict):
        print(f"Raw dict keys: {sorted(raw.keys())}")
    elif isinstance(raw, str):
        print(f"Raw string length: {len(raw)}")
    else:
        print("Raw value is neither dict nor str.")

    print()
    print("Raw payload preview:")
    print(textwrap.indent(_truncate(raw, limit=4000), prefix="    "))

    _print_header("Shared parse_mcp_result() Output")
    parsed = parse_mcp_result(raw)
    print(f"Parsed type: {type(parsed).__name__}")
    print(
        f"Parsed keys: {sorted(parsed.keys()) if isinstance(parsed, dict) else 'n/a'}"
    )
    print("Parsed payload preview:")
    print(textwrap.indent(_truncate(parsed, limit=2500), prefix="    "))

    _print_header("Internal _extract_policy_text_from_mcp_payload() Output")
    extracted_from_raw_payload = None
    decoded_payload = None
    if isinstance(raw, dict):
        extracted_from_raw_payload = _extract_policy_text_from_mcp_payload(raw)
    elif isinstance(raw, str):
        try:
            decoded_payload = json.loads(raw)
        except Exception as exc:
            print(f"json.loads(raw) for helper extraction raised: {exc}")
        else:
            if isinstance(decoded_payload, dict):
                extracted_from_raw_payload = _extract_policy_text_from_mcp_payload(
                    decoded_payload
                )
    print(
        f"Helper-extracted text length: "
        f"{len(extracted_from_raw_payload) if isinstance(extracted_from_raw_payload, str) else 'n/a'}"  # noqa: E501
    )
    _print_branch_result(
        "_extract_policy_text_from_mcp_payload(raw-or-decoded-payload)",
        extracted_from_raw_payload,
    )

    _print_header("Current fetch_policy_text() Result")
    extracted = await fetch_policy_text(tool, policy_id)
    print(f"Extracted type: {type(extracted).__name__}")
    print(
        f"Extracted text length: {len(extracted) if isinstance(extracted, str) else 'n/a'}"  # noqa: E501
    )
    _print_branch_result("fetch_policy_text final result", extracted)

    _print_header("Branch-by-Branch Reproduction")

    # Reproduce the current fetch_policy_text logic explicitly so it is obvious
    # which branch is responsible for the final result.
    if isinstance(raw, dict):
        branch_value = raw.get("text")
        _print_branch_result("raw is dict -> raw.get('text')", branch_value)
    else:
        print("[branch] raw is not a dict, so the direct dict branch is skipped.")

    branch_from_parsed = None
    if isinstance(parsed.get("result"), list) and parsed["result"]:
        first = parsed["result"][0]
        print(f"[branch] parsed['result'][0] type: {type(first).__name__}")
        if isinstance(first, dict):
            branch_from_parsed = first.get("text")
    _print_branch_result("parsed result[0].text", branch_from_parsed)

    decoded_json_branch = None
    structured_branch = None
    content_text_branch = None
    if isinstance(raw, str):
        try:
            payload = json.loads(raw)
            print(f"[branch] json.loads(raw) type: {type(payload).__name__}")
            if isinstance(payload, dict):
                decoded_json_branch = payload.get("text")
                structured = payload.get("structuredContent")
                if isinstance(structured, dict):
                    structured_branch = structured.get("text")
                content = payload.get("content")
                if isinstance(content, list):
                    for block in content:
                        if not isinstance(block, dict) or block.get("type") != "text":
                            continue
                        text = block.get("text")
                        if not isinstance(text, str):
                            continue
                        try:
                            parsed_block_text = json.loads(text)
                        except Exception as exc:
                            print(f"[branch] json.loads(content[*].text) raised: {exc}")
                            continue
                        if isinstance(parsed_block_text, dict):
                            content_text_branch = parsed_block_text.get("text")
                            if content_text_branch:
                                break
        except Exception as exc:
            print(f"[branch] json.loads(raw) raised: {exc}")
    else:
        print("[branch] raw is not a string, so JSON string parsing branch is skipped.")
    _print_branch_result("json payload .get('text')", decoded_json_branch)
    _print_branch_result("json payload structuredContent.text", structured_branch)
    _print_branch_result(
        "json payload content[*].text -> parsed object .get('text')",
        content_text_branch,
    )


def _build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Manual MCP debug script for query_policy_text parsing."
    )
    parser.add_argument(
        "--server-url",
        required=True,
        help="Port-forwarded or direct MCP server URL.",
    )
    parser.add_argument(
        "--policy-id",
        required=True,
        help="Policy ID to pass to query_policy_text.",
    )
    return parser


def main() -> None:
    """Entry point for the manual MCP parsing test."""
    args = _build_parser().parse_args()
    asyncio.run(_debug_fetch_policy_text(args.server_url, args.policy_id))


if __name__ == "__main__":
    main()

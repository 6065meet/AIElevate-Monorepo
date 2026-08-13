"""Policy-fetch helpers for enhanced coverage analysis.

This module isolates the downstream PolicyBot calls used after upstream
master-schema enrichment has already shortlisted candidate policies. It
provides:

- stable policy ID extraction from mixed payloads
- shortlist detail resolution via ``query_policies``
- policy-text retrieval via ``query_policy_text``
"""

from __future__ import annotations

import json
from typing import Any

from haystack_integrations.tools.mcp import MCPTool

from app.pipelines.process_single_claim.processors.coverage_analysis import (
    _parse_mcp_result,
)


def extract_policy_id(policy: dict[str, Any]) -> str | None:
    """Extract stable policy identifier from policy payload."""
    if not policy:
        return None
    return policy.get("id") or policy.get("policy_id")


def _extract_policy_text_from_mcp_payload(payload: dict[str, Any]) -> str | None:
    """Extract policy text from a dict-shaped MCP payload or nested sub-payload."""
    if not isinstance(payload, dict):
        return None

    if isinstance(payload.get("text"), str):
        return payload["text"]

    structured = payload.get("structuredContent")
    if isinstance(structured, dict) and isinstance(structured.get("text"), str):
        return structured["text"]

    result = payload.get("result")
    if isinstance(result, list) and result:
        first = result[0]
        if isinstance(first, dict) and isinstance(first.get("text"), str):
            return first["text"]

    content = payload.get("content")
    if isinstance(content, list):
        for block in content:
            if not isinstance(block, dict) or block.get("type") != "text":
                continue
            text = block.get("text")
            if not isinstance(text, str):
                continue
            try:
                parsed_text = json.loads(text)
            except json.JSONDecodeError:
                continue
            extracted = _extract_policy_text_from_mcp_payload(parsed_text)
            if extracted:
                return extracted

    return None


async def fetch_policy_details(
    query_policies_tool: MCPTool,
    *,
    plan_id: str | None,
    cpt_code: str | None,
    policy_id: str | None,
) -> dict[str, Any]:
    """Fetch plan-scoped policy details and return the selected policy payload."""
    if not plan_id or not cpt_code or not policy_id:
        return {}
    try:
        raw = await query_policies_tool.ainvoke(
            plan_id=plan_id,
            cpt_code=cpt_code,
        )
    except Exception:
        return {}

    parsed = _parse_mcp_result(raw)
    policies = parsed.get("result", [])
    for policy in policies:
        if not isinstance(policy, dict):
            continue
        candidate_id = policy.get("id") or policy.get("policy_id")
        if candidate_id == policy_id:
            return policy
    return {}


async def fetch_shortlist_policy_details(
    query_policies_tool: MCPTool,
    *,
    plan_id: str | None,
    cpt_code: str | None,
    policy_ids: list[str],
) -> list[dict[str, Any]]:
    """Fetch plan-scoped policy details for an upstream shortlisted set.

    The upstream master-schema payload carries candidate policy IDs but not the
    full code lists needed for deterministic coverage screening. This helper
    resolves those shortlisted IDs back to full ``query_policies`` payloads
    without rediscovering a new candidate universe.
    """
    if not plan_id or not cpt_code or not policy_ids:
        return []
    try:
        raw = await query_policies_tool.ainvoke(
            plan_id=plan_id,
            cpt_code=cpt_code,
        )
    except Exception:
        return []

    parsed = _parse_mcp_result(raw)
    policies = parsed.get("result", [])
    wanted = set(policy_ids)
    detailed: list[dict[str, Any]] = []
    for policy in policies:
        if not isinstance(policy, dict):
            continue
        candidate_id = policy.get("id") or policy.get("policy_id")
        if candidate_id in wanted:
            detailed.append(policy)
    return detailed


async def fetch_policy_text(
    query_policy_text_tool: MCPTool,
    policy_id: str | None,
) -> str | None:
    """Fetch policy text using MCP query_policy_text tool when policy_id exists.

    Policy-text responses come back from MCP in multiple envelope shapes. This
    helper prefers direct dict extraction first, then shared MCP parsing, then a
    final JSON-decoding fallback for raw string payloads.
    """
    if not policy_id:
        return None
    try:
        raw = await query_policy_text_tool.ainvoke(policy_id=policy_id)
    except Exception:
        return None

    if isinstance(raw, dict):
        extracted = _extract_policy_text_from_mcp_payload(raw)
        if extracted:
            return extracted
    parsed = _parse_mcp_result(raw)
    if isinstance(parsed.get("result"), list) and parsed["result"]:
        first = parsed["result"][0]
        if isinstance(first, dict):
            extracted = _extract_policy_text_from_mcp_payload(first)
            if extracted:
                return extracted
    try:
        payload = json.loads(raw) if isinstance(raw, str) else {}
        extracted = _extract_policy_text_from_mcp_payload(payload)
        if extracted:
            return extracted
    except Exception:
        return None
    return None

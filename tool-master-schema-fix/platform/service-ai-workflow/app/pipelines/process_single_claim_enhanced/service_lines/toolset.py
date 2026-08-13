"""Tool definitions for enhanced service-line agent.

This module constructs the tool surface used by the enhanced service-line
agent, including policy selection, policy text search, and code-coverage
checks backed by the resolved coverage policy catalog, on-demand policy-text
lookups, and lightweight caching.
"""

import json
from collections.abc import Callable
from typing import Any

from haystack.tools import tool as tool_decorator
from haystack_integrations.tools.mcp import MCPTool, StreamableHttpServerInfo

from app.core.config import settings
from app.pipelines.process_single_claim_enhanced.bm25_retriever import (
    PolicyBM25Retriever,
)

_DUPLICATE_NOTE = (
    "NOTE: This tool was already called with the same arguments. "
    "Use the existing results above and proceed to check_code_coverage or finalize."
)


def build_service_line_toolset(
    policy_catalog: dict[str, Any],
    coverage_by_line: dict[str, Any],
) -> tuple[list[Any], Callable[[str, dict[str, Any]], Any]]:
    """Return Haystack-compatible tools and a fallback executor.

    The enhanced service-line agent should work from the resolved policy catalog
    produced by upstream-shortlist-driven coverage analysis. It should not
    rediscover a broader policy universe independently.
    """
    entries = (
        policy_catalog.get("entries", []) if isinstance(policy_catalog, dict) else []
    )
    catalog_by_id = {
        e.get("policy_id"): e
        for e in entries
        if isinstance(e, dict) and e.get("policy_id")
    }
    bm25_cache: dict[str, PolicyBM25Retriever] = {}
    cache: dict[Any, Any] = {}

    mcp_server_url = settings.MCP_SERVER_URL
    server_info = (
        StreamableHttpServerInfo(url=mcp_server_url, timeout=300)
        if mcp_server_url
        else None
    )

    query_policy_text_tool = (
        MCPTool(
            name="query_policy_text",
            server_info=server_info,
            description="Query PolicyBot for full policy text by policy_id.",
        )
        if server_info
        else None
    )

    def _select_policy_impl(args: dict[str, Any]) -> dict[str, Any]:
        procedure_code = (args.get("procedure_code") or "").strip().upper()
        plan_name = (args.get("plan_name") or "").strip()
        if not procedure_code:
            return {"error": "procedure_code is required."}

        cache_key = ("select_policy", procedure_code, plan_name)
        if cache_key in cache:
            return {**cache[cache_key], "_cache_note": _DUPLICATE_NOTE}

        candidates = []
        for entry in entries:
            hcpcs_codes = [c.upper() for c in (entry.get("hcpcs_codes") or [])]
            if procedure_code in hcpcs_codes:
                candidates.append(
                    {
                        "policy_id": entry.get("policy_id"),
                        "plan_policy_id": entry.get("plan_policy_id"),
                        "name": entry.get("name"),
                        "date_effective": entry.get("date_effective"),
                        "date_expiration": entry.get("date_expiration"),
                        "hcpcs_code_count": len(entry.get("hcpcs_codes") or []),
                        "icd10_code_count": len(entry.get("icd10_cm_codes") or []),
                        "icd10_sample": (entry.get("icd10_cm_codes") or [])[:10],
                    }
                )

        result = {
            "procedure_code": procedure_code,
            "candidates": candidates,
            "source": "catalog",
            "message": (
                "plan_name was ignored because enhanced service-line policy "
                "selection is restricted to the resolved policy catalog."
                if plan_name
                else None
            ),
            "instruction": (
                "Review the candidates and call check_code_coverage with the policy_id "
                "of the most appropriate policy."
            ),
        }
        cache[cache_key] = result
        return result

    def _search_policy_text_impl(args: dict[str, Any]) -> dict[str, Any]:
        query = (args.get("query") or "").strip()
        top_k = int(args.get("top_k", 5))
        policy_id = (args.get("policy_id") or "").strip()
        if not query:
            return {"error": "query is required."}

        cache_key = ("search_policy_text", query.lower(), top_k, policy_id)
        if cache_key in cache:
            return {**cache[cache_key], "_cache_note": _DUPLICATE_NOTE}

        text: str | None = None
        if policy_id and query_policy_text_tool:
            try:
                raw = query_policy_text_tool.invoke(policy_id=policy_id)
                text = _extract_policy_text(raw)
            except Exception as e:
                return {"error": f"MCP policy text search failed: {e}"}
        elif policy_id in catalog_by_id:
            text = catalog_by_id[policy_id].get("policy_text")

        if not text:
            result = {
                "query": query,
                "policy_id": policy_id or None,
                "results": [],
                "message": "No policy text available for this query/policy context.",
            }
            cache[cache_key] = result
            return result

        bm25_key = policy_id or f"__text__:{hash(text)}"
        if bm25_key not in bm25_cache:
            bm25_cache[bm25_key] = PolicyBM25Retriever(text)
        hits = bm25_cache[bm25_key].search(query, top_k=top_k)
        if not hits or max((h.score for h in hits), default=0.0) == 0.0:
            result = {
                "query": query,
                "policy_id": policy_id or None,
                "results": [],
                "message": (
                    "No policy passages matched this query (BM25 score = 0.0). "
                    "Stop searching and call check_code_coverage to verify codes."
                ),
            }
        else:
            result = {
                "query": query,
                "policy_id": policy_id or None,
                "results": [
                    {
                        "rank": h.rank,
                        "score": round(h.score, 3),
                        "section": h.section_path,
                        "text": h.content,
                    }
                    for h in hits
                ],
                "source": "policy_text",
            }
        cache[cache_key] = result
        return result

    def _check_code_coverage_impl(args: dict[str, Any]) -> dict[str, Any]:
        procedure_code = (args.get("procedure_code") or "").strip().upper()
        diagnosis_codes = [
            str(dx).strip().upper() for dx in (args.get("diagnosis_codes") or [])
        ]
        policy_id = (args.get("policy_id") or "").strip()
        if not procedure_code:
            return {"error": "procedure_code is required."}

        cache_key = (
            "check_code_coverage",
            procedure_code,
            tuple(sorted(diagnosis_codes)),
            policy_id,
        )
        if cache_key in cache:
            return {**cache[cache_key], "_cache_note": _DUPLICATE_NOTE}

        # Catalog path when policy_id is provided.
        if policy_id:
            entry = catalog_by_id.get(policy_id)
            if not entry:
                return {
                    "error": (
                        f"policy_id {policy_id!r} not found in catalog. "
                        "Call select_policy to get valid IDs."
                    )
                }

            hcpcs_codes = [c.upper() for c in (entry.get("hcpcs_codes") or [])]
            icd10_codes = [c.upper() for c in (entry.get("icd10_cm_codes") or [])]
            cpt_in_policy = procedure_code in hcpcs_codes
            matched_dx = [dx for dx in diagnosis_codes if dx in icd10_codes]
            unmatched_dx = [dx for dx in diagnosis_codes if dx not in icd10_codes]

            if cpt_in_policy and matched_dx:
                coverage_outcome = "meets_medical_policy"
                coverage_reason = (
                    f"CPT {procedure_code} found in policy "
                    f"{entry.get('name') or policy_id}; "
                    f"{len(matched_dx)} diagnosis code(s) matched"
                )
            elif cpt_in_policy:
                coverage_outcome = "dx_not_supported_by_policy"
                coverage_reason = (
                    f"CPT {procedure_code} found in policy but no diagnosis codes "
                    f"matched the {len(icd10_codes)} ICD-10 codes"
                )
            else:
                coverage_outcome = "not_covered_by_medical_policy"
                coverage_reason = (
                    f"CPT {procedure_code} not found in policy "
                    f"{entry.get('name') or policy_id} HCPCS list "
                    f"({len(hcpcs_codes)} codes)"
                )

            result = {
                "procedure_code": procedure_code,
                "policy_id": policy_id,
                "policy_name": entry.get("name"),
                "plan_policy_id": entry.get("plan_policy_id"),
                "cpt_in_policy": cpt_in_policy,
                "dx_in_policy": bool(matched_dx),
                "matched_dx": matched_dx,
                "unmatched_dx": unmatched_dx,
                "coverage_outcome": coverage_outcome,
                "coverage_reason": coverage_reason,
            }
            cache[cache_key] = result
            return result

        # Fallback path from line-level coverage analysis.
        for reference_id, coverage in coverage_by_line.items():
            coverage_dict = (
                coverage.model_dump() if hasattr(coverage, "model_dump") else coverage
            )
            if (coverage_dict.get("procedure_code") or "").upper() != procedure_code:
                continue
            matched = [
                dx
                for dx in diagnosis_codes
                if dx
                in [c.upper() for c in (coverage_dict.get("diagnosis_codes") or [])]
            ]
            result = {
                "reference_id": reference_id,
                "procedure_code": procedure_code,
                "policy_id": None,
                "cpt_in_policy": coverage_dict.get("coverage_outcome")
                != "not_covered_by_medical_policy",
                "dx_in_policy": bool(matched),
                "matched_dx": matched,
                "unmatched_dx": [dx for dx in diagnosis_codes if dx not in matched],
                "coverage_outcome": coverage_dict.get("coverage_outcome"),
                "coverage_reason": coverage_dict.get("coverage_reason"),
            }
            cache[cache_key] = result
            return result

        return {
            "error": (
                f"Procedure code {procedure_code!r} not found in coverage context "
                "and no policy_id was supplied. "
                "Call select_policy and retry with policy_id."
            )
        }

    def _execute(tool_name: str, args: dict[str, Any]) -> Any:
        if tool_name == "select_policy":
            return _select_policy_impl(args)
        if tool_name == "search_policy_text":
            return _search_policy_text_impl(args)
        if tool_name == "check_code_coverage":
            return _check_code_coverage_impl(args)
        return {"error": f"Unknown tool: {tool_name!r}"}

    @tool_decorator
    def select_policy(
        procedure_code: str,
        clinical_context: str = "",
        plan_name: str = "",
    ) -> str:
        """List policy candidates for a procedure code."""
        return json.dumps(
            _select_policy_impl(
                {
                    "procedure_code": procedure_code,
                    "clinical_context": clinical_context,
                    "plan_name": plan_name,
                }
            ),
            ensure_ascii=False,
        )

    @tool_decorator
    def search_policy_text(
        query: str,
        top_k: int = 5,
        policy_id: str = "",
    ) -> str:
        """Search policy text for relevant passages."""
        return json.dumps(
            _search_policy_text_impl(
                {"query": query, "top_k": top_k, "policy_id": policy_id}
            ),
            ensure_ascii=False,
        )

    @tool_decorator
    def check_code_coverage(
        procedure_code: str,
        diagnosis_codes: list[str],
        policy_id: str = "",
    ) -> str:
        """Check policy code support from available coverage context."""
        return json.dumps(
            _check_code_coverage_impl(
                {
                    "procedure_code": procedure_code,
                    "diagnosis_codes": diagnosis_codes,
                    "policy_id": policy_id,
                }
            ),
            ensure_ascii=False,
        )

    return [select_policy, search_policy_text, check_code_coverage], _execute


def _extract_policy_text(raw: str | dict[str, Any]) -> str | None:
    """Extract policy text from MCP payload or plain JSON response."""
    if isinstance(raw, dict):
        if isinstance(raw.get("text"), str):
            return raw.get("text")
        structured = raw.get("structuredContent")
        if isinstance(structured, dict) and isinstance(structured.get("text"), str):
            return structured.get("text")
        return None
    try:
        payload = json.loads(raw)
    except Exception:
        return None
    if isinstance(payload, dict):
        if isinstance(payload.get("text"), str):
            return payload.get("text")
        structured = payload.get("structuredContent")
        if isinstance(structured, dict) and isinstance(structured.get("text"), str):
            return structured.get("text")
    return None


def _naive_text_search(text: str, query: str, top_k: int = 3) -> list[dict[str, Any]]:
    """Compatibility wrapper that now returns BM25-ranked snippets."""
    hits = PolicyBM25Retriever(text).search(query, top_k=max(top_k, 1))
    return [
        {
            "rank": h.rank,
            "score": round(h.score, 3),
            "section": h.section_path,
            "text": h.content,
        }
        for h in hits
    ]

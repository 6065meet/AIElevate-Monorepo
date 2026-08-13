"""Tool definitions and executor for CoverageEvaluator policy text verification.

Two tools are available to the verification agent. Unlike ServiceLineRecommender,
there is no ``select_policy`` tool here — the policy is already fixed by
the time ``_verify_coverage_llm`` is called.

  - search_policy_text  : BM25 search over the *selected* policy's full text only
  - check_code_coverage : deterministic lookup against the selected policy's code lists
"""

import logging
from typing import Any, Callable, Dict, List, Optional

from utils.bm25 import PolicyBM25Retriever

logger = logging.getLogger(__name__)

_DUPLICATE_NOTE = (
    "NOTE: This tool was already called with the same arguments. "
    "Use the existing results above and proceed to finalise your verdict."
)


# ---------------------------------------------------------------------------
# OpenAI-format tool definitions
# ---------------------------------------------------------------------------

COVERAGE_VERIFIER_TOOLS: List[Dict[str, Any]] = [
    {
        "type": "function",
        "function": {
            "name": "search_policy_text",
            "description": (
                "Search the selected payer policy's full text for passages relevant "
                "to the submitted procedure code, diagnosis codes, or billing scenario. "
                "Call this to find coverage criteria, exclusions, frequency limits, "
                "and prior-authorisation requirements that the code lists alone cannot reveal."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {
                        "type": "string",
                        "description": "Clinical or billing query to search the policy for.",
                    },
                    "top_k": {
                        "type": "integer",
                        "description": "Number of policy chunks to return (default 5).",
                    },
                },
                "required": ["query"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "check_code_coverage",
            "description": (
                "Check whether a CPT/HCPCS procedure code and ICD-10 diagnosis codes "
                "appear in this policy's code lists. Returns matched/unmatched codes "
                "and a coverage outcome. Always call this on the submitted codes "
                "before finalising your verdict."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "procedure_code": {
                        "type": "string",
                        "description": "CPT or HCPCS code to check.",
                    },
                    "diagnosis_codes": {
                        "type": "array",
                        "items": {"type": "string"},
                        "description": "ICD-10-CM codes to check (uppercase, no dots).",
                    },
                },
                "required": ["procedure_code", "diagnosis_codes"],
            },
        },
    },
]


# ---------------------------------------------------------------------------
# Tool executor factory
# ---------------------------------------------------------------------------


def build_coverage_verifier_executor(
    policy_bm25: Optional[PolicyBM25Retriever],
    selected_policy_entry: Dict[str, Any],
) -> Callable[[str, Dict[str, Any]], Any]:
    """Return a 2-tool executor bound to a single selected policy."""
    _cache: Dict[Any, Any] = {}

    hcpcs_codes = [c.upper() for c in (selected_policy_entry.get("hcpcs_codes") or [])]
    icd10_codes = [
        c.upper() for c in (selected_policy_entry.get("icd10_cm_codes") or [])
    ]
    policy_name = selected_policy_entry.get("name") or selected_policy_entry.get(
        "plan_policy_id", "unknown"
    )

    def _search_policy_text(args: Dict[str, Any]) -> Any:
        if policy_bm25 is None:
            return {"error": "No policy text is available for BM25 search."}
        query = args.get("query", "")
        top_k = int(args.get("top_k", 5))
        if not query:
            return {"error": "query must be a non-empty string."}

        cache_key = ("search_policy_text", query.strip().lower(), top_k)
        if cache_key in _cache:
            logger.info(f"search_policy_text: cache hit for query={query!r}")
            return {**_cache[cache_key], "_cache_note": _DUPLICATE_NOTE}

        hits = policy_bm25.search(query, top_k=top_k)
        if not hits or max((h.score for h in hits), default=0.0) == 0.0:
            result: Dict[str, Any] = {
                "results": [],
                "message": (
                    "No policy passages matched this query (BM25 score = 0.0). "
                    "Try a different query or proceed to check_code_coverage."
                ),
            }
        else:
            result = {
                "results": [
                    {
                        "rank": h.rank,
                        "score": round(h.score, 3),
                        "section": h.section_path,
                        "text": h.content,
                    }
                    for h in hits
                ]
            }
        _cache[cache_key] = result
        return result

    def _check_code_coverage(args: Dict[str, Any]) -> Any:
        procedure_code = args.get("procedure_code", "").strip().upper()
        diagnosis_codes = [c.strip().upper() for c in args.get("diagnosis_codes", [])]

        cache_key = (
            "check_code_coverage",
            procedure_code,
            tuple(sorted(diagnosis_codes)),
        )
        if cache_key in _cache:
            logger.info(f"check_code_coverage: cache hit for {procedure_code}")
            return {**_cache[cache_key], "_cache_note": _DUPLICATE_NOTE}

        if not procedure_code:
            return {"error": "procedure_code is required."}

        cpt_in_policy = procedure_code in hcpcs_codes
        matched_dx = [dx for dx in diagnosis_codes if dx in icd10_codes]
        unmatched_dx = [dx for dx in diagnosis_codes if dx not in icd10_codes]

        if cpt_in_policy and matched_dx:
            coverage_outcome = "meets_medical_policy"
            coverage_reason = (
                f"CPT {procedure_code} found in policy '{policy_name}'; "
                f"{len(matched_dx)} diagnosis code(s) matched"
            )
        elif cpt_in_policy:
            coverage_outcome = "dx_not_supported_by_policy"
            coverage_reason = (
                f"CPT {procedure_code} found in policy '{policy_name}' "
                f"but no submitted DX codes matched the {len(icd10_codes)} ICD-10 codes"
            )
        else:
            coverage_outcome = "not_covered_by_medical_policy"
            coverage_reason = (
                f"CPT {procedure_code} not found in policy '{policy_name}' "
                f"HCPCS list ({len(hcpcs_codes)} codes)"
            )

        result = {
            "procedure_code": procedure_code,
            "policy_name": policy_name,
            "cpt_in_policy": cpt_in_policy,
            "dx_in_policy": bool(matched_dx),
            "matched_dx": matched_dx,
            "unmatched_dx": unmatched_dx,
            "coverage_outcome": coverage_outcome,
            "coverage_reason": coverage_reason,
        }
        _cache[cache_key] = result
        return result

    def executor(tool_name: str, args: Dict[str, Any]) -> Any:
        logger.debug(f"Coverage verifier tool call: {tool_name}({args})")
        if tool_name == "search_policy_text":
            return _search_policy_text(args)
        if tool_name == "check_code_coverage":
            return _check_code_coverage(args)
        return {"error": f"Unknown tool: {tool_name!r}"}

    return executor

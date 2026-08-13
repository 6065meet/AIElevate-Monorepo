"""Tool definitions and executor for tool-enabled ServiceLineRecommender.

Three tools available to the agent:
- select_policy        : list policies from the catalog matching a procedure code
                         (call this first when multiple policies may exist)
- search_policy_text   : BM25 search over full policy text
- check_code_coverage  : deterministic lookup — uses catalog when policy_id is
                         supplied, lineResults fallback when omitted
"""

import logging
from typing import Any, Callable, Dict, List, Optional

from utils.bm25 import PolicyBM25Retriever

logger = logging.getLogger(__name__)


# ---------------------------------------------------------------------------
# OpenAI-format tool definitions
# ---------------------------------------------------------------------------

TOOLS: List[Dict[str, Any]] = [
    {
        "type": "function",
        "function": {
            "name": "select_policy",
            "description": (
                "List available payer medical policies from the policy catalog that cover "
                "a given procedure code. Call this FIRST when you need to choose which policy "
                "to verify against — especially for new/alternative procedure codes not already "
                "in the denial record. Returns candidate policies with name, effective dates, "
                "and code-list counts so you can choose the most relevant one before calling "
                "check_code_coverage with that policy_id."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "procedure_code": {
                        "type": "string",
                        "description": "CPT or HCPCS code to find policies for.",
                    },
                    "clinical_context": {
                        "type": "string",
                        "description": (
                            "Optional brief description of the clinical scenario "
                            "(e.g. 'knee arthroscopy for meniscal tear'). "
                            "Helps you decide which returned policy is most relevant."
                        ),
                    },
                },
                "required": ["procedure_code"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "search_policy_text",
            "description": (
                "Search the payer medical policy text for passages relevant to a given query. "
                "Use this to verify whether a procedure, diagnosis, or coding scenario is covered, "
                "excluded, or requires prior authorization. Call this before deciding on action_path."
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
                "Check whether a CPT/HCPCS procedure code and ICD-10 diagnosis codes appear "
                "in the payer policy code lists. Returns coverage outcome, matched/unmatched codes, "
                "and any suggested alternative diagnosis codes. "
                "If you called select_policy first and identified the best policy, pass its "
                "policy_id here for a richer lookup against the full catalog. "
                "If policy_id is omitted, falls back to the pre-evaluated denial record."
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
                    "policy_id": {
                        "type": "string",
                        "description": (
                            "Optional UUID of the specific policy to check against "
                            "(from select_policy results). When provided, the full "
                            "catalog HCPCS/ICD-10 code lists are used instead of only "
                            "the pre-evaluated denial record."
                        ),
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


def build_tool_executor(
    policy_bm25: Optional[PolicyBM25Retriever],
    coverage_analysis: Dict[str, Any],
    policy_catalog: Optional[Dict[str, Any]] = None,
) -> Callable[[str, Dict[str, Any]], Any]:
    """Return a tool executor bound to BM25 index, coverage data, and policy catalog.

    Args:
        policy_bm25:       Initialised BM25 retriever (or None when no policy text).
        coverage_analysis: Output from CoverageEvaluator (contains lineResults).
        policy_catalog:    Serialised PolicyCatalog dict from CoverageEvaluator
                           (contains ``entries`` list).  When provided, enables
                           select_policy and richer check_code_coverage lookups.

    Returns:
        Callable(tool_name, args) -> result used by AgentRunner.run_tool_enabled_step.
    """
    # Per-invocation cache: prevents the LLM from burning iterations on
    # duplicate tool calls with the same arguments.
    _cache: Dict[Any, Any] = {}
    _DUPLICATE_NOTE = (
        "NOTE: This tool was already called with the same arguments. "
        "Use the existing results above and proceed to check_code_coverage or finalize."
    )

    # Build a fast lookup from policy_id → entry dict once
    _catalog_entries: List[Dict[str, Any]] = (policy_catalog or {}).get("entries", [])
    _catalog_by_id: Dict[str, Dict[str, Any]] = {
        e["policy_id"]: e for e in _catalog_entries if "policy_id" in e
    }

    # ------------------------------------------------------------------
    # select_policy
    # ------------------------------------------------------------------

    def _select_policy(args: Dict[str, Any]) -> Any:
        procedure_code = args.get("procedure_code", "").strip().upper()
        if not procedure_code:
            return {"error": "procedure_code is required."}
        if not _catalog_entries:
            return {
                "error": (
                    "No policy catalog available for this run. "
                    "Use check_code_coverage without a policy_id to look up the denial record."
                )
            }

        cache_key = ("select_policy", procedure_code)
        if cache_key in _cache:
            logger.info(f"select_policy: cache hit for {procedure_code}")
            return {**_cache[cache_key], "_cache_note": _DUPLICATE_NOTE}

        candidates = [
            e
            for e in _catalog_entries
            if procedure_code in [c.upper() for c in (e.get("hcpcs_codes") or [])]
        ]

        if not candidates:
            result = {
                "procedure_code": procedure_code,
                "candidates": [],
                "message": (
                    f"No policies in the catalog list CPT {procedure_code} in their HCPCS code list. "
                    "Try check_code_coverage without a policy_id, or search_policy_text for context."
                ),
            }
        else:
            result = {
                "procedure_code": procedure_code,
                "candidates": [
                    {
                        "policy_id": e.get("policy_id"),
                        "plan_policy_id": e.get("plan_policy_id"),
                        "name": e.get("name"),
                        "date_effective": e.get("date_effective"),
                        "date_expiration": e.get("date_expiration"),
                        "hcpcs_code_count": len(e.get("hcpcs_codes") or []),
                        "icd10_code_count": len(e.get("icd10_cm_codes") or []),
                        # Small sample of ICD-10 codes helps the agent see the policy's scope
                        "icd10_sample": (e.get("icd10_cm_codes") or [])[:10],
                    }
                    for e in candidates
                ],
                "instruction": (
                    "Review the candidates and call check_code_coverage with the "
                    "policy_id of the most appropriate policy."
                ),
            }

        _cache[cache_key] = result
        return result

    def _search_policy_text(args: Dict[str, Any]) -> Any:
        if policy_bm25 is None:
            return {"error": "No policy text available for this claim."}
        query = args.get("query", "")
        top_k = int(args.get("top_k", 5))
        if not query:
            return {"error": "query must be a non-empty string."}
        cache_key = ("search_policy_text", query.strip().lower(), top_k)
        if cache_key in _cache:
            logger.info(f"search_policy_text: cache hit for query={query!r}")
            return {**_cache[cache_key], "_cache_note": _DUPLICATE_NOTE}
        hits = policy_bm25.search(query, top_k=top_k)
        # BM25 returns all chunks with score 0.0 when nothing matches — treat
        # that as "no match" so the model doesn't interpret zero-score chunks
        # as relevant evidence and keep re-searching.
        if not hits or max((h.score for h in hits), default=0.0) == 0.0:
            result = {
                "results": [],
                "message": (
                    "No policy passages matched this query (BM25 score = 0.0). "
                    "Stop searching and call check_code_coverage to verify codes, "
                    "then finalize your recommendation."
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
        policy_id = (args.get("policy_id") or "").strip()

        cache_key = (
            "check_code_coverage",
            procedure_code,
            tuple(sorted(diagnosis_codes)),
            policy_id,
        )
        if cache_key in _cache:
            logger.info(
                f"check_code_coverage: cache hit for {procedure_code} (policy_id={policy_id!r})"
            )
            return {**_cache[cache_key], "_cache_note": _DUPLICATE_NOTE}

        if not procedure_code:
            return {"error": "procedure_code is required."}

        result: Optional[Dict[str, Any]] = None

        # ── Catalog path: policy_id supplied by the agent ─────────────────────
        if policy_id and policy_id in _catalog_by_id:
            entry = _catalog_by_id[policy_id]
            hcpcs_codes = [c.upper() for c in (entry.get("hcpcs_codes") or [])]
            icd10_codes = [c.upper() for c in (entry.get("icd10_cm_codes") or [])]

            cpt_in_policy = procedure_code in hcpcs_codes
            matched_dx = [dx for dx in diagnosis_codes if dx in icd10_codes]
            unmatched_dx = [dx for dx in diagnosis_codes if dx not in icd10_codes]

            if cpt_in_policy and matched_dx:
                coverage_outcome = "meets_medical_policy"
                coverage_reason = (
                    f"CPT {procedure_code} found in policy '{entry.get('name') or policy_id}'; "
                    f"{len(matched_dx)} diagnosis code(s) matched"
                )
            elif cpt_in_policy:
                coverage_outcome = "dx_not_supported_by_policy"
                coverage_reason = (
                    f"CPT {procedure_code} in policy but no diagnosis codes matched "
                    f"the {len(icd10_codes)} ICD-10 codes"
                )
            else:
                coverage_outcome = "not_covered_by_medical_policy"
                coverage_reason = (
                    f"CPT {procedure_code} not found in policy '{entry.get('name') or policy_id}' "
                    f"HCPCS list ({len(hcpcs_codes)} codes)"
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

        elif policy_id:
            # Agent provided a policy_id not in the catalog — surface it clearly
            result = {
                "error": (
                    f"policy_id {policy_id!r} not found in the policy catalog. "
                    "Call select_policy to get valid policy_id values."
                )
            }

        # ── Fallback: walk pre-evaluated lineResults ──────────────────────────
        if result is None:
            line_results = coverage_analysis.get("lineResults", [])
            for lr in line_results:
                if lr.get("procedureCode", "").strip().upper() == procedure_code:
                    code_support = lr.get("policyCodeSupport", {})
                    result = {
                        "procedure_code": procedure_code,
                        "policy_id": None,
                        "cpt_in_policy": code_support.get("cpt_supported", False),
                        "dx_in_policy": code_support.get("dx_supported_any", False),
                        "matched_dx": code_support.get("matched_dx_codes", []),
                        "unmatched_dx": [
                            d
                            for d in diagnosis_codes
                            if d not in code_support.get("matched_dx_codes", [])
                        ],
                        "coverage_outcome": lr.get("coverageOutcome"),
                        "coverage_reason": lr.get("coverageReason"),
                    }
                    break

        if result is None:
            result = {
                "error": (
                    f"Procedure code {procedure_code!r} not found in the coverage analysis "
                    "and no policy_id was supplied. "
                    "Call select_policy to find an applicable policy, then retry with policy_id."
                )
            }

        _cache[cache_key] = result
        return result

    def executor(tool_name: str, args: Dict[str, Any]) -> Any:
        logger.debug(f"Tool call: {tool_name}({args})")
        if tool_name == "select_policy":
            return _select_policy(args)
        if tool_name == "search_policy_text":
            return _search_policy_text(args)
        if tool_name == "check_code_coverage":
            return _check_code_coverage(args)
        return {"error": f"Unknown tool: {tool_name!r}"}

    return executor


# ---------------------------------------------------------------------------
# BM25 index factory (called once per SLR.run() invocation)
# ---------------------------------------------------------------------------


def build_policy_bm25(policy_text: Optional[str]) -> Optional[PolicyBM25Retriever]:
    """Build BM25 index from policy text.

    Returns None (not an error) when policy_text is absent/empty.
    """
    if not policy_text or not policy_text.strip():
        logger.info(
            "No policy text provided — search_policy_text tool will be unavailable."
        )
        return None
    try:
        retriever = PolicyBM25Retriever(policy_text)
        logger.info(f"Policy BM25 index built: {len(retriever.chunks)} chunks.")
        return retriever
    except Exception as e:
        logger.warning(
            f"Failed to build BM25 index: {e}. Continuing without policy search."
        )
        return None

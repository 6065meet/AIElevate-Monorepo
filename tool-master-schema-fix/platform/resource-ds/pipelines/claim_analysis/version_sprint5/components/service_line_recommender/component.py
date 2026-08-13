"""Service Line Recommender Agent — policy-grounded via tool calling.

The agent is given three tools it can call freely before finalising each
recommendation:
  - select_policy        : list catalog policies covering a given CPT
  - search_policy_text   : BM25 search over the payer policy document
  - check_code_coverage  : deterministic code-list lookup from CoverageEvaluator

This replaces the former SLR → PolicyVerificator → ConsensusMediator loop.
"""

import json
from typing import Any, cast, Dict, List, Optional

from haystack import component

import logging
from utils.agent_runner import AgentRunner
from utils.llm_client import LLMClientQwen3Azure

from .models import ServiceLineRecommendation
from .prompts import ServiceLineRecommenderPrompts
from .tools import TOOLS, build_policy_bm25, build_tool_executor
from .utils import (
    build_clinical_context_section,
    find_original_service_line,
    format_original_line_info,
)

logger = logging.getLogger(__name__)
_slr_logger = logger


def _validate_slr_recommendation(rec: dict) -> None:
    """Post-schema semantic validation for SLR output.

    Hard-blocks (raises RuntimeError → triggers retry) only for `reasoning`,
    which is already schema-enforced with minLength but may still be whitespace.

    Evidence fields (policy_evidence, clinical_support_points, appeal_arguments,
    appeal_strength, documentation_needed) are logged as WARNINGs instead of
    blocking — the model reliably cannot populate them in the json_schema final
    call phase after 5 tool iterations.  They are surfaced in the output for
    downstream quality inspection.
    """
    if not rec.get("reasoning", "").strip():
        raise RuntimeError(
            "'reasoning' must explain tool calls and the decision chain — never leave empty"
        )

    ap = rec.get("action_path", "")
    if ap == "appeal_admin":
        if not rec.get("appeal_arguments"):
            _slr_logger.warning(
                "SLR quality: 'appeal_arguments' is empty for appeal_admin"
            )
        if rec.get("appeal_strength") is None:
            _slr_logger.warning(
                "SLR quality: 'appeal_strength' is None for appeal_admin"
            )
        if not rec.get("documentation_needed"):
            _slr_logger.warning(
                "SLR quality: 'documentation_needed' is empty for appeal_admin"
            )
        if not rec.get("policy_evidence"):
            _slr_logger.warning(
                "SLR quality: 'policy_evidence' is empty — model did not transfer tool results"
            )
        if not rec.get("clinical_support_points"):
            _slr_logger.warning(
                "SLR quality: 'clinical_support_points' is empty — model did not transfer clinical context"
            )


@component
class ServiceLineRecommender:
    """Recommends remediation path (corrected_claim / appeal_admin / unclear) for denied service lines
    via tool-enabled policy verification (select_policy, search_policy_text, check_code_coverage).
    """

    def __init__(self):
        """Initialize ServiceLineRecommender."""
        self.llm_client = LLMClientQwen3Azure()
        self.agent_runner = AgentRunner(llm_client=self.llm_client)
        self.prompts = ServiceLineRecommenderPrompts()

    @component.output_types(recommendations=List[Dict[str, Any]], errors=Optional[str])
    def run(
        self,
        working_memory: Dict[str, Any],
        denial_analysis: Dict[str, Any],
        coverage_analysis: Dict[str, Any],
        policy_text: Optional[str] = None,
        policy_catalog: Optional[Dict[str, Any]] = None,
        hopi_analysis: Optional[Dict[str, Any]] = None,
        physical_exam_analysis: Optional[Dict[str, Any]] = None,
        dap_analysis: Optional[Dict[str, Any]] = None,
        orders_analysis: Optional[Dict[str, Any]] = None,
        icd10_analysis: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        """Run service line recommendation with inline policy verification."""
        try:
            denied_lines = denial_analysis.get("denied_service_lines", [])
            if not denied_lines:
                logger.info("No denied service lines to analyse")
                return {"recommendations": [], "errors": None}

            claim_id = working_memory.get("claim_id_nbr", "unknown")

            # Build BM25 index once for all lines in this run
            policy_bm25 = build_policy_bm25(policy_text)

            # Build combined clinical context (shared across all denied lines)
            clinical_context = build_clinical_context_section(
                hopi_analysis=hopi_analysis,
                physical_exam_analysis=physical_exam_analysis,
                dap_analysis=dap_analysis,
                orders_analysis=orders_analysis,
            )

            # Build tool executor once — loop-invariant
            tool_executor = build_tool_executor(
                policy_bm25, coverage_analysis, policy_catalog
            )

            denial_info = json.dumps(
                {
                    "claim_level_denials": denial_analysis.get(
                        "claim_level_denials", []
                    ),
                    "primary_carc_codes": denial_analysis.get("primary_carc_codes", []),
                    "denial_category": denial_analysis.get("denial_category"),
                    "adjustment_total": denial_analysis.get("adjustment_total"),
                },
                indent=2,
            )

            recommendations = []

            for denied_line in denied_lines:
                reference_id = denied_line.get("referenceId")
                if not reference_id:
                    logger.warning("Denied line missing referenceId, skipping")
                    continue

                original_line = find_original_service_line(working_memory, reference_id)
                policy_eval_line = next(
                    (
                        lr
                        for lr in coverage_analysis.get("lineResults", [])
                        if lr.get("referenceId") == reference_id
                    ),
                    None,
                )

                user_message = self.prompts.user_template.format(
                    denial_info=denial_info,
                    denied_service_line=json.dumps(denied_line, indent=2),
                    original_service_line=format_original_line_info(original_line),
                    clinical_context=clinical_context,
                    icd10_analysis=(
                        json.dumps(icd10_analysis, indent=2)
                        if icd10_analysis
                        else "No ICD-10 analysis audit available."
                    ),
                    policy_eval=(
                        json.dumps(policy_eval_line, indent=2)
                        if policy_eval_line
                        else "No policy evaluation available."
                    ),
                    policy_available="Yes" if policy_bm25 is not None else "No",
                )

                logger.info(
                    f"Generating tool-enabled recommendation for line {reference_id}"
                )

                result = self.agent_runner.run_tool_enabled_step(
                    claim_id=claim_id,
                    step_name=f"slr_{reference_id}",
                    system_prompt=self.prompts.system,
                    user_payload=user_message,
                    tools=TOOLS,
                    tool_executor=tool_executor,
                    model_cls=ServiceLineRecommendation,
                    inject_fields={"referenceId": reference_id},
                    post_validate=_validate_slr_recommendation,
                    max_tool_iterations=5,
                    temperature=0.3,
                    max_tokens=32000,
                )

                m = cast(ServiceLineRecommendation, result.model)
                recommendations.append(m.model_dump())
                logger.info(
                    f"Line {reference_id}: {m.action_path} "
                    f"(tools called: {len(result.tool_calls_made)}, "
                    f"iterations: {result.iterations})"
                )

            return {"recommendations": recommendations, "errors": None}

        except Exception as e:
            error_msg = f"Service line recommendation failed: {str(e)}"
            logger.error(error_msg, exc_info=True)
            return {"recommendations": [], "errors": error_msg}

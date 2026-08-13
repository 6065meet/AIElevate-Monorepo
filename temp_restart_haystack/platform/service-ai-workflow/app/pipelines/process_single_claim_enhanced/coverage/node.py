"""Enhanced coverage analysis coordinator.

This module coordinates the policy-oriented portion of the enhanced
single-claim flow. The enhanced path now starts from upstream
``policy_bot_enrichment`` embedded in the master-schema claim document:

1. Match denied lines to upstream-enriched policy candidates by reference ID.
2. Resolve full policy details for that upstream shortlist via PolicyBot.
3. Select the best-fit policy from the resolved shortlist.
4. Fetch policy text for the selected policy.
5. Run deterministic code checks and policy-text verification.

The component still returns line-level coverage outcomes and a claim-level
policy catalog for the downstream service-line agent, but it no longer
re-derives payer/plan candidates from scratch.
"""

from __future__ import annotations

from typing import Any

from haystack.utils import Secret
from haystack_integrations.tools.mcp import MCPTool, StreamableHttpServerInfo
from library_ai_logging.logging_config import setup_logging

from app.components.llm.retry_chat_generator import RetryableChatGenerator
from app.components.llm.structured_chat import build_json_schema_response_format
from app.core.config import settings
from app.models.coverage_enhanced import (
    CoverageLineEnhanced,
    PolicyCatalogEnhanced,
)
from app.models.denial_enhanced import DenialEnhanced
from app.observability import described_component as component

from ..prompts.coverage_analysis_enhanced import (
    PolicySelectionEnhancedPrompts,
)
from .policy_fetch import (
    extract_policy_id,
    fetch_policy_text,
    fetch_shortlist_policy_details,
)
from .selection import PolicySelectionOutput, select_policy
from .transforms import (
    evaluate_coverage_line,
    find_service_line,
    to_legacy_coverage_line,
)
from .upstream import (
    build_enrichment_lookup,
    build_line_context,
    normalize_relevant_policies,
)
from .verification import CoverageVerificationExecutor

logger = setup_logging()


@component
class CoverageAnalysisEnhancedNode:
    """Evaluate policy coverage from upstream-enriched candidate policies."""

    def __init__(self) -> None:
        """Initialize shortlist-detail retrieval, selection, and verification."""
        self._llm_generator = RetryableChatGenerator(
            model=settings.GPT_MODEL_NAME or "inclusionAI/Qwen3-32B-AWorld",
            api_key=Secret.from_token(settings.CHAT_OPENAI_API_KEY or "not-used"),
            api_base_url=settings.LLM_SERVICE_URL,
            max_retries=3,
            wait_start=settings.LLM_RETRY_WAIT_START,
            wait_multiplier=settings.LLM_RETRY_WAIT_MULTIPLIER,
            max_wait=settings.LLM_RETRY_MAX_WAIT,
            generation_kwargs={
                "response_format": build_json_schema_response_format(
                    PolicySelectionOutput
                )
            },
        )
        self._selection_prompts = PolicySelectionEnhancedPrompts()
        self._verification_executor = CoverageVerificationExecutor()
        self._selection_max_tokens = 3200

        mcp_server_url = settings.MCP_SERVER_URL
        if not mcp_server_url:
            raise ValueError("MCP_SERVER_URL must be configured for enhanced coverage")
        server_info = StreamableHttpServerInfo(url=mcp_server_url)
        self._query_policy_text_tool = MCPTool(
            name="query_policy_text",
            server_info=server_info,
            description="Query PolicyBot for full policy text by policy_id.",
        )
        self._query_policies_tool = MCPTool(
            name="query_policies",
            server_info=server_info,
            description="Query PolicyBot for policies by plan and CPT/HCPCS code.",
        )

    @component.output_types(
        coverage_by_line=dict[str, CoverageLineEnhanced],
        policy_catalog=PolicyCatalogEnhanced,
    )
    def run(
        self,
        denial: DenialEnhanced | dict[str, Any],
        service_lines: list[dict[str, Any]],
        policy_bot_enrichment: list[dict[str, Any]] | None = None,
        service_date: str | None = None,
        temperature: float = 0.0,
    ) -> dict[str, Any]:
        """Run sync variant (unsupported)."""
        raise NotImplementedError(
            "CoverageAnalysisEnhancedNode only supports async execution. "
            "Use run_async()."
        )

    @component.output_types(
        coverage_by_line=dict[str, CoverageLineEnhanced],
        policy_catalog=PolicyCatalogEnhanced,
    )
    async def run_async(
        self,
        denial: DenialEnhanced | dict[str, Any],
        service_lines: list[dict[str, Any]],
        policy_bot_enrichment: list[dict[str, Any]] | None = None,
        service_date: str | None = None,
        temperature: float = 0.0,
    ) -> dict[str, Any]:
        """Evaluate per-line policy support from upstream-enriched candidates.

        Args:
            denial: Enhanced denial object with denied service lines keyed by
                ``reference_id``.
            service_lines: Source claim service lines from the master-schema
                document.
            policy_bot_enrichment: Upstream master-schema enrichment payload
                containing per-line shortlisted policy candidates.
            service_date: Claim/service date used in selection prompts.
            temperature: LLM temperature for selection and verification helpers.

        Returns:
            Dict containing:
            - ``coverage_by_line``: line-level selected policy and coverage result
            - ``policy_catalog``: resolved shortlist policies for downstream tools

        """
        denial_dict = denial.model_dump() if hasattr(denial, "model_dump") else denial
        denied_lines = denial_dict.get("denied_service_lines", [])
        enrichment_lookup = build_enrichment_lookup(policy_bot_enrichment)
        if not enrichment_lookup:
            logger.info(
                "Enhanced coverage received no upstream policy enrichment; "
                "continuing without policy context"
            )

        by_reference_id: dict[str, CoverageLineEnhanced] = {}
        catalog_entries: dict[str, dict[str, Any]] = {}
        derived_plan_id: str | None = None

        for denied_line in denied_lines:
            reference_id = denied_line.get("reference_id", "")
            matched_service_line = find_service_line(service_lines, reference_id)
            if not matched_service_line:
                by_reference_id[reference_id] = CoverageLineEnhanced(
                    reference_id=reference_id,
                    procedure_code=None,
                    diagnosis_codes=[],
                    selected_policy_id=None,
                    selected_policy_name=None,
                    policy_selection_rationale=(
                        "No matching service line found for denied reference ID."
                    ),
                    coverage_outcome="uncertain",
                    coverage_reason="No matching service line found.",
                    policy_evidence=[],
                    confidence=0.2,
                )
                continue

            normalized_line = to_legacy_coverage_line(matched_service_line)
            enrichment_entry = enrichment_lookup.get(reference_id)
            if not enrichment_entry:
                logger.info(
                    "No upstream policy enrichment found for denied line reference_id=%s",  # noqa: E501
                    reference_id,
                )
                by_reference_id[reference_id] = CoverageLineEnhanced(
                    reference_id=reference_id,
                    procedure_code=normalized_line.get("cpt"),
                    diagnosis_codes=[
                        d.get("code", "") for d in normalized_line.get("diagnosis", [])
                    ],
                    selected_policy_id=None,
                    selected_policy_name=None,
                    policy_selection_rationale=(
                        "No upstream policy enrichment found for this service line."
                    ),
                    coverage_outcome="uncertain",
                    coverage_reason="No upstream policy enrichment found.",
                    policy_evidence=[],
                    confidence=0.2,
                )
                continue

            line_context = build_line_context(enrichment_entry)
            if not derived_plan_id:
                derived_plan_id = line_context.get("plan_id")
            compact_policies = normalize_relevant_policies(enrichment_entry)
            if not compact_policies:
                logger.info(
                    "Upstream policy enrichment had no candidate policies for reference_id=%s",  # noqa: E501
                    reference_id,
                )
                by_reference_id[reference_id] = CoverageLineEnhanced(
                    reference_id=reference_id,
                    procedure_code=normalized_line.get("cpt"),
                    diagnosis_codes=[
                        d.get("code", "") for d in normalized_line.get("diagnosis", [])
                    ],
                    selected_policy_id=None,
                    selected_policy_name=None,
                    policy_selection_rationale=(
                        "Upstream enrichment was present but had no candidate policies."
                    ),
                    coverage_outcome="uncertain",
                    coverage_reason=(
                        "No candidate policies were available from upstream enrichment."
                    ),
                    policy_evidence=[],
                    confidence=0.2,
                )
                continue
            shortlist_ids = [
                policy_id
                for policy_id in (
                    extract_policy_id(policy) for policy in compact_policies
                )
                if policy_id
            ]
            resolved_policies = await fetch_shortlist_policy_details(
                self._query_policies_tool,
                plan_id=line_context.get("plan_id"),
                cpt_code=normalized_line.get("cpt"),
                policy_ids=shortlist_ids,
            )
            detailed_by_id = {
                extract_policy_id(policy): policy
                for policy in resolved_policies
                if extract_policy_id(policy)
            }
            policies = []
            for compact_policy in compact_policies:
                compact_policy_id = extract_policy_id(compact_policy)
                detailed_policy = detailed_by_id.get(compact_policy_id, {})
                policies.append({**compact_policy, **detailed_policy})
            if not any(
                policy.get("hcpcs_codes") or policy.get("icd10_cm_codes")
                for policy in policies
            ):
                logger.info(
                    "No structured shortlist details resolved for reference_id=%s plan_id=%s cpt=%s",  # noqa: E501
                    reference_id,
                    line_context.get("plan_id"),
                    normalized_line.get("cpt"),
                )

            selected_policy, selection_rationale = await select_policy(
                generator=self._llm_generator,
                prompts=self._selection_prompts,
                max_tokens=self._selection_max_tokens,
                denied_line=denied_line,
                policies=policies,
                normalized_line=normalized_line,
                service_date=service_date,
                temperature=temperature,
            )

            policy_id = extract_policy_id(selected_policy)
            policy_payload = selected_policy
            policy_text = await fetch_policy_text(
                self._query_policy_text_tool,
                policy_id,
            )
            for policy in policies:
                catalog_policy_id = extract_policy_id(policy)
                if not catalog_policy_id or catalog_policy_id in catalog_entries:
                    continue
                catalog_entries[catalog_policy_id] = {
                    "policy_id": catalog_policy_id,
                    "plan_policy_id": policy.get("plan_policy_id"),
                    "name": policy.get("name") or policy.get("policy_name"),
                    "date_effective": policy.get("date_effective")
                    or policy.get("effective_date"),
                    "date_expiration": policy.get("date_expiration")
                    or policy.get("termination_date"),
                    "hcpcs_codes": policy.get("hcpcs_codes", []),
                    "icd10_cm_codes": policy.get("icd10_cm_codes", []),
                    "policy_text": (
                        policy_text if catalog_policy_id == policy_id else None
                    ),
                }

            coverage_dict = evaluate_coverage_line(normalized_line, policy_payload)
            policy_evidence: list[str] = []
            has_structured_code_lists = bool(
                policy_payload.get("hcpcs_codes")
                or policy_payload.get("icd10_cm_codes")
            )
            if policy_payload and policy_text and has_structured_code_lists:
                verification = await self._verification_executor.run_async(
                    denied_line=denied_line,
                    normalized_line=normalized_line,
                    selected_policy=policy_payload,
                    policy_text=policy_text,
                    pre_screen=coverage_dict,
                    temperature=temperature,
                )
                policy_evidence = verification.policy_evidence
                if verification.adjusted_outcome:
                    coverage_dict["coverage_outcome"] = verification.adjusted_outcome
                if verification.adjusted_confidence is not None:
                    coverage_dict["confidence"] = verification.adjusted_confidence
                if verification.reasoning:
                    coverage_dict["coverage_reason"] = verification.reasoning
            elif policy_text and not has_structured_code_lists:
                logger.info(
                    "Skipping policy-text verification for reference_id=%s because "
                    "structured code lists were unavailable for selected policy_id=%s",
                    reference_id,
                    policy_id,
                )

            by_reference_id[reference_id] = CoverageLineEnhanced(
                reference_id=reference_id,
                procedure_code=normalized_line.get("cpt"),
                diagnosis_codes=[
                    d.get("code", "") for d in normalized_line.get("diagnosis", [])
                ],
                selected_policy_id=policy_id,
                selected_policy_name=policy_payload.get("name")
                or policy_payload.get("policy_name"),
                policy_selection_rationale=selection_rationale,
                coverage_outcome=coverage_dict.get("coverage_outcome", "uncertain"),
                coverage_reason=coverage_dict.get("coverage_reason", ""),
                policy_evidence=policy_evidence,
                confidence=float(coverage_dict.get("confidence", 0.4)),
            )

        return {
            "coverage_by_line": by_reference_id,
            "policy_catalog": PolicyCatalogEnhanced(
                plan_id=derived_plan_id,
                date_of_service=service_date,
                entries=list(catalog_entries.values()),
            ),
        }

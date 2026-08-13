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

from datetime import UTC, datetime
from time import monotonic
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
from .telemetry import (
    llm_metrics_snapshot,
    record_coverage_subcomponent_timing,
)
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
        server_info = StreamableHttpServerInfo(url=mcp_server_url, timeout=300)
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
        medicare_policy_by_line: dict[str, dict[str, Any]] | None = None,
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
        medicare_policy_by_line: dict[str, dict[str, Any]] | None = None,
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
            medicare_policy_by_line: Optional precomputed CMS NCD/LCD/article
                policy route decisions keyed by service-line reference ID.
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
        medicare_policy_by_line = medicare_policy_by_line or {}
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
            medicare_result = _as_plain_dict(
                medicare_policy_by_line.get(reference_id)
            )
            matched_service_line = find_service_line(service_lines, reference_id)
            if not matched_service_line:
                by_reference_id[reference_id] = _build_coverage_line(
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
                    medicare_result=medicare_result,
                )
                continue

            normalized_line = to_legacy_coverage_line(matched_service_line)
            enrichment_entry = enrichment_lookup.get(reference_id)
            if not enrichment_entry:
                logger.info(
                    "No upstream policy enrichment found for denied line reference_id=%s",  # noqa: E501
                    reference_id,
                )
                by_reference_id[reference_id] = _build_coverage_line(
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
                    medicare_result=medicare_result,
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
                by_reference_id[reference_id] = _build_coverage_line(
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
                    medicare_result=medicare_result,
                )
                continue
            shortlist_ids = [
                policy_id
                for policy_id in (
                    extract_policy_id(policy) for policy in compact_policies
                )
                if policy_id
            ]
            shortlist_started_at = datetime.now(UTC)
            shortlist_started_monotonic = monotonic()
            shortlist_status = "success"
            resolved_policies: list[dict[str, Any]] = []
            try:
                resolved_policies = await fetch_shortlist_policy_details(
                    self._query_policies_tool,
                    plan_id=line_context.get("plan_id"),
                    cpt_code=normalized_line.get("cpt"),
                    policy_ids=shortlist_ids,
                )
            except Exception:
                shortlist_status = "failed"
                raise
            finally:
                await record_coverage_subcomponent_timing(
                    component_name="coverage_analysis.shortlist_policy_details",
                    reference_id=reference_id,
                    started_at=shortlist_started_at,
                    finished_at=datetime.now(UTC),
                    duration_ms=max(
                        0, int((monotonic() - shortlist_started_monotonic) * 1000)
                    ),
                    status=shortlist_status,
                    extra_fields={
                        "shortlist_candidate_count": len(shortlist_ids),
                        "resolved_policy_count": len(resolved_policies),
                    },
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

            selection_started_at = datetime.now(UTC)
            selection_started_monotonic = monotonic()
            selection_llm_before = llm_metrics_snapshot()
            selection_status = "success"
            selection_mode = "none"
            selected_policy: dict[str, Any] = {}
            selection_rationale = ""
            try:
                selection_result = await select_policy(
                    generator=self._llm_generator,
                    prompts=self._selection_prompts,
                    max_tokens=self._selection_max_tokens,
                    denied_line=denied_line,
                    policies=policies,
                    normalized_line=normalized_line,
                    service_date=service_date,
                    temperature=temperature,
                )
                if len(selection_result) == 3:
                    (
                        selected_policy,
                        selection_rationale,
                        selection_mode,
                    ) = selection_result
                else:
                    selected_policy, selection_rationale = selection_result
            except Exception:
                selection_status = "failed"
                raise
            finally:
                await record_coverage_subcomponent_timing(
                    component_name="coverage_analysis.policy_selection",
                    reference_id=reference_id,
                    started_at=selection_started_at,
                    finished_at=datetime.now(UTC),
                    duration_ms=max(
                        0, int((monotonic() - selection_started_monotonic) * 1000)
                    ),
                    status=selection_status,
                    llm_before=selection_llm_before,
                    llm_after=llm_metrics_snapshot(),
                    extra_fields={
                        "candidate_policy_count": len(policies),
                        "selection_mode": selection_mode,
                        "selected_policy_id": extract_policy_id(selected_policy),
                    },
                )

            policy_id = extract_policy_id(selected_policy)
            policy_payload = selected_policy
            policy_text_started_at = datetime.now(UTC)
            policy_text_started_monotonic = monotonic()
            policy_text_status = "success"
            policy_text: str | None = None
            try:
                policy_text = await fetch_policy_text(
                    self._query_policy_text_tool,
                    policy_id,
                )
            except Exception:
                policy_text_status = "failed"
                raise
            finally:
                await record_coverage_subcomponent_timing(
                    component_name="coverage_analysis.policy_text_fetch",
                    reference_id=reference_id,
                    started_at=policy_text_started_at,
                    finished_at=datetime.now(UTC),
                    duration_ms=max(
                        0, int((monotonic() - policy_text_started_monotonic) * 1000)
                    ),
                    status=policy_text_status,
                    extra_fields={
                        "selected_policy_id": policy_id,
                        "policy_text_found": bool(policy_text),
                        "policy_text_length": len(policy_text or ""),
                    },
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

            evaluation_started_at = datetime.now(UTC)
            evaluation_started_monotonic = monotonic()
            coverage_dict = evaluate_coverage_line(normalized_line, policy_payload)
            await record_coverage_subcomponent_timing(
                component_name="coverage_analysis.deterministic_evaluation",
                reference_id=reference_id,
                started_at=evaluation_started_at,
                finished_at=datetime.now(UTC),
                duration_ms=max(
                    0, int((monotonic() - evaluation_started_monotonic) * 1000)
                ),
                status="success",
                extra_fields={
                    "selected_policy_id": policy_id,
                    "has_structured_code_lists": bool(
                        policy_payload.get("hcpcs_codes")
                        or policy_payload.get("icd10_cm_codes")
                    ),
                    "coverage_outcome": coverage_dict.get("coverage_outcome"),
                },
            )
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

            by_reference_id[reference_id] = _build_coverage_line(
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
                medicare_result=medicare_result,
            )

        return {
            "coverage_by_line": by_reference_id,
            "policy_catalog": PolicyCatalogEnhanced(
                plan_id=derived_plan_id,
                date_of_service=service_date,
                entries=list(catalog_entries.values()),
            ),
        }


def _build_coverage_line(
    *,
    reference_id: str,
    procedure_code: str | None,
    diagnosis_codes: list[str],
    selected_policy_id: str | None,
    selected_policy_name: str | None,
    policy_selection_rationale: str | None,
    coverage_outcome: str,
    coverage_reason: str,
    policy_evidence: list[str],
    confidence: float,
    medicare_result: dict[str, Any] | None,
) -> CoverageLineEnhanced:
    payer_result = {
        "selected_policy_id": selected_policy_id,
        "selected_policy_name": selected_policy_name,
        "policy_selection_rationale": policy_selection_rationale,
        "coverage_outcome": coverage_outcome,
        "coverage_reason": coverage_reason,
        "policy_evidence": policy_evidence,
        "confidence": confidence,
    }
    merged = _merge_medicare_and_payer(medicare_result, payer_result)
    return CoverageLineEnhanced(
        reference_id=reference_id,
        procedure_code=procedure_code,
        diagnosis_codes=diagnosis_codes,
        selected_policy_id=selected_policy_id,
        selected_policy_name=selected_policy_name,
        policy_selection_rationale=policy_selection_rationale,
        coverage_outcome=merged["coverage_outcome"],
        coverage_reason=merged["coverage_reason"],
        policy_evidence=merged["policy_evidence"],
        confidence=merged["confidence"],
        coverage_authority=merged["coverage_authority"],
        medicare_policy_result=medicare_result,
        payer_policy_result=payer_result,
    )


def _merge_medicare_and_payer(
    medicare_result: dict[str, Any] | None,
    payer_result: dict[str, Any],
) -> dict[str, Any]:
    decision = (medicare_result or {}).get("final_decision")
    if decision == "medicare_rule_supports_appeal":
        return {
            "coverage_outcome": "meets_medical_policy",
            "coverage_reason": medicare_result.get("rationale", ""),
            "policy_evidence": medicare_result.get("evidence", []),
            "confidence": 0.85,
            "coverage_authority": "medicare",
        }
    if decision == "medicare_rule_supports_denial":
        return {
            "coverage_outcome": "not_covered_by_medical_policy",
            "coverage_reason": medicare_result.get("rationale", ""),
            "policy_evidence": medicare_result.get("evidence", []),
            "confidence": 0.85,
            "coverage_authority": "medicare",
        }

    payer_reason = payer_result.get("coverage_reason") or ""
    payer_outcome = payer_result.get("coverage_outcome") or "uncertain"
    payer_confidence = float(payer_result.get("confidence", 0.4))
    if payer_reason:
        return {
            "coverage_outcome": payer_outcome,
            "coverage_reason": payer_reason,
            "policy_evidence": payer_result.get("policy_evidence", []),
            "confidence": payer_confidence,
            "coverage_authority": (
                "payer_policy"
                if payer_result.get("selected_policy_id")
                else ("combined" if medicare_result else "none")
            ),
        }

    if decision == "ambiguous_human_review":
        return {
            "coverage_outcome": "uncertain",
            "coverage_reason": medicare_result.get("rationale", ""),
            "policy_evidence": medicare_result.get("evidence", []),
            "confidence": 0.4,
            "coverage_authority": "medicare",
        }

    return {
        "coverage_outcome": payer_outcome,
        "coverage_reason": payer_reason,
        "policy_evidence": payer_result.get("policy_evidence", []),
        "confidence": payer_confidence,
        "coverage_authority": "none",
    }


def _as_plain_dict(value: Any) -> dict[str, Any] | None:
    if value is None:
        return None
    if hasattr(value, "model_dump"):
        return value.model_dump(mode="json")
    if isinstance(value, dict):
        return value
    return None

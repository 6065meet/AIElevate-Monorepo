"""Validation helpers for enhanced service-line recommendations.

This module contains the pure validation helpers that decide whether a
structured service-line recommendation is complete enough to keep or should be
repaired with a second focused prompt.
"""

from __future__ import annotations

from typing import Any

from .models import DenialRootCause, ServiceLineRecommendationEnhanced

VALID_DENIAL_ROOT_CAUSES = {cause.value for cause in DenialRootCause}


def enum_value(value: Any) -> Any:
    """Return a stable string-like value for Enum or plain inputs."""
    return getattr(value, "value", value)


def has_meaningful_clinical_context(
    clinical_context: dict[str, Any] | str | None,
) -> bool:
    """Return True when clinical context contains usable text."""
    if isinstance(clinical_context, str):
        return bool(clinical_context.strip()) and (
            clinical_context.strip() != "No clinical context available."
        )
    if not clinical_context:
        return False
    if isinstance(clinical_context, dict):
        summary = clinical_context.get("overall_clinical_summary")
        if isinstance(summary, str):
            return bool(summary.strip()) and (
                summary.strip() != "No clinical context available."
            )
        return bool(clinical_context)
    return False


def missing_recommendation_fields(
    *,
    recommendation: ServiceLineRecommendationEnhanced,
    denied_service_line: dict[str, Any],
    clinical_context: dict[str, Any] | str | None,
    coverage_line: dict[str, Any],
    tool_calls_made: list[dict[str, Any]],
) -> list[str]:
    """Return evidence fields that are empty despite available supporting context."""
    missing: list[str] = []
    action_path = enum_value(recommendation.action_path)
    tool_names = {call.get("tool_name") for call in tool_calls_made}
    has_policy_search = "search_policy_text" in tool_names
    has_clinical = has_meaningful_clinical_context(clinical_context)
    has_coverage_evidence = bool(coverage_line.get("coverage_reason")) or (
        "check_code_coverage" in tool_names
    )

    if has_policy_search and not recommendation.policy_evidence:
        missing.append("policy_evidence")
    if has_clinical and not recommendation.clinical_support_points:
        missing.append("clinical_support_points")
    if action_path == "appeal_admin":
        has_appeal_evidence = has_policy_search or has_clinical
        if has_appeal_evidence and not recommendation.appeal_arguments:
            missing.append("appeal_arguments")
        if has_appeal_evidence and not recommendation.documentation_needed:
            missing.append("documentation_needed")
    if (
        action_path == "corrected_claim"
        and has_coverage_evidence
        and not recommendation.recommended_icd10_codes
        and enum_value(denied_service_line.get("denial_root_cause"))
        == "coding_error_icd10"
    ):
        missing.append("recommended_icd10_codes")
    return missing


def validate_final_recommendation(
    payload: dict[str, Any],
    reference_id: str,
) -> ServiceLineRecommendationEnhanced:
    """Validate and normalize the terminal service-line output."""
    final_payload = dict(payload)
    final_payload["reference_id"] = reference_id
    denial_root_cause = final_payload.get("denial_root_cause")
    if denial_root_cause not in VALID_DENIAL_ROOT_CAUSES:
        final_payload["denial_root_cause"] = "see_description"
    return ServiceLineRecommendationEnhanced.model_validate(final_payload)

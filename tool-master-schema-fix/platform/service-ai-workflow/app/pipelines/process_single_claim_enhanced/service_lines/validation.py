"""Validation helpers for enhanced service-line recommendations.

This module contains the pure validation helpers that decide whether a
structured service-line recommendation is complete enough to keep or should be
repaired with a second focused prompt.
"""

from __future__ import annotations

from typing import Any

from app.pipelines.process_single_claim_enhanced.icd10.analyzer import (
    normalize_icd10_code,
)

from .models import DenialRootCause, ServiceLineRecommendationEnhanced

VALID_DENIAL_ROOT_CAUSES = {cause.value for cause in DenialRootCause}
HARD_ICD10_FINDING_TYPES = {
    "unknown_code",
    "non_billable_code",
    "missing_7th_character",
    "missing_placeholder_x",
    "invalid_7th_character",
    "exclusion_conflict",
}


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
    denied_service_line: dict[str, Any] | None = None,
    original_service_line: dict[str, Any] | None = None,
    icd10_analysis: dict[str, Any] | None = None,
) -> ServiceLineRecommendationEnhanced:
    """Validate and normalize the terminal service-line output."""
    final_payload = dict(payload)
    final_payload["reference_id"] = reference_id
    if (
        "denial_root_cause" not in final_payload
        and "denial_root_causes" in final_payload
    ):
        malformed_root_cause = final_payload.pop("denial_root_causes")
        if isinstance(malformed_root_cause, list):
            final_payload["denial_root_cause"] = next(
                (
                    cause
                    for cause in malformed_root_cause
                    if isinstance(cause, str) and cause.strip()
                ),
                None,
            )
        else:
            final_payload["denial_root_cause"] = malformed_root_cause
    denial_root_cause = final_payload.get("denial_root_cause")
    if denial_root_cause not in VALID_DENIAL_ROOT_CAUSES:
        final_payload["denial_root_cause"] = "see_description"
    recommendation = ServiceLineRecommendationEnhanced.model_validate(final_payload)
    _validate_icd10_consistency(
        recommendation=recommendation,
        denied_service_line=denied_service_line or {},
        original_service_line=original_service_line or {},
        icd10_analysis=icd10_analysis or {},
    )
    return recommendation


def _validate_icd10_consistency(
    *,
    recommendation: ServiceLineRecommendationEnhanced,
    denied_service_line: dict[str, Any],
    original_service_line: dict[str, Any],
    icd10_analysis: dict[str, Any],
) -> None:
    """Reject outputs that contradict hard deterministic ICD-10 findings."""
    if not icd10_analysis:
        return

    line_normalized_codes = _extract_line_normalized_codes(original_service_line)
    if not line_normalized_codes:
        return

    relevant_findings = _relevant_icd10_findings(
        icd10_analysis=icd10_analysis,
        line_normalized_codes=line_normalized_codes,
    )
    hard_findings = [
        finding
        for finding in relevant_findings
        if finding.get("severity") == "error"
        and finding.get("issue_type") in HARD_ICD10_FINDING_TYPES
    ]
    if not hard_findings:
        return

    recommended_codes = [
        normalize_icd10_code(code) for code in recommendation.recommended_icd10_codes
    ]
    recommended_codes = [code for code in recommended_codes if code]
    action_path = enum_value(recommendation.action_path)
    denial_root_cause = enum_value(
        recommendation.denial_root_cause or denied_service_line.get("denial_root_cause")
    )
    invalid_codes = {
        finding.get("normalized_code")
        for finding in hard_findings
        if finding.get("normalized_code")
    }
    issue_types = sorted(
        {
            str(finding.get("issue_type"))
            for finding in hard_findings
            if finding.get("issue_type")
        }
    )

    if action_path == "corrected_claim":
        if not recommended_codes:
            raise ValueError(
                "Deterministic ICD-10 findings require corrected diagnosis codes, "
                "but no recommended_icd10_codes were provided."
            )
        if any(code in invalid_codes for code in recommended_codes):
            raise ValueError(
                "Recommended ICD-10 codes still include line diagnoses flagged by "
                f"deterministic analysis: {issue_types}."
            )
        if set(recommended_codes) == line_normalized_codes:
            raise ValueError(
                "Corrected-claim output keeps the same diagnosis codes despite hard "
                f"deterministic ICD-10 findings: {issue_types}."
            )

    if denial_root_cause == "coding_error_icd10" and action_path != "corrected_claim":
        raise ValueError(
            "Denial root cause is coding_error_icd10, but the recommendation did "
            "not choose corrected_claim despite hard deterministic ICD-10 findings."
        )


def _extract_line_normalized_codes(original_service_line: dict[str, Any]) -> set[str]:
    """Return normalized diagnosis codes present on the original service line."""
    return {
        normalize_icd10_code(entry.get("code"))
        for entry in (
            original_service_line.get("submission", {}).get("diagnosisCodes") or []
        )
        if isinstance(entry, dict) and normalize_icd10_code(entry.get("code"))
    }


def _relevant_icd10_findings(
    *,
    icd10_analysis: dict[str, Any],
    line_normalized_codes: set[str],
) -> list[dict[str, Any]]:
    """Return claim-level deterministic findings relevant to one service line."""
    findings = icd10_analysis.get("findings") or []
    return [
        finding
        for finding in findings
        if finding.get("normalized_code") in line_normalized_codes
        or bool(set(finding.get("related_codes") or []) & line_normalized_codes)
    ]

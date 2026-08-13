"""Transform and deterministic evaluation helpers for enhanced coverage.

This module holds the pure helpers used by the coverage pipeline:

- service-line normalization from master-schema claim shape
- deterministic CPT/ICD evaluation once a shortlisted policy has been resolved
  to full code-list detail
- compact prompt context builders for selection and verification
"""

from __future__ import annotations

from typing import Any


def find_service_line(
    service_lines: list[dict[str, Any]],
    reference_id: str,
) -> dict[str, Any] | None:
    """Find source service line by submission referenceId."""
    for line in service_lines:
        if line.get("submission", {}).get("referenceId") == reference_id:
            return line
    return None


def to_legacy_coverage_line(service_line: dict[str, Any]) -> dict[str, Any]:
    """Convert source service line to legacy coverage-analysis input shape."""
    submission = service_line.get("submission", {})
    diagnosis_codes = submission.get("diagnosisCodes") or []
    return {
        "cpt": (submission.get("procedureCode") or "")[:5],
        "diagnosis": [
            {"code": dx.get("code", "")}
            for dx in diagnosis_codes
            if isinstance(dx, dict)
        ],
    }


def evaluate_coverage_line(
    normalized_line: dict[str, Any],
    policy: dict[str, Any],
) -> dict[str, Any]:
    """Deterministically evaluate line coverage from resolved policy code lists."""
    cpt = (normalized_line.get("cpt") or "").upper()
    dx_codes = [
        (dx.get("code") or "").upper() for dx in normalized_line.get("diagnosis", [])
    ]
    hcpcs = [c.upper() for c in (policy.get("hcpcs_codes") or [])]
    icd10 = [c.upper() for c in (policy.get("icd10_cm_codes") or [])]

    if not cpt or not policy:
        return {
            "coverage_outcome": "uncertain",
            "coverage_reason": "Missing CPT or policy context.",
            "confidence": 0.3,
        }
    if not hcpcs and not icd10:
        return {
            "coverage_outcome": "uncertain",
            "coverage_reason": (
                "Selected policy metadata was available, but structured code lists "
                "were unavailable."
            ),
            "confidence": 0.3,
        }
    cpt_supported = cpt in hcpcs
    matched_dx = [dx for dx in dx_codes if dx in icd10]
    if not cpt_supported:
        return {
            "coverage_outcome": "not_covered_by_medical_policy",
            "coverage_reason": f"CPT {cpt} not found in selected policy code list.",
            "confidence": 0.9,
        }
    if matched_dx:
        return {
            "coverage_outcome": "meets_medical_policy",
            "coverage_reason": (
                f"CPT {cpt} and diagnoses {matched_dx} match selected policy."
            ),
            "confidence": 0.9,
        }
    return {
        "coverage_outcome": "dx_not_supported_by_policy",
        "coverage_reason": (
            f"CPT {cpt} matched but diagnoses {dx_codes} did not match "
            "policy ICD-10 list."
        ),
        "confidence": 0.6,
    }


def build_policy_summary(
    candidates: list[dict[str, Any]],
    normalized_line: dict[str, Any],
) -> str:
    """Build compact candidate summary for policy-selection prompt."""
    dx_codes = [d.get("code", "").upper() for d in normalized_line.get("diagnosis", [])]
    lines = []
    for idx, entry in enumerate(candidates, start=1):
        icd = [c.upper() for c in (entry.get("icd10_cm_codes") or [])]
        dx_match_count = sum(1 for dx in dx_codes if dx in icd)
        effective = entry.get("date_effective") or entry.get("effective_date") or "N/A"
        expiration = (
            entry.get("date_expiration") or entry.get("termination_date") or "open"
        )
        score = entry.get("score", "N/A")
        policy_type = entry.get("type") or "N/A"
        lines.append(
            f"{idx}. policy_id={entry.get('id') or entry.get('policy_id')!r} "
            f"name={(entry.get('name') or entry.get('policy_name') or 'N/A')!r} "
            f"plan_policy_id={(entry.get('plan_policy_id') or 'N/A')!r} "
            f"score={score} type={policy_type!r} "
            f"effective={effective} expiration={expiration} "
            f"hcpcs_count={len(entry.get('hcpcs_codes') or [])} "
            f"icd10_count={len(entry.get('icd10_cm_codes') or [])} "
            f"dx_matches={dx_match_count}"
        )
    return "\n".join(lines)


def build_denial_context(denied_line: dict[str, Any]) -> str:
    """Build one-line denial context string."""
    return (
        f"category={denied_line.get('denial_category', 'unknown')} "
        f"CARCs={denied_line.get('carc_codes', [])} "
        f"analysis={(denied_line.get('analysis') or '')[:300]}"
    )

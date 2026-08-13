"""Adapter from enhanced service-line outputs to existing downstream contract."""

from datetime import datetime, timezone
from typing import Any

from app.models.coverage_enhanced import CoverageLineEnhanced
from app.observability import described_component as component


@component
class DownstreamContractAdapterNode:
    """Converts enhanced service-line outputs into downstream-compatible shape."""

    @component.output_types(service_line_data=list[dict[str, Any]])
    def run(
        self,
        service_lines_results: list[dict[str, Any]],
        original_service_lines: list[dict[str, Any]],
        coverage_by_line: (
            dict[str, CoverageLineEnhanced] | dict[str, Any] | None
        ) = None,
    ) -> dict[str, Any]:
        """Run sync variant (unsupported)."""
        raise NotImplementedError(
            "DownstreamContractAdapterNode only supports async execution. "
            "Use run_async()."
        )

    @component.output_types(service_line_data=list[dict[str, Any]])
    async def run_async(
        self,
        service_lines_results: list[dict[str, Any]],
        original_service_lines: list[dict[str, Any]],
        coverage_by_line: (
            dict[str, CoverageLineEnhanced] | dict[str, Any] | None
        ) = None,
    ) -> dict[str, Any]:
        """Adapt enhanced recommendations to legacy downstream contract."""
        adapted = []
        timestamp = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        by_reference_id = {
            line.get("submission", {}).get("referenceId", ""): line
            for line in original_service_lines or []
        }
        coverage_by_line = coverage_by_line or {}

        for rec in service_lines_results or []:
            reference_id = rec.get("reference_id", "")
            source_line = by_reference_id.get(reference_id, {})
            submission = source_line.get("submission", {})
            remittance = source_line.get("remittance", {})

            diagnosis_codes = rec.get("recommended_icd10_codes") or [
                dx.get("code", "") for dx in (submission.get("diagnosisCodes") or [])
            ]
            diagnosis = [
                {"value": code, "type": "ICD-10", "description": ""}
                for code in diagnosis_codes
                if code
            ] or [{"value": "UNKNOWN", "type": "ICD-10", "description": ""}]

            billed_amount = float(submission.get("amountBilled") or 0.0)
            paid_amount = float(remittance.get("paidAmount") or 0.0)
            allowed_amount = float(remittance.get("allowedAmount") or 0.0)
            denied_amount = (
                billed_amount - paid_amount
                if remittance.get("status") == "denial"
                else 0.0
            )  # noqa: E501
            potential_amount = (
                (allowed_amount - paid_amount)
                if allowed_amount != 0.0
                else (billed_amount - paid_amount)
            )
            potential_amount = max(potential_amount, 0.0)

            adapted.append(
                {
                    "svc_line_id": reference_id,
                    "analysis": {
                        "instructions": rec.get("summary", ""),
                        "rationale": rec.get("reasoning", ""),
                    },
                    "created_at": timestamp,
                    "confidence_score": float(rec.get("confidence_score", 0.2)),
                    "diagnosis": diagnosis,
                    "payment": {
                        "allowed_amount": allowed_amount,
                        "billed_amount": billed_amount,
                        "denied_amount": denied_amount,
                        "paid_amount": paid_amount,
                        "potential_amount": potential_amount,
                    },
                    "procedure": {
                        "value": rec.get("recommended_procedure_code")
                        or (submission.get("procedureCode") or "")[:5],
                        "type": "CPT",
                        "description": submission.get("procedureDescription", ""),
                    },
                    "coverage": _to_legacy_coverage_shape(
                        coverage_line=coverage_by_line.get(reference_id),
                        rec=rec,
                    ),
                    "summary": rec.get("summary", ""),
                    "enhanced_recommendation": rec,
                }
            )
        return {"service_line_data": adapted}


def _to_legacy_coverage_shape(
    coverage_line: dict[str, Any] | Any | None,
    rec: dict[str, Any],
) -> dict[str, Any]:
    """Map enhanced coverage line into legacy Coverage model shape."""
    coverage_dict = (
        coverage_line.model_dump()
        if hasattr(coverage_line, "model_dump")
        else (coverage_line or {})
    )
    outcome = coverage_dict.get("coverage_outcome")
    reason = coverage_dict.get("coverage_reason")
    confidence = coverage_dict.get("confidence")
    diagnosis_codes = coverage_dict.get("diagnosis_codes") or []
    rec_icd10 = rec.get("recommended_icd10_codes") or []
    matched_dx = [dx for dx in rec_icd10 if dx in diagnosis_codes]

    if not outcome:
        return {
            "coverage_outcome": rec.get("action_path", "unclear"),
            "coverage_reason": rec.get("denial_root_cause", "unclear"),
            "policy_plan_id": None,
            "confidence": float(rec.get("confidence_score", 0.2)),
            "code_support": {
                "cpt_supported": False,
                "dx_supported_any": bool(rec_icd10),
                "matched_dx_codes": rec_icd10,
                "policy_icd10_count": 0,
                "dx_suggestions": [],
            },
        }

    return {
        "coverage_outcome": outcome,
        "coverage_reason": reason or "",
        "policy_plan_id": coverage_dict.get("selected_policy_id"),
        "confidence": float(confidence if confidence is not None else 0.4),
        "code_support": {
            "cpt_supported": outcome != "not_covered_by_medical_policy",
            "dx_supported_any": outcome == "meets_medical_policy",
            "matched_dx_codes": matched_dx,
            "policy_icd10_count": 0,
            "dx_suggestions": (
                rec_icd10 if outcome == "dx_not_supported_by_policy" else []
            ),
        },
    }

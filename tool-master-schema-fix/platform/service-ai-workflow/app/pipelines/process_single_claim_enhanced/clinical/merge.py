"""Merge helpers for enhanced clinical evidence.

This module owns the small merge component that combines the independent
clinical-evidence analyzer outputs into one normalized context object for the
rest of the enhanced single-claim pipeline.
"""

from __future__ import annotations

from typing import Any

from app.models.clinical_evidence_enhanced import (
    ClinicalEvidenceBundleEnhanced,
    MergedClinicalContextEnhanced,
)
from app.models.denial_enhanced import DenialEnhanced
from app.observability import described_component as component


@component
class MergeEnhancedEvidenceComponent:
    """Merges per-source enhanced evidence bundles."""

    @component.output_types(merged_context=MergedClinicalContextEnhanced)
    def run(
        self,
        hopi: ClinicalEvidenceBundleEnhanced | dict[str, Any],
        physical_exam: ClinicalEvidenceBundleEnhanced | dict[str, Any],
        dap: ClinicalEvidenceBundleEnhanced | dict[str, Any],
        orders: ClinicalEvidenceBundleEnhanced | dict[str, Any],
        clinical_notes: ClinicalEvidenceBundleEnhanced | dict[str, Any],
        denial: DenialEnhanced | dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        """Run the synchronous merge variant."""
        return self._merge(hopi, physical_exam, dap, orders, clinical_notes, denial)

    @component.output_types(merged_context=MergedClinicalContextEnhanced)
    async def run_async(
        self,
        hopi: ClinicalEvidenceBundleEnhanced | dict[str, Any],
        physical_exam: ClinicalEvidenceBundleEnhanced | dict[str, Any],
        dap: ClinicalEvidenceBundleEnhanced | dict[str, Any],
        orders: ClinicalEvidenceBundleEnhanced | dict[str, Any],
        clinical_notes: ClinicalEvidenceBundleEnhanced | dict[str, Any],
        denial: DenialEnhanced | dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        """Run the asynchronous merge variant."""
        return self._merge(hopi, physical_exam, dap, orders, clinical_notes, denial)

    @staticmethod
    def _merge(
        hopi: ClinicalEvidenceBundleEnhanced | dict[str, Any],
        physical_exam: ClinicalEvidenceBundleEnhanced | dict[str, Any],
        dap: ClinicalEvidenceBundleEnhanced | dict[str, Any],
        orders: ClinicalEvidenceBundleEnhanced | dict[str, Any],
        clinical_notes: ClinicalEvidenceBundleEnhanced | dict[str, Any],
        denial: DenialEnhanced | dict[str, Any] | None,
    ) -> dict[str, Any]:
        evidence = []
        sections = []
        sources = [
            ("## DIAGNOSIS / ASSESSMENT / PLAN (DAP)", dap),
            ("## PHYSICAL EXAM", physical_exam),
            ("## HISTORY OF PRESENT ILLNESS (HOPI)", hopi),
            ("## CLINICAL ORDERS", orders),
            ("## CLINICAL NOTES", clinical_notes),
        ]
        for header, bundle in sources:
            bundle_dict = (
                bundle.model_dump() if hasattr(bundle, "model_dump") else dict(bundle)
            )
            evidence.extend(bundle_dict.get("service_line_evidence", []))
            narrative = bundle_dict.get("narrative_summary") or bundle_dict.get(
                "analysis"
            )
            if narrative:
                sections.append(f"{header}\n{narrative}")

        denial_dict = denial.model_dump() if hasattr(denial, "model_dump") else denial
        claim_id = (denial_dict or {}).get("claim_id", "") if denial else ""
        merged = MergedClinicalContextEnhanced(
            claim_id=claim_id,
            overall_clinical_summary=(
                "\n\n".join(sections) if sections else "No clinical context available."
            ),
            service_line_evidence=evidence,
        )
        return {"merged_context": merged}

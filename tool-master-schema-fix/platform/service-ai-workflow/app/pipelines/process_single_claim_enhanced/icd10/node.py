"""Haystack node wrapper for deterministic ICD-10 analysis."""

from __future__ import annotations

from typing import Any

from app.observability import described_component as component
from app.pipelines.process_single_claim_enhanced.icd10.analyzer import ICD10Analyzer
from app.pipelines.process_single_claim_enhanced.icd10.models import ICD10AnalysisResult


@component
class ICD10AnalysisNode:
    """Analyze claim diagnosis codes against the active ICD-10 corpus."""

    def __init__(self, analyzer: ICD10Analyzer | None = None) -> None:
        """Initialize the deterministic analyzer used by the enhanced pipeline."""
        self._analyzer = analyzer or ICD10Analyzer()

    @component.output_types(icd10_analysis=ICD10AnalysisResult)
    def run(
        self,
        service_date: str,
        service_lines: list[dict[str, Any]],
    ) -> dict[str, Any]:
        """Sync variant is intentionally unsupported."""
        raise NotImplementedError(
            "ICD10AnalysisNode only supports async execution. Use run_async()."
        )

    @component.output_types(icd10_analysis=ICD10AnalysisResult)
    async def run_async(
        self,
        service_date: str,
        service_lines: list[dict[str, Any]],
    ) -> dict[str, Any]:
        """Run deterministic ICD-10 analysis for the claim."""
        return {
            "icd10_analysis": await self._analyzer.analyze_claim(
                service_date=service_date,
                service_lines=service_lines,
            )
        }

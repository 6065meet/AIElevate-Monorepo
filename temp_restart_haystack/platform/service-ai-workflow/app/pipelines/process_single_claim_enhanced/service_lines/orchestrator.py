"""Enhanced service-line orchestration component.

This module owns the concurrency boundary for per-line recommendation work. It
maps denied service lines to the shared service-line agent and collects the
normalized results without embedding the recommendation logic in the
orchestrator itself.
"""

import asyncio
from typing import Any

from app.core.config import settings
from app.models.coverage_enhanced import CoverageLineEnhanced, PolicyCatalogEnhanced
from app.models.denial_enhanced import DenialEnhanced
from app.observability import described_component as component
from app.pipelines.process_single_claim_enhanced.service_lines.agent import (  # noqa: E501
    ServiceLineAgentEnhancedNode,
)


@component
class ServiceLineProcessingOrchestratorEnhancedNode:
    """Processes all denied lines through enhanced recommendation pipeline."""

    def __init__(self) -> None:
        """Initialize shared enhanced service-line agent."""
        self._agent = ServiceLineAgentEnhancedNode()
        self._max_concurrency = max(1, settings.SERVICE_LINE_AGENT_MAX_CONCURRENCY)

    @component.output_types(service_lines_results=list[dict[str, Any]])
    def run(
        self,
        denial: DenialEnhanced | dict[str, Any],
        service_lines: list[dict[str, Any]],
        clinical_context: dict[str, Any] | Any,
        coverage_by_line: dict[str, CoverageLineEnhanced] | dict[str, Any],
        policy_catalog: PolicyCatalogEnhanced | dict[str, Any],
        temperature: float = 0.3,
    ) -> dict[str, Any]:
        """Run sync variant (unsupported)."""
        raise NotImplementedError(
            "ServiceLineProcessingOrchestratorEnhancedNode only supports async "
            "execution. Use run_async()."
        )

    @component.output_types(service_lines_results=list[dict[str, Any]])
    async def run_async(
        self,
        denial: DenialEnhanced | dict[str, Any],
        service_lines: list[dict[str, Any]],
        clinical_context: dict[str, Any] | Any,
        coverage_by_line: dict[str, CoverageLineEnhanced] | dict[str, Any],
        policy_catalog: PolicyCatalogEnhanced | dict[str, Any],
        temperature: float = 0.3,
    ) -> dict[str, Any]:
        """Run all denied lines and collect enhanced line recommendations."""
        denial_dict = denial.model_dump() if hasattr(denial, "model_dump") else denial
        denied_lines = denial_dict.get("denied_service_lines", [])
        if not denied_lines:
            return {"service_lines_results": []}

        semaphore = asyncio.Semaphore(self._max_concurrency)

        async def _run_line(denied_line: dict[str, Any]) -> dict[str, Any]:
            reference_id = denied_line.get("reference_id", "")
            coverage_line = coverage_by_line.get(reference_id, {})
            original_service_line = (
                _find_service_line(service_lines, reference_id) or {}
            )
            async with semaphore:
                return await self._agent.run_async(
                    denied_service_line=denied_line,
                    original_service_line=original_service_line,
                    clinical_context=clinical_context,
                    coverage_line=coverage_line,
                    policy_catalog=policy_catalog,
                    temperature=temperature,
                )

        results = await asyncio.gather(*[_run_line(line) for line in denied_lines])
        service_lines_results = []
        for result in results:
            rec = result["service_line_recommendation"]
            service_lines_results.append(_serialize_recommendation(rec))
        return {"service_lines_results": service_lines_results}


def _find_service_line(
    service_lines: list[dict[str, Any]],
    reference_id: str,
) -> dict[str, Any] | None:
    """Find source service line by submission reference ID."""
    for line in service_lines:
        if line.get("submission", {}).get("referenceId") == reference_id:
            return line
    return None


def _serialize_recommendation(rec: Any) -> dict[str, Any] | Any:
    """Serialize pydantic recommendations without breaking simple test doubles."""
    if not hasattr(rec, "model_dump"):
        return rec
    try:
        return rec.model_dump(mode="json")
    except TypeError:
        return rec.model_dump()

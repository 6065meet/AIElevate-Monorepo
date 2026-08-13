"""Enhanced service-line orchestration component.

This module owns the concurrency boundary for per-line recommendation work. It
maps denied service lines to the shared service-line agent and collects the
normalized results without embedding the recommendation logic in the
orchestrator itself.
"""

import asyncio
from datetime import UTC, datetime
from time import monotonic
from typing import Any

from haystack import tracing

from app.core.config import settings
from app.models.coverage_enhanced import CoverageLineEnhanced, PolicyCatalogEnhanced
from app.models.denial_enhanced import DenialEnhanced
from app.observability import described_component as component
from app.observability.context import (
    get_llm_metrics,
    reset_llm_metrics,
    restore_llm_metrics,
)
from app.observability.haystack_tracer import HaystackExecutionTracer
from app.pipelines.process_single_claim_enhanced.service_lines.agent import (  # noqa: E501
    ServiceLineAgentEnhancedNode,
)
from app.pipelines.process_single_claim_enhanced.service_lines.truepay_enrichment import (  # noqa: E501
    TruePayClaimEnrichment,
    build_truepay_claim_enrichment,
    build_truepay_line_enrichment,
)


@component
class ServiceLineProcessingOrchestratorEnhancedNode:
    """Processes all denied lines through enhanced recommendation pipeline."""

    def __init__(self) -> None:
        """Initialize shared enhanced service-line agent."""
        self._agent = ServiceLineAgentEnhancedNode()
        self._max_concurrency = max(1, settings.SERVICE_LINE_AGENT_MAX_CONCURRENCY)

    @component.output_types(
        service_lines_results=list[dict[str, Any]],
        claim_enrichment=dict[str, Any],
    )
    def run(
        self,
        denial: DenialEnhanced | dict[str, Any],
        service_lines: list[dict[str, Any]],
        clinical_context: dict[str, Any] | Any,
        coverage_by_line: dict[str, CoverageLineEnhanced] | dict[str, Any],
        policy_catalog: PolicyCatalogEnhanced | dict[str, Any],
        icd10_analysis: dict[str, Any] | Any,
        claim_id_nbr: str = "",
        service_date: str = "",
        organization_id: str = "",
        payer_id: str = "",
        temperature: float = 0.3,
    ) -> dict[str, Any]:
        """Run sync variant (unsupported)."""
        raise NotImplementedError(
            "ServiceLineProcessingOrchestratorEnhancedNode only supports async "
            "execution. Use run_async()."
        )

    @component.output_types(
        service_lines_results=list[dict[str, Any]],
        claim_enrichment=dict[str, Any],
    )
    async def run_async(
        self,
        denial: DenialEnhanced | dict[str, Any],
        service_lines: list[dict[str, Any]],
        clinical_context: dict[str, Any] | Any,
        coverage_by_line: dict[str, CoverageLineEnhanced] | dict[str, Any],
        policy_catalog: PolicyCatalogEnhanced | dict[str, Any],
        icd10_analysis: dict[str, Any] | Any,
        claim_id_nbr: str = "",
        service_date: str = "",
        organization_id: str = "",
        payer_id: str = "",
        temperature: float = 0.3,
    ) -> dict[str, Any]:
        """Run all denied lines and collect enhanced line recommendations."""
        denial_dict = denial.model_dump() if hasattr(denial, "model_dump") else denial
        denied_lines = denial_dict.get("denied_service_lines", [])
        if not denied_lines:
            return {"service_lines_results": []}

        claim_enrichment = await build_truepay_claim_enrichment(
            claim_id=claim_id_nbr,
            organization_id=organization_id,
            payer_external_id=payer_id,
            service_lines=service_lines,
            service_date=service_date,
        )

        semaphore = asyncio.Semaphore(self._max_concurrency)

        async def _run_line(denied_line: dict[str, Any]) -> dict[str, Any]:
            reference_id = denied_line.get("reference_id", "")
            coverage_line = coverage_by_line.get(reference_id, {})
            original_service_line = (
                _find_service_line(service_lines, reference_id) or {}
            )
            truepay_enrichment = build_truepay_line_enrichment(
                claim_enrichment=claim_enrichment,
                original_service_line=original_service_line,
            )
            async with semaphore:
                llm_metrics_token = reset_llm_metrics()
                started_at = datetime.now(UTC)
                started_monotonic = monotonic()
                status = "success"
                try:
                    return await self._agent.run_async(
                        denied_service_line=denied_line,
                        original_service_line=original_service_line,
                        clinical_context=clinical_context,
                        coverage_line=coverage_line,
                        policy_catalog=policy_catalog,
                        icd10_analysis=icd10_analysis,
                        truepay_enrichment=truepay_enrichment,
                        temperature=temperature,
                    )
                except Exception:
                    status = "failed"
                    raise
                finally:
                    llm_metrics = get_llm_metrics()
                    await _record_service_line_timing(
                        component_name="service_line_agent",
                        reference_id=reference_id,
                        started_at=started_at,
                        finished_at=datetime.now(UTC),
                        duration_ms=max(
                            0, int((monotonic() - started_monotonic) * 1000)
                        ),
                        status=status,
                        llm=bool(llm_metrics.get("llm_calls", 0)),
                        llm_calls=int(llm_metrics.get("llm_calls", 0)),
                        llm_retry_count=int(llm_metrics.get("retry_count", 0)),
                        llm_retry_wait_seconds=float(
                            llm_metrics.get("retry_wait_seconds", 0.0)
                        ),
                    )
                    restore_llm_metrics(llm_metrics_token)

        results = await asyncio.gather(*[_run_line(line) for line in denied_lines])
        service_lines_results = []
        for result in results:
            rec = result["service_line_recommendation"]
            service_lines_results.append(_serialize_recommendation(rec))
        return {
            "service_lines_results": service_lines_results,
            "claim_enrichment": _serialize_claim_enrichment(claim_enrichment),
        }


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


def _serialize_claim_enrichment(enrichment: TruePayClaimEnrichment) -> dict[str, Any]:
    """Serialize TruePayClaimEnrichment to a minimal dict for pipeline graph transport.

    Only includes fields consumed by ``FrontendTransformNode`` to populate
    ``contract_id``, ``contract_name``, and ``appeal_deadline``.

    Accepts either a :class:`TruePayClaimEnrichment` dataclass instance (the
    production path) or a plain ``dict`` (test doubles / mocks).
    """
    if isinstance(enrichment, dict):
        return {
            "contract": (
                enrichment.get("contract")
                if enrichment.get("has_matching_standard_charge")
                else None
            ),
            "payer": enrichment.get("payer"),
            "general_provisions_analysis": enrichment.get(
                "general_provisions_analysis"
            ),
        }
    return {
        "contract": (
            enrichment.contract if enrichment.has_matching_standard_charge else None
        ),
        "payer": enrichment.payer,
        "general_provisions_analysis": enrichment.general_provisions_analysis,
    }


async def _record_service_line_timing(
    *,
    component_name: str,
    reference_id: str,
    started_at: datetime,
    finished_at: datetime,
    duration_ms: int,
    status: str,
    llm: bool,
    llm_calls: int,
    llm_retry_count: int,
    llm_retry_wait_seconds: float,
) -> None:
    """Best-effort timing record for per-line service-line work."""
    tracer_instance = tracing.tracer.actual_tracer
    if not isinstance(tracer_instance, HaystackExecutionTracer):
        return
    context = HaystackExecutionTracer.get_context()
    if not context:
        return
    try:
        await tracer_instance.record_component_timing(
            context=context,
            component_name=component_name,
            timing_scope="service_line_internal",
            started_at=started_at,
            finished_at=finished_at,
            duration_ms=duration_ms,
            status=status,
            reference_id=reference_id or None,
            llm=llm,
            llm_calls=llm_calls,
            llm_retry_count=llm_retry_count,
            llm_retry_wait_seconds=llm_retry_wait_seconds,
        )
    except Exception:
        return

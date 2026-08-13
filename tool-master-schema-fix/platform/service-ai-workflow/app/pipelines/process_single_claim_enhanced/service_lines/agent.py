"""Enhanced service-line recommendation agent.

This module owns the per-service-line recommendation executor and Haystack
component for the enhanced single-claim flow. It coordinates prompt assembly,
tool-agent execution, and one repair pass for evidence-backed missing fields,
while delegating formatting, validation, and repair prompt construction to
smaller sibling modules.
"""

import json
from dataclasses import dataclass
from datetime import UTC, datetime
from time import monotonic
from typing import Any

from haystack import tracing
from haystack.utils import Secret
from library_ai_logging.logging_config import setup_logging

from app.components.llm.retry_chat_generator import RetryableChatGenerator
from app.components.llm.structured_chat import (
    build_json_schema_response_format,
)
from app.core.config import settings
from app.observability import described_component as component
from app.observability.context import get_llm_metrics
from app.observability.haystack_tracer import HaystackExecutionTracer
from app.pipelines.process_single_claim_enhanced.prompts.service_line_enhanced import (
    ServiceLineEnhancedPrompts,
)
from app.pipelines.process_single_claim_enhanced.prompts.structured_output import (
    build_repair_system_prompt,
)

from ..tools.finalization import (
    build_tool_call_payload_error,
    is_tool_call_payload,
    parse_model_json,
)
from ..tools.runner import ToolAgentRunner
from .formatting import (
    build_denial_info,
    format_clinical_context,
    format_icd10_analysis,
    format_original_line_info,
    format_truepay_enrichment,
)
from .models import ServiceLineRecommendationEnhanced
from .repair import build_repair_prompt
from .toolset import build_service_line_toolset
from .validation import (
    missing_recommendation_fields,
    validate_final_recommendation,
)

logger = setup_logging()


@dataclass
class ServiceLineRepairTelemetry:
    """Telemetry captured from the repair pass."""

    recommendation: ServiceLineRecommendationEnhanced
    attempted: bool
    succeeded: bool
    missing_fields_count: int


class ServiceLineAgentExecutor:
    """Reusable executor for service-line tool reasoning and final structured output."""

    def __init__(self) -> None:
        """Initialize shared chat-completions client and prompt set."""
        self.prompts = ServiceLineEnhancedPrompts()
        self.generator = RetryableChatGenerator(
            model=settings.GPT_MODEL_NAME or "inclusionAI/Qwen3-32B-AWorld",
            api_key=Secret.from_token(settings.CHAT_OPENAI_API_KEY or "not-used"),
            api_base_url=settings.LLM_SERVICE_URL,
            max_retries=3,
            wait_start=settings.LLM_RETRY_WAIT_START,
            wait_multiplier=settings.LLM_RETRY_WAIT_MULTIPLIER,
            max_wait=settings.LLM_RETRY_MAX_WAIT,
        )
        self.max_iterations = 5
        self.max_tokens = 32000
        self.runner = ToolAgentRunner(
            generator=self.generator,
            max_iterations=self.max_iterations,
            max_tokens=self.max_tokens,
        )

    async def run_async(
        self,
        denied_service_line: dict[str, Any],
        original_service_line: dict[str, Any],
        clinical_context: dict[str, Any],
        coverage_line: dict[str, Any],
        policy_catalog: dict[str, Any],
        icd10_analysis: dict[str, Any],
        truepay_enrichment: dict[str, Any] | None = None,
        temperature: float = 0.3,
    ) -> ServiceLineRecommendationEnhanced:
        """Run one service-line recommendation loop to a structured result."""
        reference_id = denied_service_line.get("reference_id", "")
        logger.info(
            "Starting service-line agent for line %s with denial_root_cause=%s, "
            "coverage_outcome=%s, policy_entries=%s",
            reference_id,
            denied_service_line.get("denial_root_cause"),
            coverage_line.get("coverage_outcome"),
            len((policy_catalog or {}).get("entries") or []),
        )
        runtime_tools = self._build_runtime_tools(
            denied_service_line=denied_service_line,
            coverage_line=coverage_line,
            policy_catalog=policy_catalog,
            reference_id=reference_id,
        )
        truepay_contract_context = format_truepay_enrichment(truepay_enrichment)
        user_prompt = self.prompts.user_template.format(
            denial_info=build_denial_info(denied_service_line),
            denied_service_line=json.dumps(denied_service_line, ensure_ascii=False),
            original_service_line=format_original_line_info(original_service_line),
            clinical_context=format_clinical_context(clinical_context),
            icd10_analysis=format_icd10_analysis(
                icd10_analysis=icd10_analysis,
                original_line=original_service_line,
            ),
            policy_eval=json.dumps(coverage_line, ensure_ascii=False),
            policy_available=("Yes" if (policy_catalog or {}).get("entries") else "No"),
            truepay_contract_context=truepay_contract_context,
        )
        runner_started_at = datetime.now(UTC)
        runner_started_monotonic = monotonic()
        runner_llm_before = get_llm_metrics()
        run_result = None
        runner_status = "success"
        try:
            run_result = await self.runner.run(
                context_label=f"service_line:{reference_id or '<unknown>'}",
                system_prompt=self.prompts.system,
                user_prompt=user_prompt,
                tools=runtime_tools,
                output_model=ServiceLineRecommendationEnhanced,
                temperature=temperature,
                inject_fields={"reference_id": reference_id},
                payload_validator=lambda payload: validate_final_recommendation(
                    payload,
                    reference_id=reference_id,
                    denied_service_line=denied_service_line,
                    original_service_line=original_service_line,
                    icd10_analysis=icd10_analysis,
                ),
            )
        except Exception:
            runner_status = "failed"
            raise
        finally:
            runner_finished_at = datetime.now(UTC)
            runner_llm_after = get_llm_metrics()
            await _record_service_line_subcomponent_timing(
                component_name="service_line_agent.tool_runner",
                reference_id=reference_id,
                started_at=runner_started_at,
                finished_at=runner_finished_at,
                duration_ms=max(
                    0, int((monotonic() - runner_started_monotonic) * 1000)
                ),
                status=runner_status,
                llm_before=runner_llm_before,
                llm_after=runner_llm_after,
                extra_fields=(
                    {
                        "iterations": run_result.iterations,
                        "tool_calls_made_count": run_result.tool_calls_made_count,
                        "tool_calls_executed_count": (
                            run_result.tool_calls_executed_count
                        ),
                        "tool_calls_cached_count": run_result.tool_calls_cached_count,
                        "tool_names_used": run_result.tool_names_used,
                        "finalization_attempts": run_result.finalization_attempts,
                        "finalization_duration_ms": run_result.finalization_duration_ms,
                    }
                    if run_result is not None
                    else {}
                ),
            )
        validation_started_at = datetime.now(UTC)
        validation_started_monotonic = monotonic()
        validation_llm_before = get_llm_metrics()
        validation_status = "success"
        try:
            finalized = validate_final_recommendation(
                run_result.parsed,
                reference_id=reference_id,
                denied_service_line=denied_service_line,
                original_service_line=original_service_line,
                icd10_analysis=icd10_analysis,
            )
        except Exception:
            validation_status = "failed"
            raise
        finally:
            await _record_service_line_subcomponent_timing(
                component_name="service_line_agent.final_validation",
                reference_id=reference_id,
                started_at=validation_started_at,
                finished_at=datetime.now(UTC),
                duration_ms=max(
                    0, int((monotonic() - validation_started_monotonic) * 1000)
                ),
                status=validation_status,
                llm_before=validation_llm_before,
                llm_after=get_llm_metrics(),
                extra_fields={},
            )
        repair_started_at = datetime.now(UTC)
        repair_started_monotonic = monotonic()
        repair_llm_before = get_llm_metrics()
        repair_result = None
        repair_status = "success"
        try:
            repair_result = await self._repair_missing_fields_if_needed(
                context_label=f"service_line:{reference_id or '<unknown>'}",
                finalized=finalized,
                denied_service_line=denied_service_line,
                original_service_line=original_service_line,
                clinical_context=clinical_context,
                coverage_line=coverage_line,
                icd10_analysis=icd10_analysis,
                run_result=run_result,
                temperature=temperature,
            )
            if repair_result.attempted and not repair_result.succeeded:
                repair_status = "failed"
        except Exception:
            repair_status = "failed"
            raise
        finally:
            await _record_service_line_subcomponent_timing(
                component_name="service_line_agent.repair_missing_fields_if_needed",
                reference_id=reference_id,
                started_at=repair_started_at,
                finished_at=datetime.now(UTC),
                duration_ms=max(
                    0, int((monotonic() - repair_started_monotonic) * 1000)
                ),
                status=repair_status,
                llm_before=repair_llm_before,
                llm_after=get_llm_metrics(),
                extra_fields={
                    "repair_attempted": (
                        repair_result.attempted if repair_result is not None else False
                    ),
                    "repair_succeeded": (
                        repair_result.succeeded if repair_result is not None else False
                    ),
                    "repair_missing_fields_count": (
                        repair_result.missing_fields_count
                        if repair_result is not None
                        else 0
                    ),
                },
            )
        finalized = repair_result.recommendation
        logger.info(
            "Line %s finalized after %s iteration(s) with action_path=%s "
            "denial_root_cause=%s confidence=%.3f",
            reference_id,
            run_result.iterations,
            finalized.action_path,
            finalized.denial_root_cause,
            finalized.confidence_score,
        )
        return finalized

    def _build_runtime_tools(
        self,
        denied_service_line: dict[str, Any],
        coverage_line: dict[str, Any],
        policy_catalog: dict[str, Any],
        reference_id: str,
    ) -> list[Any]:
        """Build line-scoped runtime tools."""
        coverage_by_line = {}
        if reference_id:
            coverage_by_line[reference_id] = coverage_line
        service_tools, _ = build_service_line_toolset(
            policy_catalog=policy_catalog or {},
            coverage_by_line=coverage_by_line,
        )
        return service_tools

    async def _repair_missing_fields_if_needed(
        self,
        *,
        context_label: str,
        finalized: ServiceLineRecommendationEnhanced,
        denied_service_line: dict[str, Any],
        original_service_line: dict[str, Any],
        clinical_context: dict[str, Any],
        coverage_line: dict[str, Any],
        icd10_analysis: dict[str, Any],
        run_result: Any,
        temperature: float,
    ) -> ServiceLineRepairTelemetry:
        """Retry final structured output once for evidence-backed missing fields."""
        missing_fields = missing_recommendation_fields(
            recommendation=finalized,
            denied_service_line=denied_service_line,
            clinical_context=clinical_context,
            coverage_line=coverage_line,
            tool_calls_made=run_result.tool_calls_made,
        )
        if not missing_fields:
            return ServiceLineRepairTelemetry(
                recommendation=finalized,
                attempted=False,
                succeeded=True,
                missing_fields_count=0,
            )

        logger.info(
            "[%s] Re-requesting final structured output to fill missing fields: %s",
            context_label,
            missing_fields,
        )
        try:
            response = await self.generator.run_chat_completions_async(
                messages=[
                    {"role": "system", "content": build_repair_system_prompt()},
                    {
                        "role": "user",
                        "content": build_repair_prompt(
                            recommendation=finalized,
                            missing_fields=missing_fields,
                            denied_service_line=denied_service_line,
                            clinical_context=clinical_context,
                            coverage_line=coverage_line,
                            tool_calls_made=run_result.tool_calls_made,
                        ),
                    },
                ],
                tools=[],
                tool_choice="none",
                response_format=build_json_schema_response_format(
                    ServiceLineRecommendationEnhanced
                ),
                temperature=temperature,
                max_tokens=self.max_tokens,
            )
            repaired_raw = response.choices[0].message.content or ""
            repaired_payload = parse_model_json(repaired_raw)
            if is_tool_call_payload(repaired_payload):
                raise build_tool_call_payload_error(repaired_payload)
            repaired = validate_final_recommendation(
                repaired_payload,
                reference_id=finalized.reference_id,
                denied_service_line=denied_service_line,
                original_service_line=original_service_line,
                icd10_analysis=icd10_analysis,
            )
            return ServiceLineRepairTelemetry(
                recommendation=repaired,
                attempted=True,
                succeeded=True,
                missing_fields_count=len(missing_fields),
            )
        except Exception as exc:  # noqa: BLE001
            logger.warning(
                "[%s] Repair pass failed; keeping original finalized output. "
                "Missing fields=%s error=%r",
                context_label,
                missing_fields,
                exc,
            )
            return ServiceLineRepairTelemetry(
                recommendation=finalized,
                attempted=True,
                succeeded=False,
                missing_fields_count=len(missing_fields),
            )


@component
class ServiceLineAgentEnhancedNode:
    """Generates rich per-line recommendations with tool-calling support."""

    def __init__(self) -> None:
        """Initialize the shared service-line agent executor."""
        self._executor = ServiceLineAgentExecutor()

    @component.output_types(
        service_line_recommendation=ServiceLineRecommendationEnhanced
    )
    def run(
        self,
        denied_service_line: dict[str, Any],
        original_service_line: dict[str, Any],
        clinical_context: dict[str, Any] | Any,
        coverage_line: dict[str, Any] | Any,
        policy_catalog: dict[str, Any] | Any,
        icd10_analysis: dict[str, Any] | Any,
        truepay_enrichment: dict[str, Any] | Any | None = None,
        temperature: float = 0.3,
    ) -> dict[str, Any]:
        """Run sync variant (unsupported)."""
        raise NotImplementedError(
            "ServiceLineAgentEnhancedNode only supports async execution. "
            "Use run_async()."
        )

    @component.output_types(
        service_line_recommendation=ServiceLineRecommendationEnhanced
    )
    async def run_async(
        self,
        denied_service_line: dict[str, Any],
        original_service_line: dict[str, Any],
        clinical_context: dict[str, Any] | Any,
        coverage_line: dict[str, Any] | Any,
        policy_catalog: dict[str, Any] | Any,
        icd10_analysis: dict[str, Any] | Any,
        truepay_enrichment: dict[str, Any] | Any | None = None,
        temperature: float = 0.3,
    ) -> dict[str, Any]:
        """Generate one enhanced recommendation with tool-calling support."""
        clinical_context_dict = (
            clinical_context.model_dump()
            if hasattr(clinical_context, "model_dump")
            else clinical_context
        )
        coverage_line_dict = (
            coverage_line.model_dump()
            if hasattr(coverage_line, "model_dump")
            else coverage_line
        )
        policy_catalog_dict = (
            policy_catalog.model_dump()
            if hasattr(policy_catalog, "model_dump")
            else policy_catalog
        )
        icd10_analysis_dict = (
            icd10_analysis.model_dump()
            if hasattr(icd10_analysis, "model_dump")
            else icd10_analysis
        )
        truepay_enrichment_dict = (
            truepay_enrichment.model_dump()
            if hasattr(truepay_enrichment, "model_dump")
            else truepay_enrichment
        )
        recommendation = await self._executor.run_async(
            denied_service_line=denied_service_line,
            original_service_line=original_service_line,
            clinical_context=clinical_context_dict or {},
            coverage_line=coverage_line_dict or {},
            policy_catalog=policy_catalog_dict or {},
            icd10_analysis=icd10_analysis_dict or {},
            truepay_enrichment=truepay_enrichment_dict or {},
            temperature=temperature,
        )
        return {"service_line_recommendation": recommendation}


def _llm_metrics_delta(
    before: dict[str, float | int],
    after: dict[str, float | int],
) -> dict[str, float | int]:
    """Return non-negative LLM metrics delta between two snapshots."""
    return {
        "llm_calls": max(
            0, int(after.get("llm_calls", 0)) - int(before.get("llm_calls", 0))
        ),
        "retry_count": max(
            0,
            int(after.get("retry_count", 0)) - int(before.get("retry_count", 0)),
        ),
        "retry_wait_seconds": max(
            0.0,
            float(after.get("retry_wait_seconds", 0.0))
            - float(before.get("retry_wait_seconds", 0.0)),
        ),
    }


async def _record_service_line_subcomponent_timing(
    *,
    component_name: str,
    reference_id: str,
    started_at: datetime,
    finished_at: datetime,
    duration_ms: int,
    status: str,
    llm_before: dict[str, float | int],
    llm_after: dict[str, float | int],
    extra_fields: dict[str, Any],
) -> None:
    """Best-effort timing record for service-line subcomponents."""
    tracer_instance = tracing.tracer.actual_tracer
    if not isinstance(tracer_instance, HaystackExecutionTracer):
        return
    context = HaystackExecutionTracer.get_context()
    if not context:
        return
    llm_delta = _llm_metrics_delta(llm_before, llm_after)
    try:
        await tracer_instance.record_component_timing(
            context=context,
            component_name=component_name,
            timing_scope="service_line_subcomponent",
            started_at=started_at,
            finished_at=finished_at,
            duration_ms=duration_ms,
            status=status,
            reference_id=reference_id or None,
            llm=bool(llm_delta["llm_calls"]),
            llm_calls=int(llm_delta["llm_calls"]),
            llm_retry_count=int(llm_delta["retry_count"]),
            llm_retry_wait_seconds=float(llm_delta["retry_wait_seconds"]),
            extra_fields=extra_fields,
        )
    except Exception:
        return

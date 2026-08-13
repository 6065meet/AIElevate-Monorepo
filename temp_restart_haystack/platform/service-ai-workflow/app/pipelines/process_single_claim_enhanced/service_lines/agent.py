"""Enhanced service-line recommendation agent.

This module owns the per-service-line recommendation executor and Haystack
component for the enhanced single-claim flow. It coordinates prompt assembly,
tool-agent execution, and one repair pass for evidence-backed missing fields,
while delegating formatting, validation, and repair prompt construction to
smaller sibling modules.
"""

import json
from typing import Any

from haystack.utils import Secret
from library_ai_logging.logging_config import setup_logging

from app.components.llm.retry_chat_generator import RetryableChatGenerator
from app.components.llm.structured_chat import (
    build_json_schema_response_format,
)
from app.core.config import settings
from app.observability import described_component as component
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
    format_original_line_info,
)
from .models import ServiceLineRecommendationEnhanced
from .repair import build_repair_prompt
from .toolset import build_service_line_toolset
from .validation import (
    missing_recommendation_fields,
    validate_final_recommendation,
)

logger = setup_logging()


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
        user_prompt = self.prompts.user_template.format(
            denial_info=build_denial_info(denied_service_line),
            denied_service_line=json.dumps(denied_service_line, ensure_ascii=False),
            original_service_line=format_original_line_info(original_service_line),
            clinical_context=format_clinical_context(clinical_context),
            policy_eval=json.dumps(coverage_line, ensure_ascii=False),
            policy_available=("Yes" if (policy_catalog or {}).get("entries") else "No"),
        )
        run_result = await self.runner.run(
            context_label=f"service_line:{reference_id or '<unknown>'}",
            system_prompt=self.prompts.system,
            user_prompt=user_prompt,
            tools=runtime_tools,
            output_model=ServiceLineRecommendationEnhanced,
            temperature=temperature,
            inject_fields={"reference_id": reference_id},
        )
        finalized = ServiceLineRecommendationEnhanced.model_validate(run_result.parsed)
        finalized = await self._repair_missing_fields_if_needed(
            context_label=f"service_line:{reference_id or '<unknown>'}",
            finalized=finalized,
            denied_service_line=denied_service_line,
            clinical_context=clinical_context,
            coverage_line=coverage_line,
            run_result=run_result,
            temperature=temperature,
        )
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
        clinical_context: dict[str, Any],
        coverage_line: dict[str, Any],
        run_result: Any,
        temperature: float,
    ) -> ServiceLineRecommendationEnhanced:
        """Retry final structured output once for evidence-backed missing fields."""
        missing_fields = missing_recommendation_fields(
            recommendation=finalized,
            denied_service_line=denied_service_line,
            clinical_context=clinical_context,
            coverage_line=coverage_line,
            tool_calls_made=run_result.tool_calls_made,
        )
        if not missing_fields:
            return finalized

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
            )
            return repaired
        except Exception as exc:  # noqa: BLE001
            logger.warning(
                "[%s] Repair pass failed; keeping original finalized output. "
                "Missing fields=%s error=%r",
                context_label,
                missing_fields,
                exc,
            )
            return finalized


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
        recommendation = await self._executor.run_async(
            denied_service_line=denied_service_line,
            original_service_line=original_service_line,
            clinical_context=clinical_context_dict or {},
            coverage_line=coverage_line_dict or {},
            policy_catalog=policy_catalog_dict or {},
            temperature=temperature,
        )
        return {"service_line_recommendation": recommendation}

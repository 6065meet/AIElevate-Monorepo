"""Policy-text verification helpers for enhanced coverage analysis.

This module owns the verification sub-agent that inspects selected policy text
with tools and returns a structured adjustment to the deterministic coverage
screening result.
"""

from __future__ import annotations

import json
from datetime import UTC, datetime
from time import monotonic
from typing import Annotated, Any, Literal

from haystack.tools import tool as tool_decorator
from haystack.utils import Secret
from pydantic import BaseModel, ConfigDict, Field, StringConstraints

from app.components.llm.retry_chat_generator import RetryableChatGenerator
from app.core.config import settings
from app.pipelines.process_single_claim_enhanced.bm25_retriever import (
    PolicyBM25Retriever,
)

from ..prompts.coverage_analysis_enhanced import (
    CoverageVerificationEnhancedPrompts,
)
from ..tools.runner import ToolAgentRunner
from .telemetry import (
    llm_metrics_snapshot,
    record_coverage_subcomponent_timing,
)
from .transforms import build_denial_context


class CoverageVerificationOutput(BaseModel):
    """Structured coverage-text verification output."""

    model_config = ConfigDict(extra="forbid")
    reasoning: Annotated[
        str,
        StringConstraints(strip_whitespace=True, min_length=1, max_length=700),
    ] = Field(...)
    policy_evidence: list[
        Annotated[
            str,
            StringConstraints(strip_whitespace=True, min_length=1, max_length=280),
        ]
    ] = Field(default_factory=list, max_length=5)
    supported_by_policy_text: bool = Field(...)
    adjusted_outcome: (
        Literal[
            "not_covered_by_medical_policy",
            "meets_medical_policy",
            "dx_not_supported_by_policy",
            "uncertain",
        ]
        | None
    ) = Field(default=None)
    adjusted_confidence: float | None = Field(default=None, ge=0.0, le=1.0)


class CoverageVerificationExecutor:
    """Reusable executor for policy-text verification with shared runner."""

    def __init__(self) -> None:
        """Initialize shared generator, prompts, and tool runner."""
        self.prompts = CoverageVerificationEnhancedPrompts()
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
        self.max_tokens = 1200
        self.runner = ToolAgentRunner(
            generator=self.generator,
            max_iterations=self.max_iterations,
            max_tokens=self.max_tokens,
        )

    async def run_async(
        self,
        denied_line: dict[str, Any],
        normalized_line: dict[str, Any],
        selected_policy: dict[str, Any],
        policy_text: str,
        pre_screen: dict[str, Any],
        temperature: float = 0.0,
    ) -> CoverageVerificationOutput:
        """Run policy-text verification and request a structured final result."""
        runtime_tools = self._build_runtime_tools(
            normalized_line=normalized_line,
            selected_policy=selected_policy,
            policy_text=policy_text,
        )
        procedure_code = (normalized_line.get("cpt") or "").upper()
        diagnosis_codes = [
            d.get("code", "").upper() for d in normalized_line.get("diagnosis", [])
        ]
        prescreen_result = json.dumps(pre_screen, ensure_ascii=False)
        user_prompt = self.prompts.user_template.format(
            policy_name=selected_policy.get("name")
            or selected_policy.get("policy_name")
            or "N/A",
            policy_plan_id=selected_policy.get("plan_policy_id")
            or selected_policy.get("id")
            or "N/A",
            date_effective=selected_policy.get("date_effective")
            or selected_policy.get("effective_date")
            or "N/A",
            date_expiration=selected_policy.get("date_expiration")
            or selected_policy.get("termination_date")
            or "open",
            procedure_code=procedure_code,
            diagnosis_codes=", ".join(diagnosis_codes) if diagnosis_codes else "none",
            denial_context=build_denial_context(denied_line),
            prescreen_result=prescreen_result,
        )
        reference_id = denied_line.get("reference_id") or ""
        verification_started_at = datetime.now(UTC)
        verification_started_monotonic = monotonic()
        verification_llm_before = llm_metrics_snapshot()
        run_result = None
        verification_status = "success"
        try:
            run_result = await self.runner.run(
                context_label=(f"coverage_verification:{reference_id or '<unknown>'}"),
                system_prompt=self.prompts.system,
                user_prompt=user_prompt,
                tools=runtime_tools,
                output_model=CoverageVerificationOutput,
                temperature=temperature,
            )
        except Exception:
            verification_status = "failed"
            raise
        finally:
            await record_coverage_subcomponent_timing(
                component_name="coverage_analysis.policy_text_verification",
                reference_id=reference_id,
                started_at=verification_started_at,
                finished_at=datetime.now(UTC),
                duration_ms=max(
                    0, int((monotonic() - verification_started_monotonic) * 1000)
                ),
                status=verification_status,
                llm_before=verification_llm_before,
                llm_after=llm_metrics_snapshot(),
                extra_fields=(
                    {
                        "selected_policy_id": selected_policy.get("id")
                        or selected_policy.get("policy_id"),
                        "policy_text_length": len(policy_text or ""),
                        "tool_calls_made_count": run_result.tool_calls_made_count,
                        "tool_calls_executed_count": (
                            run_result.tool_calls_executed_count
                        ),
                        "tool_calls_cached_count": run_result.tool_calls_cached_count,
                        "tool_names_used": run_result.tool_names_used,
                        "finalization_attempts": run_result.finalization_attempts,
                        "finalization_duration_ms": run_result.finalization_duration_ms,
                        "iterations": run_result.iterations,
                    }
                    if run_result is not None
                    else {
                        "selected_policy_id": selected_policy.get("id")
                        or selected_policy.get("policy_id"),
                        "policy_text_length": len(policy_text or ""),
                    }
                ),
            )
        return CoverageVerificationOutput.model_validate(run_result.parsed)

    def _build_runtime_tools(
        self,
        normalized_line: dict[str, Any],
        selected_policy: dict[str, Any],
        policy_text: str,
    ) -> list[Any]:
        policy_bm25 = PolicyBM25Retriever(policy_text)
        hcpcs_codes = [c.upper() for c in (selected_policy.get("hcpcs_codes") or [])]
        icd10_codes = [c.upper() for c in (selected_policy.get("icd10_cm_codes") or [])]

        @tool_decorator
        def search_policy_text(query: str, top_k: int = 5) -> str:
            hits = policy_bm25.search(query, top_k=top_k)
            if not hits or max((h.score for h in hits), default=0.0) == 0.0:
                return json.dumps(
                    {
                        "results": [],
                        "message": (
                            "No policy passages matched this query (BM25 score = "
                            "0.0). Proceed to check_code_coverage."
                        ),
                    }
                )
            return json.dumps(
                {
                    "results": [
                        {
                            "rank": h.rank,
                            "score": round(h.score, 3),
                            "section": h.section_path,
                            "text": h.content,
                        }
                        for h in hits
                    ]
                },
                ensure_ascii=False,
            )

        @tool_decorator
        def check_code_coverage(procedure_code: str, diagnosis_codes: list[str]) -> str:
            cpt = (procedure_code or "").strip().upper()
            dx = [str(d).strip().upper() for d in diagnosis_codes or []]
            cpt_in_policy = cpt in hcpcs_codes
            matched_dx = [code for code in dx if code in icd10_codes]
            unmatched_dx = [code for code in dx if code not in icd10_codes]
            if cpt_in_policy and matched_dx:
                outcome = "meets_medical_policy"
                reason = (
                    f"CPT {cpt} found; {len(matched_dx)} diagnosis code(s) matched."
                )
            elif cpt_in_policy:
                outcome = "dx_not_supported_by_policy"
                reason = (
                    f"CPT {cpt} found, but no submitted diagnosis codes matched "
                    f"{len(icd10_codes)} policy ICD-10 codes."
                )
            else:
                outcome = "not_covered_by_medical_policy"
                reason = f"CPT {cpt} not found in policy HCPCS list."
            return json.dumps(
                {
                    "procedure_code": cpt,
                    "cpt_in_policy": cpt_in_policy,
                    "dx_in_policy": bool(matched_dx),
                    "matched_dx": matched_dx,
                    "unmatched_dx": unmatched_dx,
                    "coverage_outcome": outcome,
                    "coverage_reason": reason,
                },
                ensure_ascii=False,
            )

        return [search_policy_text, check_code_coverage]

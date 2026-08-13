"""Policy-selection helpers for enhanced coverage analysis.

Selection operates on the upstream-shortlisted candidate set after those
candidates have been rehydrated with structured PolicyBot details. The goal is
to choose the best-fit policy from the upstream shortlist, not to rediscover
candidate policies from payer/plan context.
"""

from __future__ import annotations

from typing import Any

from haystack.dataclasses import ChatMessage
from library_ai_logging.logging_config import setup_logging
from pydantic import BaseModel, ConfigDict, Field

from app.components.llm.structured_chat import run_pydantic_chat_async

from ..prompts.coverage_analysis_enhanced import (
    PolicySelectionEnhancedPrompts,
)
from .transforms import build_denial_context, build_policy_summary

logger = setup_logging()


class PolicySelectionOutput(BaseModel):
    """Structured policy-selection output."""

    model_config = ConfigDict(extra="forbid")
    selected_policy_id: str = Field(...)
    rationale: str = Field(...)


async def select_policy(
    *,
    generator: Any,
    prompts: PolicySelectionEnhancedPrompts,
    max_tokens: int,
    denied_line: dict[str, Any],
    policies: list[dict[str, Any]],
    normalized_line: dict[str, Any],
    service_date: str | None,
    temperature: float,
) -> tuple[dict[str, Any], str, str]:
    """Select a policy from the resolved upstream shortlist.

    Fast paths:
    - no candidates: return empty selection
    - one candidate: choose it directly

    Otherwise, ask the LLM to rank the resolved shortlist using denial context,
    service date, and the compact policy summary.
    """
    cpt = (normalized_line.get("cpt") or "").upper()
    candidates = list(policies)
    if not candidates:
        return ({}, f"No candidate policy found for CPT {cpt}.", "no_candidates")
    if len(candidates) == 1:
        name = candidates[0].get("name") or candidates[0].get("policy_name") or ""
        return (
            candidates[0],
            f"Single candidate policy selected: {name}",
            "single_candidate",
        )

    policies_summary = build_policy_summary(candidates, normalized_line)
    user_prompt = prompts.user_template.format(
        procedure_code=cpt or "unknown",
        diagnosis_codes=", ".join(
            [d.get("code", "") for d in normalized_line.get("diagnosis", [])]
        )
        or "none",
        date_of_service=service_date or "unknown",
        denial_context=build_denial_context(denied_line),
        policies_summary=policies_summary,
    )
    messages = [
        ChatMessage.from_system(prompts.system),
        ChatMessage.from_user(user_prompt),
    ]
    try:
        selection = await run_pydantic_chat_async(
            generator=generator,
            messages=messages,
            output_model=PolicySelectionOutput,
            temperature=temperature,
            max_tokens=max_tokens,
        )
        selected = next(
            (
                p
                for p in candidates
                if (p.get("id") or p.get("policy_id")) == selection.selected_policy_id
            ),
            None,
        )
        if selected:
            return selected, selection.rationale, "llm_selected"
    except Exception as e:
        logger.warning(
            "Policy selection LLM failed for CPT=%s; "
            "falling back to first candidate. Error: %s",
            cpt,
            e,
        )

    fallback = candidates[0]
    fallback_name = fallback.get("name") or fallback.get("policy_name") or ""
    return (
        fallback,
        f"Fallback to first candidate policy: {fallback_name}",
        "fallback_first_candidate",
    )

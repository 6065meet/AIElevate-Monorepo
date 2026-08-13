"""Shared helpers for clinical evidence analyzer nodes.

These helpers centralize the denial serialization and structured LLM execution
shared by the HOPI, physical exam, DAP, and orders analyzers. Keeping the
common logic here avoids four nearly identical run paths and limits each agent
module to prompt wiring plus its local input field validation.
"""

import json
from typing import Any

from haystack.components.builders import PromptBuilder
from haystack.dataclasses import ChatMessage

from app.components.llm.thinking_budget_generator import TwoStepToolThinkGenerator
from app.models.clinical_evidence import ClinicalEvidenceBundle


def _serialize_denied_lines(denial: Any) -> str:
    """Serialize denied service lines from a Denial object or dict."""
    denied_lines = getattr(denial, "denied_service_lines", None)
    if denied_lines is None and isinstance(denial, dict):
        denied_lines = denial.get("denied_service_lines", [])
    if denied_lines is None:
        denied_lines = []

    try:
        return json.dumps(
            [
                (
                    service_line.model_dump()
                    if hasattr(service_line, "model_dump")
                    else service_line
                )
                for service_line in denied_lines
            ],
            ensure_ascii=False,
        )
    except TypeError:
        return "[]"


def _extract_denial_field(denial: Any, field: str, default: str = "") -> str:
    """Extract a field from a typed denial object or dict."""
    value = getattr(denial, field, None)
    if value is None and isinstance(denial, dict):
        value = denial.get(field)
    return value or default


def _validate_common_inputs(
    *,
    service_date: str | None,
    field_name: str,
    field_value: str | None,
    denial: Any,
) -> None:
    """Validate required analyzer inputs before invoking the LLM."""
    if service_date is None:
        raise ValueError("service_date cannot be None")
    if field_value is None:
        raise ValueError(f"{field_name} cannot be None")
    if not denial:
        raise ValueError("denial cannot be empty")


async def _run_clinical_evidence_analysis(
    *,
    llm_generator: TwoStepToolThinkGenerator,
    prompt_builder: PromptBuilder,
    system_prompt: str,
    service_date: str,
    denial: Any,
    content_field_name: str,
    content_value: str,
    source: str,
    think_budget: int,
    temperature: float,
    empty_result_message: str,
    failure_prefix: str,
) -> dict[str, ClinicalEvidenceBundle]:
    """Run a shared structured clinical-evidence prompt and normalize output."""
    claim_id = _extract_denial_field(denial, "claim_id")
    denied_lines_json = _serialize_denied_lines(denial)
    claims_info = _extract_denial_field(denial, "claims_info")

    user_prompt = prompt_builder.run(
        claim_id=claim_id,
        service_date=service_date,
        claims_info=claims_info,
        denied_lines_json=denied_lines_json,
        **{content_field_name: content_value},
    )

    messages = [
        ChatMessage.from_system(system_prompt),
        ChatMessage.from_user(user_prompt["prompt"]),
    ]

    try:
        result = await llm_generator.run_async(
            messages=messages,
            schema=ClinicalEvidenceBundle.model_json_schema(),
            think_budget=think_budget,
            temperature=temperature,
        )

        parsed_result = result.get("parsed_result")
        if not parsed_result:
            raise RuntimeError(empty_result_message)

        if isinstance(parsed_result, dict):
            parsed_result["claim_id"] = claim_id
            parsed_result["source"] = source
            evidence = ClinicalEvidenceBundle(**parsed_result)
        else:
            evidence = parsed_result

        return {"clinical_evidence": evidence}
    except Exception as exc:
        raise RuntimeError(f"{failure_prefix} for claim {claim_id}: {exc}") from exc

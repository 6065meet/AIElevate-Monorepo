"""Repair-prompt helpers for enhanced service-line recommendations.

This module contains the focused prompt used when the first structured
service-line result is valid but leaves evidence-backed fields empty.
"""

from __future__ import annotations

import json
from typing import Any

from .formatting import format_clinical_context
from .models import ServiceLineRecommendationEnhanced


def build_repair_prompt(
    *,
    recommendation: ServiceLineRecommendationEnhanced,
    missing_fields: list[str],
    denied_service_line: dict[str, Any],
    clinical_context: dict[str, Any] | str | None,
    coverage_line: dict[str, Any],
    tool_calls_made: list[dict[str, Any]],
) -> str:
    """Build a focused repair prompt for missing evidence-backed fields."""
    tool_summary = json.dumps(tool_calls_made, ensure_ascii=False, indent=2)
    return (
        "Your previous final JSON left required evidence-backed fields empty.\n"
        "Return a complete replacement JSON object matching the schema.\n"
        "Preserve fields that are already correct, but fill the missing fields if the "
        "evidence below supports them.\n\n"
        f"Missing fields: {', '.join(missing_fields)}\n\n"
        "Previous JSON:\n"
        f"{recommendation.model_dump_json(indent=2)}\n\n"
        "Denied service line:\n"
        f"{json.dumps(denied_service_line, ensure_ascii=False, indent=2)}\n\n"
        "Clinical context:\n"
        f"{format_clinical_context(clinical_context)}\n\n"
        "Coverage evaluation summary:\n"
        f"{json.dumps(coverage_line, ensure_ascii=False, indent=2)}\n\n"
        "Tool evidence gathered:\n"
        f"{tool_summary}\n\n"
        "Requirements:\n"
        "- policy_evidence must contain concrete policy passages or tight "
        "paraphrases when policy search results exist.\n"
        "- clinical_support_points must contain concrete clinical findings "
        "when clinical context exists.\n"
        "- appeal_arguments and documentation_needed must be populated for "
        "appeal_admin when supporting evidence exists.\n"
        "- Return JSON only.\n"
    )

"""Prompt-formatting helpers for enhanced service-line recommendations.

This module contains only prompt-context formatting helpers for the enhanced
service-line agent so representation concerns do not accumulate inside the
agent executor itself.
"""

from __future__ import annotations

import json
from typing import Any


def build_denial_info(denied_service_line: dict[str, Any]) -> str:
    """Build concise denial summary payload for prompt parity with v2_1."""
    return json.dumps(
        {
            "denial_category": denied_service_line.get("denial_category"),
            "denial_root_cause": denied_service_line.get("denial_root_cause"),
            "carc_codes": denied_service_line.get("carc_codes", []),
            "rarc_codes": denied_service_line.get("rarc_codes", []),
            "analysis": denied_service_line.get("analysis"),
        },
        ensure_ascii=False,
        indent=2,
    )


def format_original_line_info(original_line: dict[str, Any]) -> str:
    """Format key submission fields of a service line as JSON."""
    if not original_line:
        return "Original service line not found."
    submission = original_line.get("submission", {})
    return json.dumps(
        {
            "referenceId": submission.get("referenceId"),
            "lineNumber": submission.get("lineNumber"),
            "procedureCode": submission.get("procedureCode"),
            "diagnosisCodes": submission.get("diagnosisCodes", []),
            "amountBilled": submission.get("amountBilled"),
            "serviceDate": submission.get("serviceDate"),
        },
        ensure_ascii=False,
        indent=2,
    )


def format_clinical_context(clinical_context: dict[str, Any] | str | None) -> str:
    """Format clinical context text with DS-style fallback behavior."""
    if isinstance(clinical_context, str):
        return clinical_context or "No clinical context available."
    if not clinical_context:
        return "No clinical context available."
    if isinstance(clinical_context, dict):
        summary = clinical_context.get("overall_clinical_summary")
        if isinstance(summary, str) and summary.strip():
            return summary
    return json.dumps(clinical_context, ensure_ascii=False)

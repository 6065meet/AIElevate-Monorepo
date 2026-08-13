"""Utility functions for Service Line Recommender."""

import json
from typing import Any, Dict, Optional


def find_original_service_line(
    working_memory: Dict[str, Any], reference_id: str
) -> Optional[Dict[str, Any]]:
    """Return service line matching referenceId, or None."""
    for line in working_memory.get("service_lines", []):
        if line.get("submission", {}).get("referenceId") == reference_id:
            return line
    return None


def build_clinical_context_section(
    hopi_analysis: Optional[Dict[str, Any]],
    physical_exam_analysis: Optional[Dict[str, Any]],
    dap_analysis: Optional[Dict[str, Any]],
    orders_analysis: Optional[Dict[str, Any]],
) -> str:
    """Build combined clinical context string from component outputs."""
    parts = [
        ("## DIAGNOSIS / ASSESSMENT / PLAN (DAP)", dap_analysis),
        ("## PHYSICAL EXAM", physical_exam_analysis),
        ("## HISTORY OF PRESENT ILLNESS (HOPI)", hopi_analysis),
        ("## CLINICAL ORDERS", orders_analysis),
    ]
    sections = [
        f"{header}\n{src['analysis']}"
        for header, src in parts
        if src and src.get("analysis")
    ]
    return "\n\n".join(sections) if sections else "No clinical context available."


def format_original_line_info(original_line: Optional[Dict[str, Any]]) -> str:
    """Format key submission fields of a service line as JSON."""
    if not original_line:
        return "Original service line not found."
    s = original_line.get("submission", {})
    return json.dumps(
        {
            "referenceId": s.get("referenceId"),
            "lineNumber": s.get("lineNumber"),
            "procedureCode": s.get("procedureCode"),
            "diagnosisCodes": s.get("diagnosisCodes", []),
            "amountBilled": s.get("amountBilled"),
            "serviceDate": s.get("serviceDate"),
        },
        indent=2,
    )

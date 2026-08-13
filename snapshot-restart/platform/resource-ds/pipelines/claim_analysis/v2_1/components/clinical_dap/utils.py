"""Utility functions for Clinical DAP Agent."""

import json
from typing import Any, Dict


def format_dap_data(dap_data: list) -> str:
    """Format DAP data for LLM consumption."""
    if not dap_data:
        return "No DAP data available."
    return json.dumps(dap_data, indent=2)


def extract_denial_summary(denial_analysis: Dict[str, Any]) -> str:
    """Extract brief denial summary from denial analysis."""
    claims_info = denial_analysis.get("claims_info", "")
    if len(claims_info) > 500:
        claims_info = claims_info[:500] + "..."
    return claims_info

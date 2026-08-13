"""Utility functions for Clinical Orders Agent."""

import json
from typing import Any, Dict


def format_orders_data(orders_data: list) -> str:
    """Format orders data for LLM consumption."""
    if not orders_data:
        return "No orders data available."
    return json.dumps(orders_data, indent=2)


def extract_denial_summary(denial_analysis: Dict[str, Any]) -> str:
    """Extract brief denial summary from denial analysis."""
    claims_info = denial_analysis.get("claims_info", "")
    if len(claims_info) > 500:
        claims_info = claims_info[:500] + "..."
    return claims_info

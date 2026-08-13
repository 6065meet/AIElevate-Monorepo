"""Utility functions for Clinical HOPI Agent."""

import json
from typing import Any, Dict


def format_hopi_data(hopi_data: list) -> str:
    """Format HOPI data for LLM consumption.
    
    Args:
        hopi_data: List of HOPI records from working memory
        
    Returns:
        Formatted string representation
    """
    if not hopi_data:
        return "No HOPI data available."
    
    # Simple JSON formatting
    return json.dumps(hopi_data, indent=2)


def extract_denial_summary(denial_analysis: Dict[str, Any]) -> str:
    """Extract brief denial summary from denial analysis.
    
    Args:
        denial_analysis: Denial analysis output
        
    Returns:
        Brief denial summary for context
    """
    claims_info = denial_analysis.get("claims_info", "")
    
    # Truncate if too long (keep first 500 chars)
    if len(claims_info) > 500:
        claims_info = claims_info[:500] + "..."
    
    return claims_info

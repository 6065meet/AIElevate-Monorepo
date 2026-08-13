"""Utility functions for Clinical Physical Exam Agent."""

import json
from typing import Any, Dict


def format_physical_exam_data(physical_exam_data: list) -> str:
    """Format physical exam data for LLM consumption.
    
    Args:
        physical_exam_data: List of physical exam records from working memory
        
    Returns:
        Formatted string representation
    """
    if not physical_exam_data:
        return "No physical exam data available."
    
    return json.dumps(physical_exam_data, indent=2)


def extract_denial_summary(denial_analysis: Dict[str, Any]) -> str:
    """Extract brief denial summary from denial analysis.
    
    Args:
        denial_analysis: Denial analysis output
        
    Returns:
        Brief denial summary for context
    """
    claims_info = denial_analysis.get("claims_info", "")
    
    if len(claims_info) > 500:
        claims_info = claims_info[:500] + "..."
    
    return claims_info

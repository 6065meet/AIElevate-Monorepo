"""Utility functions for DenialAnalyzer component."""

import json
from typing import Any, Dict


def build_user_content(working_memory: Dict[str, Any]) -> str:
    """Build the user prompt content from working memory.
    
    Args:
        working_memory: Structured claim data with service_lines
        
    Returns:
        Formatted user prompt string with claim summary and service lines JSON
    """
    svc_lines = working_memory.get("service_lines", [])
    
    # Calculate summary stats
    total_billed = sum(
        sl["submission"].get("amountBilled", 0) for sl in svc_lines
    )
    total_paid = sum(
        sl.get("remittance", {}).get("paidAmount", 0) for sl in svc_lines
    )
    total_denied = total_billed - total_paid

    # Build JSON representation
    svc_json = json.dumps(svc_lines, indent=2)

    return f"""
Here are the service lines and remittance information for this denied claim.

<claim_numeric_summary>
total_billed: {total_billed}
total_paid: {total_paid}
total_denied: {total_denied}
</claim_numeric_summary>

<service_lines_json>
{svc_json}
</service_lines_json>

Adhere strictly to your output schema and execute your specialized task as well as possible.
"""

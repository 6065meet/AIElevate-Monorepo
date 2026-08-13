"""Prompts for ClaimRetrieval component.

This component does not use LLM prompts - it's a pure data retrieval component.
This file is included for consistency with the template structure.
"""

from dataclasses import dataclass


@dataclass
class ClaimRetrievalPrompts:
    """Prompts for ClaimRetrieval (not used - no LLM calls in this component)."""
    
    # This component doesn't use LLM prompts
    pass

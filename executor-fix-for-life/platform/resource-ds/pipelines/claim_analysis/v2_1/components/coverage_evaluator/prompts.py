"""Prompts for CoverageEvaluator component.

This component does not use LLM prompts - it uses deterministic policy checks
and API calls. This file is included for consistency with the template structure.
"""

from dataclasses import dataclass


@dataclass
class CoverageEvaluatorPrompts:
    """Prompts for CoverageEvaluator (not used - no LLM calls in this component)."""
    
    # This component doesn't use LLM prompts
    # It performs deterministic policy checks via PolicyBot API
    pass

"""Prompt definitions for LLM agents.

This module organizes prompts by agent type for easy maintenance and reuse.
Each prompt set includes system instructions and user-facing templates.
"""

from app.components.prompts.clinical_evidence import (
    DapPrompts,
    HopiPrompts,
    OrdersPrompts,
    PhysicalExamPrompts,
)
from app.components.prompts.denial_synthesis import DenialSynthesisPrompts
from app.components.prompts.recommendation import (
    FinalServiceLineRecommendationsPrompts,
    RecToFrontendPrompts,
    Update837Prompts,
)
from app.components.prompts.service_line import (
    FormatServiceLinePrompts,
    LeadServiceLinePrompts,
)

__all__ = [
    "DenialSynthesisPrompts",
    "HopiPrompts",
    "PhysicalExamPrompts",
    "DapPrompts",
    "OrdersPrompts",
    "LeadServiceLinePrompts",
    "FormatServiceLinePrompts",
    "FinalServiceLineRecommendationsPrompts",
    "Update837Prompts",
    "RecToFrontendPrompts",
]

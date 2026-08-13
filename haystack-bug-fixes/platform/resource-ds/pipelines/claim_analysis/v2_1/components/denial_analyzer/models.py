"""Pydantic models for DenialAnalyzer component.

This module defines the data structures for claim denial analysis.
"""

from typing import List

from pydantic import BaseModel, ConfigDict, Field


class DeniedServiceLine(BaseModel):
    """Represents a single denied service line from the claim.
    
    This model captures the denial details for one service line,
    including the reference ID, denial category, CARC/RARC codes,
    and a narrative analysis of the denial reason.
    """
    
    model_config = ConfigDict(extra="forbid")

    referenceId: str = Field(
        ...,
        description=(
            "The stable service-line identifier copied EXACTLY from the "
            "`submission.referenceId` field of the matching service line in "
            "the working memory. Do NOT invent or use lineNumber."
        ),
    )
    denial_category: str = Field(
        ...,
        description=(
            "High-level category of the denial for this line, e.g. "
            '"coding", "coverage/benefit", "clinical/medical-necessity", '
            '"duplicate", "timely-filing", or "other".'
        ),
    )
    carc_codes: List[str] = Field(
        ...,
        description="List of CARC codes associated with this denied line (copy exactly from the JSON if present).",
    )
    rarc_codes: List[str] = Field(
        ...,
        description="List of RARC codes associated with this denied line (copy exactly from the JSON if present).",
    )
    analysis: str = Field(
        ...,
        description=(
            "A concise analysis on this specific service line and its denial. "
            "Quote the procedure code + description, the diagnosis code(s) + descriptions, "
            "billed/paid/denied amounts, and summarize how the CARC/RARC explain the denial "
            "in light of the claim context."
        ),
    )


class ClaimAnalysis(BaseModel):
    """Complete denial analysis for a claim.
    
    This model contains both the overall claim-level analysis and
    detailed analysis for each denied service line.
    """
    
    model_config = ConfigDict(extra="forbid")

    claims_info: str = Field(
        ...,
        description=(
            "An analysis on the full claim. First discuss each procedure / CPT code "
            "billed and the associated diagnosis codes. Then discuss how much was "
            "billed, paid, and denied for this claim, and what the denial reason(s) were."
        ),
    )
    denied_service_lines: List[DeniedServiceLine] = Field(
        ...,
        description="An array that will go further in-depth on each specific denied service line",
    )

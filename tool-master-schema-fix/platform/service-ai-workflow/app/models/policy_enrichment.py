"""Pydantic models for the policy enrichment pipeline stage.

These models represent the structured output of the policy enrichment process,
which maps claim service lines to relevant medical policies from PolicyBot.
"""

from pydantic import BaseModel, ConfigDict, Field


class PolicyInfo(BaseModel):
    """Details of a matched policy from PolicyBot."""

    model_config = ConfigDict(extra="ignore")

    id: str = Field(..., description="The unique ID of the policy.")
    title: str | None = Field(None, description="The title of the policy.")
    score: int = Field(..., description="Relevance score of the policy.")
    type: str | None = Field(
        None,
        description="Type of the policy (e.g., MEDICAL, REIMBURSEMENT).",
    )
    date_active: str | None = Field(None, description="Effective date of the policy.")
    description: str | None = Field(
        None, description="Short description or summary of the policy."
    )


class PolicyPayerInfo(BaseModel):
    """Payer details from PolicyBot associated with the plan."""

    model_config = ConfigDict(extra="ignore")

    id: str | None = Field(None, description="Unique ID of the payer.")
    name: str = Field(..., description="Name of the payer.")
    type: str | None = Field(
        None, description="Type of payer (e.g., Commercial, Medicare)."
    )


class PolicyPlanInfo(BaseModel):
    """Plan details from PolicyBot."""

    model_config = ConfigDict(extra="ignore")

    id: str = Field(..., description="Unique ID of the plan.")
    name: str = Field(..., description="Name of the plan.")


class PolicyUpdate(BaseModel):
    """Policy enrichment for a specific service line (CPT code)."""

    model_config = ConfigDict(extra="ignore")

    line_reference_id: str | None = Field(
        None, description="Reference ID of the service line."
    )
    cpt: str = Field(..., description="CPT code associated with the line.")
    payer: PolicyPayerInfo = Field(..., description="Payer information from PolicyBot.")
    plan: PolicyPlanInfo = Field(..., description="Plan information from PolicyBot.")
    relevant_policies: list[PolicyInfo] = Field(
        default_factory=list,
        description="List of relevant policies found.",
    )


class PolicyEnrichmentResult(BaseModel):
    """Complete policy enrichment result for a claim document."""

    model_config = ConfigDict(extra="ignore")

    updates: list[PolicyUpdate] = Field(
        default_factory=list,
        description="Policy updates per service line.",
    )
    status: str = Field("success", description="Processing status.")
    message: str | None = Field(None, description="Status message or error details.")

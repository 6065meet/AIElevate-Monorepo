"""Pydantic models for Policy Ingestion Component.

This module defines the output schemas used by the component.
"""

from typing import Any, List, Optional

from pydantic import BaseModel, ConfigDict, Field


class PolicyInfo(BaseModel):
    """Details of a matched policy."""
    
    model_config = ConfigDict(extra="ignore")

    id: str = Field(..., description="The unique ID of the policy.")
    title: Optional[str] = Field(None, description="The title of the policy.")
    score: int = Field(..., description="Relevance score of the policy.")
    type: Optional[str] = Field(None, description="Type of the policy (e.g., MEDICAL, REIMBURSEMENT).")
    date_active: Optional[str] = Field(None, description="Effective date of the policy.")
    description: Optional[str] = Field(None, description="Short description or summary of the policy.")


class PayerInfo(BaseModel):
    """Details of the payer associated with the plan."""

    model_config = ConfigDict(extra="ignore")

    id: Optional[str] = Field(None, description="Unique ID of the payer.")
    name: str = Field(..., description="Name of the payer.")
    type: Optional[str] = Field(None, description="Type of payer (e.g., Commercial, Medicare).")


class PlanInfo(BaseModel):
    """Details of the specific plan."""

    model_config = ConfigDict(extra="ignore")

    id: str = Field(..., description="Unique ID of the plan.")
    name: str = Field(..., description="Name of the plan.")


class PolicyUpdate(BaseModel):
    """Represents a set of policy enrichments for a specific service line."""

    model_config = ConfigDict(extra="ignore")

    line_reference_id: Optional[str] = Field(None, description="Reference ID of the service line.")
    cpt: str = Field(..., description="CPT code associated with the line.")
    payer: PayerInfo = Field(..., description="Payer information.")
    plan: PlanInfo = Field(..., description="Plan information.")
    relevant_policies: List[PolicyInfo] = Field(default_factory=list, description="List of relevant policies found.")


class PolicyEnrichmentResult(BaseModel):
    """The final result containing all policy updates for a document."""

    model_config = ConfigDict(extra="ignore")

    doc_id: str = Field(..., description="The ID of the document processed.")
    updates: List[PolicyUpdate] = Field(default_factory=list, description="List of policy updates applied.")
    status: str = Field("success", description="Processing status.")
    message: Optional[str] = Field(None, description="Status message or error details.")

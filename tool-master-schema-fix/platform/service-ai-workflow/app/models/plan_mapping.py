"""Data models for the plan mapping pipeline."""

from pydantic import BaseModel, Field


class AugmentedQuery(BaseModel):
    """Model for the LLM-augmented query data."""

    definition: str = Field(
        description="A brief definition or expansion of the raw plan name."
    )
    keywords: list[str] = Field(
        description="Key terms extracted from or related to the plan name."
    )
    regex_positive: str = Field(
        description="A regex pattern that should match the target plan."
    )
    regex_negative: str | None = Field(
        None, description="A regex pattern that should NOT match the target plan."
    )


class MappingResult(BaseModel):
    """Model for the final mapping result."""

    plan_id: str | None = Field(
        None, description="The ID of the best matching PolicyBot plan."
    )
    plan_name: str | None = Field(
        None, description="The name of the best matching PolicyBot plan."
    )
    score: float = Field(0.0, description="The final composite score.")
    status: str = Field("SUCCESS", description="The status of the mapping.")
    raw_plan_name: str | None = None
    payer_number_id: str | None = None
    cached: bool = Field(
        False, description="Whether this result was retrieved from cache."
    )


class PlanMappingRequest(BaseModel):
    """Request body for running the plan mapping pipeline."""

    raw_plan_name: str = Field(
        ..., description="The uncleaned plan name from the source system."
    )
    payer_number_id: str | None = Field(None, description="Internal payer identifier.")


class PlanMappingResponse(BaseModel):
    """Response model for plan mapping pipeline results."""

    plan_id: str | None = None
    plan_name: str | None = None
    score: float = 0.0
    status: str = "SUCCESS"
    raw_plan_name: str | None = None
    cached: bool = False

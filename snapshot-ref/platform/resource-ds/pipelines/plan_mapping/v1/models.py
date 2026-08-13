from typing import Optional, List
from pydantic import BaseModel, Field
from datetime import datetime


class AugmentedQuery(BaseModel):
    """
    Model for the LLM-augmented query data.
    """

    definition: str = Field(
        description="A brief definition or expansion of the raw plan name."
    )
    keywords: List[str] = Field(
        description="Key terms extracted from or related to the plan name."
    )
    regex_positive: str = Field(
        description="A regex pattern that should match the target plan."
    )
    regex_negative: Optional[str] = Field(
        None, description="A regex pattern that should NOT match the target plan."
    )


class MappingResult(BaseModel):
    """
    Model for the final mapping result.
    """

    plan_id: Optional[str] = Field(
        None, description="The ID of the best matching PolicyBot plan."
    )
    plan_name: Optional[str] = Field(
        None, description="The name of the best matching PolicyBot plan."
    )
    score: float = Field(0.0, description="The final composite score.")
    status: str = Field("SUCCESS", description="The status of the mapping.")
    timestamp: datetime = Field(
        default_factory=datetime.now, description="When this mapping was created."
    )
    # New fields for audit/cache
    raw_plan_name: Optional[str] = None
    payer_number_id: Optional[str] = None
    insurance_type_code: Optional[str] = None
    cached: bool = Field(
        False, description="Whether this result was retrieved from cache."
    )

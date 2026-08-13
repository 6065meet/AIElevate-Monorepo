from typing import Optional
from pydantic import BaseModel, Field


class DynamicPlanMappingOutput(BaseModel):
    """
    Output model for the DynamicPlanMapping component.
    """
    plan_id: Optional[str] = Field(description="The ID of the best matching PolicyBot plan.")
    plan_name: Optional[str] = Field(description="The name of the best matching PolicyBot plan.")
    score: float = Field(description="The final composite score (0.0 to 1.0+).")
    semantic_score: float = Field(description="The TF-IDF cosine similarity score.")
    regex_score: float = Field(description="The regex matching score.")

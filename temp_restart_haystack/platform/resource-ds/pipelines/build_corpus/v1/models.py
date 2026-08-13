from typing import List, Optional, Any, Dict
from pydantic import BaseModel, Field


class RawPlan(BaseModel):
    """
    Model representing a raw plan fetched from PolicyBot.
    """

    id: str = Field(..., description="The unique ID of the plan in PolicyBot.")
    name: str = Field(..., description="The official name of the plan.")
    payer_name: Optional[str] = Field(
        None, description="The name of the payer associated with the plan."
    )
    metadata: Dict[str, Any] = Field(
        default_factory=dict, description="Additional plan metadata."
    )


class AugmentedPlanData(BaseModel):
    """
    Model for LLM-generated augmentation data.
    """

    description: str = Field(
        ..., description="A detailed semantic description of the plan."
    )
    keywords: List[str] = Field(
        ...,
        description="A list of 10-15 identifying keywords (synonyms, acronyms, etc.).",
    )
    category: str = Field(
        ...,
        description="One of [MEDICARE, MEDICAID, COMMERCIAL, EXCHANGE, TRICARE, WORKCOMP, OTHER]",
    )


class AugmentedPlan(BaseModel):
    """
    Model representing a plan with its LLM-augmented data.
    """

    original: RawPlan
    augmented: AugmentedPlanData
    doc_text: str = Field(
        ..., description="The combined text used for indexing and search matching."
    )


class IndexingResult(BaseModel):
    """
    Model representing the result of the indexing process.
    """

    indexed_count: int = Field(
        0, description="The number of plans successfully indexed."
    )
    failed_count: int = Field(
        0, description="The number of plans that failed to index."
    )
    status: str = Field("SUCCESS", description="The status of the indexing process.")

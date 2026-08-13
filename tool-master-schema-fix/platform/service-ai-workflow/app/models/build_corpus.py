"""Data models for the build corpus pipeline.

Defines the domain objects used to flow data through the three-stage
corpus construction pipeline: fetch → augment → index.
"""

from pydantic import BaseModel, Field


class RawPlan(BaseModel):
    """A plan record fetched from PolicyBot."""

    id: str = Field(..., description="The unique ID of the plan in PolicyBot.")
    name: str = Field(..., description="The official name of the plan.")
    payer_name: str | None = Field(
        None, description="The name of the payer associated with the plan."
    )
    metadata: dict = Field(
        default_factory=dict, description="Additional plan metadata."
    )


class AugmentedPlanData(BaseModel):
    """LLM-generated semantic enrichment for a plan."""

    description: str = Field(
        ..., description="A detailed semantic description of the plan."
    )
    keywords: list[str] = Field(
        ...,
        description="10-15 identifying keywords (synonyms, acronyms, etc.).",
    )


class AugmentedPlan(BaseModel):
    """A plan combined with its LLM-augmented metadata."""

    original: RawPlan
    augmented: AugmentedPlanData
    doc_text: str = Field(
        ...,
        description="Combined text used for indexing and search matching.",
    )


class IndexingResult(BaseModel):
    """Summary of the bulk indexing operation."""

    indexed_count: int = Field(0, description="Number of plans successfully indexed.")
    failed_count: int = Field(
        0, description="Number of plans that failed (augmentation or ES write)."
    )
    status: str = Field("SUCCESS", description="Overall status: SUCCESS or ERROR.")

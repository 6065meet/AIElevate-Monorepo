"""Models for pipeline request and response payloads."""

from pydantic import AliasChoices, BaseModel, Field


class PipelineRequest(BaseModel):
    """Request body for running a pipeline."""

    query: str
    # optional fields, passthrough for future
    params: dict | None = None


class MasterSchemaRequest(BaseModel):
    """Request body for running the master schema pipeline."""

    claim_id: str
    trans_id: str | None = None
    connection_id: str
    org_id: str


class ProcessSingleClaimRequest(BaseModel):
    """Request body for running the process single claim pipeline."""

    claim_id: str
    organization_id: str
    execution_id: str | None = None  # Optional: pre-defined execution document ID


class UnifiedClaimProcessRequest(BaseModel):
    """Request body for processing a single claim with unified processor."""

    claim_id: str
    org_id: str
    trans_id: str | None = None
    connection_id: str | None = None  # Optional: database connection identifier
    is_notes: str = "false"  # Flag for notes processing


class PipelineResponse(BaseModel):
    """Response model for pipeline results."""

    pipeline: str
    answer: str


class BuildCorpusRequest(BaseModel):
    """Request body for the build corpus pipeline."""

    fetch_limit: int | None = Field(
        default=None,
        description=(
            "Maximum number of plans to fetch from PolicyBot. Omit to fetch all plans."
        ),
        examples=[50],
    )


class ICD10CollectionRequest(BaseModel):
    """Request body for the ICD-10 collection pipeline."""

    fiscal_year: str = Field(
        ...,
        description="Fiscal year to collect and index, e.g. '2026'.",
        examples=["2026"],
        validation_alias=AliasChoices("fiscal_year", "fy"),
    )
    force_refresh: bool = Field(
        default=False,
        description=(
            "Re-download and rebuild the fiscal-year corpus if already present."
        ),
    )


class CMSCoverageCollectionRequest(BaseModel):
    """Request body for the CMS coverage collection pipeline."""

    force_refresh: bool = Field(
        default=False,
        description="Re-collect CMS coverage data if a fresh corpus already exists.",
    )
    state_ids: list[str] | None = Field(
        default=None,
        description=(
            "Optional CMS download state IDs or two-letter state abbreviations "
            "to index. Omit to index all states and territories used by "
            "claim-time matching."
        ),
        examples=[["TX", "NY"]],
    )

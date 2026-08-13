"""Models for Pipelines."""

from pydantic import BaseModel


class PipelineRequest(BaseModel):
    """Request body for running a pipeline."""

    query: str
    # optional fields, passthrough for future
    params: dict | None = None


class MasterSchemaRequest(BaseModel):
    """Request body for running the master schema pipeline."""

    claim_id: str
    trans_id: str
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
    trans_id: str
    connection_id: str | None = None  # Optional: database connection identifier
    is_notes: str = "false"  # Flag for notes processing


class BuildCorpusRequest(BaseModel):
    """Request body for the build corpus pipeline."""

    fetch_limit: int | None = None
    """Maximum number of plans to fetch from PolicyBot. Fetches all if omitted."""


class PipelineResponse(BaseModel):
    """Response model for pipeline results."""

    pipeline: str
    answer: str

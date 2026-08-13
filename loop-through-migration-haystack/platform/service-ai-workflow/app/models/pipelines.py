"""Models for Pipelines."""

from typing import Optional
from pydantic import BaseModel


class PipelineRequest(BaseModel):
    """Request body for running a pipeline."""

    query: str
    # optional fields, passthrough for future
    params: dict | None = None

class DenialProcessingRequest(BaseModel):
    """Request model for denial processing pipeline."""
    connection_id: str
    org_id: str
    run_by_timestamp: Optional[str] = None
    is_notes: Optional[str] = "false"


class MasterSchemaRequest(BaseModel):
    """Request body for running the master schema pipeline."""

    claim_id: str
    trans_id: str
    connection_id: str
    org_id: str


class PipelineResponse(BaseModel):
    """Response model for pipeline results."""

    pipeline: str
    answer: str

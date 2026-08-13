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


class PipelineResponse(BaseModel):
    """Response model for pipeline results."""

    pipeline: str
    answer: str

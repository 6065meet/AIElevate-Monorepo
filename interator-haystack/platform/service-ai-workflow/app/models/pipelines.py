"""Models for Pipelines."""

from pydantic import BaseModel


class PipelineRequest(BaseModel):
    """Request body for running a pipeline."""

    query: str
    # optional fields, passthrough for future
    params: dict | None = None


class PipelineResponse(BaseModel):
    """Response model for pipeline results."""

    pipeline: str
    answer: str

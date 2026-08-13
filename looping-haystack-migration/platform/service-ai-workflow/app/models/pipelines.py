# app/models/pipelines.py
"""Models for pipeline API endpoints."""

from typing import Optional
from pydantic import BaseModel


class PipelineRequest(BaseModel):
    """Request model for generic pipeline execution."""
    query: str
    params: Optional[dict] = None

class DenialProcessingRequest(BaseModel):
    """Request model for denial processing pipeline."""
    connection_id: str
    org_id: str
    run_by_timestamp: Optional[str] = None
    is_notes: Optional[str] = "false"


class PipelineResponse(BaseModel):
    """Response model for pipeline execution."""
    pipeline: str
    answer: str
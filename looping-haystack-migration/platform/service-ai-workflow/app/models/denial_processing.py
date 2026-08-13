# app/models/denial_processing.py
"""Pydantic models for denial processing pipeline."""

from typing import Optional, Dict, Any, List
from datetime import datetime
from pydantic import BaseModel, Field, ConfigDict


class DenialProcessingRequest(BaseModel):
    """Request body for simplified denial processing."""
    
    model_config = ConfigDict(extra="forbid")
    
    connection_id: str = Field(..., description="MCP database connection identifier")
    org_id: str = Field(..., description="Organization identifier for multi-tenant isolation")
    run_by_timestamp: Optional[str] = Field(
        default=None, 
        description="Timestamp for filtering claims (format: YYYY-MM-DD HH:MM:SS.fff)"
    )
    is_notes: str = Field(
        default="false",
        description="Flag indicating if notes should be processed"
    )
    # Keep these for compatibility but they're not used with MCP
    host: str = Field(default="", description="Database host (legacy, not used with MCP)")
    port: int = Field(default=0, description="Database port (legacy, not used with MCP)")
    user: str = Field(default="", description="Database user (legacy, not used with MCP)")
    password: str = Field(default="", description="Database password (legacy, not used with MCP)")
    database: str = Field(default="", description="Database name (legacy, not used with MCP)")


class ProcessingResult(BaseModel):
    """Individual claim processing result."""
    
    model_config = ConfigDict(extra="forbid")
    
    claim_id: str = Field(..., description="Claim identifier")
    trans_id: str = Field(..., description="Transaction identifier")
    org_id: str = Field(..., description="Organization identifier")
    status: str = Field(..., description="Processing status (completed/failed/placeholder)")
    start_time: str = Field(..., description="Processing start timestamp")
    end_time: Optional[str] = Field(default=None, description="Processing end timestamp")
    master_schema: Dict[str, Any] = Field(..., description="Master schema processing result")
    single_claim_by_line: Dict[str, Any] = Field(..., description="Single claim by line processing result")
    error: Optional[str] = Field(default=None, description="Error message if processing failed")


class UpdateResult(BaseModel):
    """Elasticsearch update result."""
    
    model_config = ConfigDict(extra="forbid")
    
    claim_id: str = Field(..., description="Claim identifier")
    es_id: str = Field(..., description="Elasticsearch document ID")
    status: str = Field(..., description="Update status (updated/failed)")
    success: bool = Field(..., description="Whether update was successful")


class BatchUpdateResults(BaseModel):
    """Bulk update results."""
    
    model_config = ConfigDict(extra="forbid")
    
    updated: int = Field(..., description="Number of successfully updated documents")
    failed: int = Field(..., description="Number of failed updates")
    details: List[UpdateResult] = Field(default_factory=list, description="Detailed update results")


class ProcessingSummary(BaseModel):
    """Summary of denial processing pipeline execution."""
    
    model_config = ConfigDict(extra="forbid")
    
    org_id: str = Field(..., description="Organization identifier")
    total_claims_retrieved: int = Field(..., description="Total claims retrieved from database")
    claims_processed: int = Field(..., description="Number of claims processed")
    completed: int = Field(..., description="Number of successfully processed claims")
    failed: int = Field(..., description="Number of failed claims")
    placeholder_processing: int = Field(..., description="Number of claims with placeholder processing")
    elasticsearch_updated: int = Field(..., description="Number of ES documents successfully updated")
    elasticsearch_failed: int = Field(..., description="Number of ES document update failures")
    processing_time_seconds: float = Field(..., description="Total processing time in seconds")
    avg_time_per_claim: float = Field(..., description="Average processing time per claim")


class PipelineDetails(BaseModel):
    """Detailed pipeline execution results."""
    
    model_config = ConfigDict(extra="forbid")
    
    stored_claims: List[Dict[str, Any]] = Field(..., description="Claims stored in Elasticsearch")
    processing_results: List[ProcessingResult] = Field(..., description="Individual claim processing results")
    update_results: BatchUpdateResults = Field(..., description="Elasticsearch update results")


class DenialProcessingResponse(BaseModel):
    """Response model for simplified denial processing."""
    
    model_config = ConfigDict(extra="forbid")
    
    status: str = Field(..., description="Overall pipeline status (success/error/failed)")
    summary: ProcessingSummary = Field(..., description="Processing summary")
    details: Optional[PipelineDetails] = Field(default=None, description="Detailed pipeline results")
    message: str = Field(default="", description="Success message")
    error: str = Field(default="", description="Error message if pipeline failed")


# Models for Elasticsearch claim documents
class ElasticsearchClaimDocument(BaseModel):
    """Model for claim documents stored in Elasticsearch."""
    
    model_config = ConfigDict(extra="forbid")
    
    claim_id: str = Field(..., description="Claim identifier")
    trans_id: str = Field(..., description="Transaction identifier")
    org_id: str = Field(..., description="Organization identifier")
    status: str = Field(default="pending_processing", description="Processing status")
    claim_create_timestamp: str = Field(..., description="Claim creation timestamp")
    denial_timestamp: str = Field(..., description="Claim denial timestamp")
    created_at: str = Field(default_factory=lambda: datetime.now().isoformat(), description="Document creation timestamp")
    processed_at: Optional[str] = Field(default=None, description="Processing completion timestamp")
    processing_result: Optional[Dict[str, Any]] = Field(default=None, description="Processing result details")
    _id: Optional[str] = Field(default=None, description="Elasticsearch document ID", alias="es_id")


class ExistingClaimsQuery(BaseModel):
    """Model for querying existing claims in Elasticsearch."""
    
    model_config = ConfigDict(extra="forbid")
    
    org_id: str = Field(..., description="Organization identifier")
    status: Optional[str] = Field(default=None, description="Status filter (not_started/completed/failed)")
    size: int = Field(default=10000, description="Maximum number of claims to return")


class BatchFetchQuery(BaseModel):
    """Model for fetching batch of claims from Elasticsearch."""
    
    model_config = ConfigDict(extra="forbid")
    
    org_id: str = Field(..., description="Organization identifier")
    status: str = Field(default="not_started", description="Status filter")
    size: int = Field(default=30, description="Batch size")
    sort_field: str = Field(default="claim_create_timestamp", description="Field to sort by")
    sort_order: str = Field(default="asc", description="Sort order (asc/desc)")
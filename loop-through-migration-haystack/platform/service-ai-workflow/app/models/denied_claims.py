# app/models/denied_claims.py
"""Pydantic models for denial processing data structures."""

from datetime import datetime
from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field


class DeniedClaim(BaseModel):
    """Data structure for a denied claim from database query."""
    claim_id: str
    claim_create_timestamp: datetime
    denial_timestamp: datetime
    trans_id: str
    org_id: str


class StoredClaim(DeniedClaim):
    """Claim stored in Elasticsearch with processing status."""
    status: str = "not_started"  # "not_started", "processing", "completed", "failed"
    doc_id: Optional[str] = None
    stored_at: Optional[datetime] = None
    processed_at: Optional[datetime] = None
    processing_result: Optional[Dict[str, Any]] = None


class ClaimBatch(BaseModel):
    """Batch of claims to process."""
    claims: List[StoredClaim]
    batch_number: int = 1
    total_claims: int = 0
# app/models/denied_claims.py
"""Pydantic models for denial processing data structures."""

import json
from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class DeniedClaimsRemediationRequest(BaseModel):
    """Request model for denied claims remediation pipeline."""

    model_config = ConfigDict(
        extra="forbid",
    )

    connection_id: str = Field(..., description="Source connection identifier")
    org_id: str = Field(..., description="Organization ID for multi-tenant isolation")
    run_by_timestamp: str | None = Field(
        None, description="Optional timestamp to filter claims (default: 1 year ago)"
    )
    is_notes: str = Field("false", description="Flag for notes processing")
    execution_id: str | None = Field(
        None, description="Unique execution ID for tracking the pipeline run"
    )
    executor_handoff_token: str | None = Field(
        None,
        description="Executor-issued runtime handoff token required for execution",
    )


class DeniedClaim(BaseModel):
    """Data structure for a denied claim discovered in phase 1."""

    claim_id: str
    claim_create_timestamp: datetime
    denial_timestamp: datetime
    trans_id: str
    org_id: str = ""

    model_config = ConfigDict()

    def model_dump_jsonable(self) -> dict:
        """Return a JSON-serializable dictionary."""
        result = self.model_dump()
        # Convert datetime fields to ISO strings
        for key, value in result.items():
            if isinstance(value, datetime):
                result[key] = value.isoformat()
        return result


class StoredClaim(DeniedClaim):
    """Claim stored in Elasticsearch with processing status."""

    trans_id: str | None = None
    status: str = "not_started"  # "not_started", "in_progress", "completed", "failed"
    stored_at: datetime | None = None
    processed_at: datetime | None = None
    processing_result: dict[str, Any] | None = None

    model_config = ConfigDict(extra="allow")

    def model_dump_jsonable(self) -> dict:
        """Return a JSON-serializable dictionary for Elasticsearch storage."""
        result = self.model_dump()
        # Convert all datetime fields to ISO strings
        for key, value in result.items():
            if isinstance(value, datetime):
                result[key] = value.isoformat()
            elif key == "processing_result" and value:
                # Ensure nested dicts are also serializable
                result[key] = json.loads(json.dumps(value, default=str))
        return result

    @classmethod
    def from_denied_claim(
        cls, denied_claim: DeniedClaim, status: str = "not_started"
    ) -> "StoredClaim":
        """Create a StoredClaim from a DeniedClaim."""
        return cls(
            claim_id=denied_claim.claim_id,
            claim_create_timestamp=denied_claim.claim_create_timestamp,
            denial_timestamp=denied_claim.denial_timestamp,
            trans_id=denied_claim.trans_id,
            org_id=denied_claim.org_id,
            status=status,
            stored_at=datetime.now(),
            processed_at=None,
            processing_result=None,
        )


class ClaimBatch(BaseModel):
    """Batch of claims to process."""

    claims: list[StoredClaim]
    batch_number: int = 1
    total_claims: int = 0


class DeniedClaimsRemediationResponse(BaseModel):
    """Response model for denied claims remediation pipeline."""

    status: str
    message: str
    execution_id: str | None = None
    initial_claims_stored: int | None = None
    batches_processed: int | None = None
    error: str | None = None

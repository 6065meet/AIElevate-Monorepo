"""Models for Activity Log Traces."""

from pydantic import BaseModel, Field


class CreateActivityRequest(BaseModel):
    """Request model for creating an activity log entry."""

    claim_id: str = Field(..., alias="claimId", description="The claim ID")
    workflow_id: str = Field(..., alias="workflowId", description="The workflow ID")
    run_id: str = Field(..., alias="runId", description="The run ID")

    class Config:
        """Configuration for the CreateActivityRequest model."""

        populate_by_name = True
        json_schema_extra = {
            "example": {"claimId": "12345", "workflowId": "wf-001", "runId": "run-001"}
        }

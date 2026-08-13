"""Models for execution management API."""

from pydantic import BaseModel, Field


class InterruptRequest(BaseModel):
    """Request to interrupt a running execution."""

    execution_id: str = Field(
        ...,
        description="Unique identifier of the execution to interrupt",
        min_length=1,
    )
    requester: str = Field(
        default="api",
        description="Identifier of the entity requesting the interrupt",
    )
    reason: str = Field(
        default="manual",
        description="Reason for the interrupt request",
    )


class InterruptResponse(BaseModel):
    """Response from interrupt request."""

    success: bool = Field(..., description="Whether the interrupt signal was set")
    execution_id: str = Field(..., description="Execution ID that was interrupted")
    message: str = Field(..., description="Human-readable status message")

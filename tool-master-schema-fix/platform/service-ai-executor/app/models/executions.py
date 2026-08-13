"""Models for executor-owned execution API endpoints."""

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
    force: bool = Field(
        default=False,
        description=(
            "Request the most aggressive available interrupt behavior. "
            "Executor still uses cooperative Redis signaling as the primary "
            "interruption mechanism."
        ),
    )


class InterruptResponse(BaseModel):
    """Response from interrupt request."""

    success: bool = Field(..., description="Whether the interrupt signal was set")
    execution_id: str = Field(..., description="Execution ID that was interrupted")
    message: str = Field(..., description="Human-readable status message")


class ResumeRequest(BaseModel):
    """Request to resume execution from a snapshot."""

    execution_id: str = Field(
        ...,
        description="Unique identifier of the execution to resume from",
        min_length=1,
    )
    force: bool = Field(
        default=False,
        description="Force resume even if compatibility checks fail (dangerous)",
    )
    requester: str = Field(
        default="api", description="Identifier of the entity requesting the resume"
    )


class ResumeResponse(BaseModel):
    """Response from resume request."""

    success: bool = Field(..., description="Whether the resume was initiated")
    execution_id: str = Field(..., description="Original execution ID")
    new_execution_id: str | None = Field(
        None, description="New execution ID for the resumed pipeline run"
    )
    parent_execution_id: str | None = Field(
        None,
        description=(
            "ID of the immediately preceding execution "
            "(same as execution_id for a direct resume)"
        ),
    )
    root_execution_id: str | None = Field(
        None,
        description=("ID of the originating execution at the head of the resume chain"),
    )
    resumed_from_component: str | None = Field(
        None, description="Component name where execution resumed from"
    )
    message: str = Field(..., description="Human-readable status message")


class RestartRequest(BaseModel):
    """Request to restart execution."""

    execution_id: str = Field(
        ...,
        description="Unique identifier of the execution to restart",
        min_length=1,
    )


class RestartResponse(BaseModel):
    """Response from restart request."""

    success: bool = Field(..., description="Whether the restart was initiated")
    execution_id: str = Field(..., description="Original execution ID")
    new_execution_id: str | None = Field(
        None, description="New execution ID for the restarted pipeline run"
    )
    parent_execution_id: str | None = Field(
        None,
        description=(
            "ID of the immediately preceding execution "
            "(same as execution_id for a direct restart)"
        ),
    )
    root_execution_id: str | None = Field(
        None,
        description=(
            "ID of the originating execution at the head of the restart chain"
        ),
    )
    message: str = Field(..., description="Human-readable status message")

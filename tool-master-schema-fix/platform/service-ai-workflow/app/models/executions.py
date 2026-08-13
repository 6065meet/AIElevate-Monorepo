"""Models for execution management API."""

from datetime import datetime
from typing import Any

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
        description="Cancel the tracked execution task immediately",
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


class InterruptResponse(BaseModel):
    """Response from interrupt request."""

    success: bool = Field(..., description="Whether the interrupt signal was set")
    execution_id: str = Field(..., description="Execution ID that was interrupted")
    message: str = Field(..., description="Human-readable status message")


class SnapshotMetadata(BaseModel):
    """Metadata about snapshot state."""

    nodes_completed: int = Field(
        ...,
        description=("Number of components/nodes completed before interruption"),
        ge=0,
    )
    total_nodes: int = Field(
        ..., description="Total number of components in the pipeline", ge=0
    )
    data_size_bytes: int = Field(
        default=0, description="Approximate size of snapshot data in bytes", ge=0
    )
    compressed: bool = Field(
        default=False, description="Whether component_outputs are compressed"
    )


class ExecutionSnapshot(BaseModel):
    """Snapshot of a pipeline execution state for resume capability."""

    execution_id: str = Field(
        ..., description="Unique identifier of the execution this snapshot belongs to"
    )
    organization_id: str = Field(
        ..., description="Identifier of the organization - required for security"
    )
    pipeline_name: str = Field(..., description="Name of the pipeline being executed")
    claim_id: str | None = Field(
        None, description="Optional identifier of the claim being processed"
    )
    snapshot_version: str = Field(
        default="1.0.0",
        description="Schema version for backward compatibility",
        pattern=r"^\d+\.\d+\.\d+$",
    )
    snapshot_timestamp: datetime = Field(
        ..., description="Timestamp when snapshot was captured"
    )
    interrupt_reason: str = Field(
        ..., description="Reason for interruption (manual, error, timeout, etc.)"
    )
    resumable: bool = Field(
        ...,
        description=(
            "Whether this snapshot can be safely resumed. "
            "False if pipeline state is inconsistent"
        ),
    )
    pipeline_topology_hash: str = Field(
        ...,
        description=(
            "Hash of pipeline component graph structure. "
            "Used to validate compatibility on resume"
        ),
    )
    last_completed_component: str | None = Field(
        None,
        description=(
            "Name of the last component that completed successfully before interruption"
        ),
    )
    haystack_native_snapshot: dict[str, Any] | None = Field(
        None,
        description=(
            "Native Haystack pipeline snapshot object (serialized). "
            "This is the source of truth for resume operations. "
            "Contains: pipeline_state, break_point, agent_snapshot, "
            "timestamp, original_input_data, ordered_component_names, "
            "include_outputs_from. See Haystack v2.2+ PipelineSnapshot for structure."
        ),
    )
    completed_components: list[str] = Field(
        default_factory=list,
        description=(
            "Ordered list of component names that completed successfully. "
            "Human-readable field for observability - use haystack_native_snapshot "
            "for resume operations"
        ),
    )
    component_outputs: dict[str, Any] = Field(
        default_factory=dict,
        description=(
            "Map of component names to their output data (from span tags). "
            "May be incomplete - human-readable field for debugging. "
            "Use haystack_native_snapshot for resume operations"
        ),
    )
    pipeline_inputs: dict[str, Any] = Field(
        ...,
        description="Original inputs passed to the pipeline run. Required for resume",
    )
    metadata: SnapshotMetadata = Field(
        ..., description="Additional metadata for resume context"
    )
    resume_attempts: int = Field(
        default=0,
        description="Number of times resume has been attempted for this snapshot",
        ge=0,
    )
    last_resume_attempt: datetime | None = Field(
        None, description="Timestamp of most recent resume attempt"
    )
    expires_at: datetime = Field(
        ...,
        description=(
            "Timestamp when this snapshot should be deleted. "
            "Default 7 days from creation"
        ),
    )


class CreateSnapshotRequest(BaseModel):
    """Request to manually create a snapshot (primarily for testing/debugging)."""

    execution_id: str = Field(
        ..., description="Unique identifier of the execution to snapshot", min_length=1
    )
    requester: str = Field(
        default="api", description="Identifier of the entity requesting the snapshot"
    )


class CreateSnapshotResponse(BaseModel):
    """Response from snapshot creation."""

    success: bool = Field(..., description="Whether the snapshot was created")
    execution_id: str = Field(..., description="Execution ID that was snapshotted")
    snapshot_id: str | None = Field(
        None, description="Document ID of the created snapshot"
    )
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
    org_id: str | None = Field(
        default=None, description="Organization ID for runtime ownership"
    )
    executor_handoff_token: str | None = Field(
        default=None, description="Token generated by the executor service for handoff"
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
    org_id: str | None = Field(
        default=None, description="Organization ID for runtime ownership"
    )
    executor_handoff_token: str | None = Field(
        default=None, description="Token generated by the executor service for handoff"
    )

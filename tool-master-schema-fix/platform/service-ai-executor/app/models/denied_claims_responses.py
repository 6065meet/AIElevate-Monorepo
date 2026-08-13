"""Response models for denied-claims executor endpoints."""

from __future__ import annotations

from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class DeniedClaimsControlsResponse(BaseModel):
    """Current mutable runtime controls for denied-claims."""

    max_concurrent: int
    scheduler_enabled: bool
    dispatch_enabled: bool
    sweep_interval_minutes: int


class PrerequisiteReadinessResponse(BaseModel):
    """Compact readiness view for one prerequisite area."""

    ready: bool


class DeniedClaimsPrerequisiteSummaryResponse(BaseModel):
    """Compact prerequisite readiness summary."""

    build_corpus: PrerequisiteReadinessResponse
    icd10: PrerequisiteReadinessResponse
    cms_coverage: PrerequisiteReadinessResponse


class RunningOrganizationResponse(BaseModel):
    """Minimal live running org summary."""

    org_id: str
    execution_id: str | None = None
    state: str
    connection_id: str | None = None


class ActiveRuntimeOrganizationResponse(RunningOrganizationResponse):
    """One active shared runtime record."""

    owner_service: str | None = None
    updated_at: str | None = None


class DeniedClaimsQueueCountsResponse(BaseModel):
    """Counts for the ready queue."""

    fresh: int
    rerun: int
    total: int


class DeniedClaimsRuntimeQueueResponse(BaseModel):
    """Visible ready-to-run queue contents."""

    fresh_org_ids: list[str]
    rerun_org_ids: list[str]
    counts: DeniedClaimsQueueCountsResponse


class DeniedClaimsRuntimeRunningResponse(BaseModel):
    """Live running/dispatched orgs under shared runtime monitoring."""

    org_ids: list[str]
    organizations: list[RunningOrganizationResponse]


class DeniedClaimsRuntimeActiveResponse(BaseModel):
    """All active shared runtime records, including queued handoffs."""

    org_ids: list[str]
    count: int
    counts_by_state: dict[str, int]
    organizations: list[ActiveRuntimeOrganizationResponse]


class DeniedClaimsCapacityResponse(BaseModel):
    """Current workflow dispatch capacity calculation."""

    max_concurrent: int
    active_dispatches: int
    available_slots: int


class DeniedClaimsDispatcherResponse(BaseModel):
    """Operational dispatcher state and dequeue blockers."""

    worker_running: bool
    dispatch_enabled: bool
    can_dequeue: bool
    queued_count: int
    blocked_reasons: list[str]


class DeniedClaimsRuntimeStatusResponse(BaseModel):
    """Current runtime queue and running state."""

    queue: DeniedClaimsRuntimeQueueResponse
    running: DeniedClaimsRuntimeRunningResponse
    active: DeniedClaimsRuntimeActiveResponse
    capacity: DeniedClaimsCapacityResponse
    dispatcher: DeniedClaimsDispatcherResponse


class DeniedClaimsStatusResponse(BaseModel):
    """Compact denied-claims status response."""

    worker_enabled: bool
    scheduler_enabled: bool
    controls: DeniedClaimsControlsResponse
    prerequisites: DeniedClaimsPrerequisiteSummaryResponse
    runtime: DeniedClaimsRuntimeStatusResponse


class SweepOrganizationOutcomeResponse(BaseModel):
    """One org outcome from the last retained sweep."""

    org_id: str
    outcome: str
    reason: str | None = None


class SweepOrganizationsResponse(BaseModel):
    """Org outcomes grouped by sweep result type."""

    skipped: list[SweepOrganizationOutcomeResponse] = Field(default_factory=list)
    dispatched: list[SweepOrganizationOutcomeResponse] = Field(default_factory=list)
    queued: list[SweepOrganizationOutcomeResponse] = Field(default_factory=list)
    failed: list[SweepOrganizationOutcomeResponse] = Field(default_factory=list)


class DeniedClaimsSweepResponse(BaseModel):
    """Retained details for the last denied-claims sweep."""

    active: bool
    phase: str
    started_at: str | None = None
    completed_at: str | None = None
    trigger_source: str | None = None
    result: str | None = None
    error: str | None = None
    orgs_found: int
    orgs_queued: int
    orgs_dispatched: int
    orgs_skipped: int
    orgs_failed: int
    organizations: SweepOrganizationsResponse


class LatestMetadataResponse(BaseModel):
    """Latest prerequisite metadata document wrapper."""

    id: str
    source: dict[str, Any] | None = None


class BuildCorpusPrerequisiteDetailsResponse(BaseModel):
    """Detailed build-corpus prerequisite view."""

    ready: bool
    document_count: int | None = None
    latest_metadata: LatestMetadataResponse | None = None


class Icd10PrerequisiteYearResponse(BaseModel):
    """Detailed ICD-10 prerequisite view for one year."""

    ready: bool
    latest_metadata: LatestMetadataResponse | None = None


class CMSCoveragePrerequisiteDetailsResponse(BaseModel):
    """Detailed CMS coverage prerequisite view."""

    ready: bool
    document_counts: dict[str, int] = Field(default_factory=dict)
    latest_metadata: LatestMetadataResponse | None = None
    skipped: bool = False
    skip_reason: str | None = None


class DeniedClaimsPrerequisiteDetailsResponse(BaseModel):
    """Detailed prerequisite readiness payload."""

    build_corpus: BuildCorpusPrerequisiteDetailsResponse
    icd10: dict[str, Icd10PrerequisiteYearResponse]
    cms_coverage: CMSCoveragePrerequisiteDetailsResponse


class QueueOrganizationResponse(BaseModel):
    """One org currently waiting in the ready queue."""

    org_id: str
    connection_id: str | None = None
    queue_class: str | None = None
    state: str
    execution_id: str | None = None


class DeniedClaimsQueueSectionResponse(BaseModel):
    """Visible ready queue contents and metadata."""

    fresh_org_ids: list[str]
    rerun_org_ids: list[str]
    counts: DeniedClaimsQueueCountsResponse
    organizations: list[QueueOrganizationResponse]


class DeniedClaimsQueueRunningResponse(BaseModel):
    """Running section for the queue endpoint."""

    org_ids: list[str]
    count: int
    organizations: list[RunningOrganizationResponse]


class DeniedClaimsQueueSnapshotResponse(BaseModel):
    """Full queue endpoint response."""

    queue: DeniedClaimsQueueSectionResponse
    running: DeniedClaimsQueueRunningResponse
    active: DeniedClaimsRuntimeActiveResponse
    capacity: DeniedClaimsCapacityResponse
    dispatcher: DeniedClaimsDispatcherResponse


class DeniedClaimsOrgStateResponse(BaseModel):
    """Per-org denied-claims queue/runtime state."""

    model_config = ConfigDict(extra="allow")

    org_id: str
    state: str
    connection_id: str | None = None
    execution_id: str | None = None
    queue_class: str | None = None
    owner_service: str | None = None
    owner_instance_id: str | None = None
    trigger_source: str | None = None
    is_notes: bool | None = None
    frequency: str | None = None
    last_processed_at: str | None = None
    last_enqueued_at: str | None = None
    last_started_at: str | None = None
    last_finished_at: str | None = None
    queued_at: str | None = None
    dispatched_at: str | None = None
    running_at: str | None = None
    updated_at: str | None = None
    last_run_success: bool | None = None
    last_run_outcome: str | None = None
    last_failure_reason: str | None = None
    last_skip_reason: str | None = None
    last_sweep_id: str | None = None
    last_trigger_source: str | None = None
    last_run_id: str | None = None
    times_enqueued: int | None = None
    times_started: int | None = None
    times_completed: int | None = None


class ManualSweepAcceptedResponse(BaseModel):
    """Manual sweep trigger acknowledgement."""

    status: str
    detail: str


class OrgActionResponse(BaseModel):
    """Simple org-scoped action response."""

    status: str
    org_id: str


class EnqueueOrgActionResponse(BaseModel):
    """Single-org enqueue response with workflow execution context when available."""

    status: str
    execution_id: str | None = None
    state: str | None = None
    queue_class: str | None = None


class BulkOrgActionResponse(BaseModel):
    """Bulk org queue action response."""

    status: str
    removed_count: int
    org_ids: list[str]

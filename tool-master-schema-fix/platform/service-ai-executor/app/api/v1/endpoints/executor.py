"""Executor queue-service endpoints."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException, Response, status

from app.models.denied_claims_controls import DeniedClaimsControlsUpdate
from app.models.denied_claims_responses import (
    BulkOrgActionResponse,
    DeniedClaimsControlsResponse,
    DeniedClaimsOrgStateResponse,
    DeniedClaimsPrerequisiteDetailsResponse,
    DeniedClaimsQueueSnapshotResponse,
    DeniedClaimsStatusResponse,
    DeniedClaimsSweepResponse,
    EnqueueOrgActionResponse,
    ManualSweepAcceptedResponse,
    OrgActionResponse,
)
from app.queue.models import EnqueueResult
from app.runtime.app_runtime import (
    get_denied_claims_scheduler_runtime,
    get_denied_claims_service,
    is_denied_claims_dispatcher_running,
    is_denied_claims_scheduler_running,
    start_manual_sweep,
)

router = APIRouter(prefix="/api/v1/executor/denied_claims", tags=["Executor"])


@router.get("/status", response_model=DeniedClaimsStatusResponse)
async def get_status() -> DeniedClaimsStatusResponse:
    """Return the compact denied-claims runtime status."""
    executor_service = get_denied_claims_service()
    return await executor_service.build_status(
        worker_enabled=is_denied_claims_dispatcher_running(),
        scheduler_enabled=is_denied_claims_scheduler_running(),
    )


@router.get("/sweep", response_model=DeniedClaimsSweepResponse)
async def get_last_sweep() -> DeniedClaimsSweepResponse:
    """Return the retained details for the last denied-claims sweep."""
    executor_service = get_denied_claims_service()
    return await executor_service.build_sweep_details()


@router.get(
    "/prerequisites",
    response_model=DeniedClaimsPrerequisiteDetailsResponse,
)
async def get_prerequisite_details() -> DeniedClaimsPrerequisiteDetailsResponse:
    """Return the full denied-claims prerequisite readiness details."""
    executor_service = get_denied_claims_service()
    return await executor_service.build_prerequisite_details()


@router.get("/controls", response_model=DeniedClaimsControlsResponse)
async def get_controls() -> DeniedClaimsControlsResponse:
    """Return the current denied-claims runtime controls."""
    executor_service = get_denied_claims_service()
    return await executor_service.get_controls()


@router.patch("/controls", response_model=DeniedClaimsControlsResponse)
async def update_controls(
    payload: DeniedClaimsControlsUpdate,
) -> DeniedClaimsControlsResponse:
    """Update the mutable denied-claims runtime controls."""
    executor_service = get_denied_claims_service()
    updated = await executor_service.update_controls(
        max_concurrent=payload.max_concurrent,
        scheduler_enabled=payload.scheduler_enabled,
        dispatch_enabled=payload.dispatch_enabled,
        sweep_interval_minutes=payload.sweep_interval_minutes,
    )
    if payload.sweep_interval_minutes is not None:
        await get_denied_claims_scheduler_runtime().refresh_schedule()
    return updated


@router.get("/queue", response_model=DeniedClaimsQueueSnapshotResponse)
async def get_queue() -> DeniedClaimsQueueSnapshotResponse:
    """Return the current ready queue and executor-held org state."""
    queue_service = get_denied_claims_service()
    return await queue_service.get_queue_snapshot(
        worker_enabled=is_denied_claims_dispatcher_running(),
    )


@router.get("/queue/{org_id}", response_model=DeniedClaimsOrgStateResponse)
async def get_queue_org(org_id: str) -> DeniedClaimsOrgStateResponse:
    """Return the retained executor state for one organization."""
    queue_service = get_denied_claims_service()
    state = await queue_service.get_org_state(org_id)
    if state is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Org not found",
        )
    return state


@router.post("/enqueue", response_model=ManualSweepAcceptedResponse)
async def enqueue_all() -> ManualSweepAcceptedResponse:
    """Kick off the scheduler-style eligibility sweep immediately."""
    start_manual_sweep()
    return ManualSweepAcceptedResponse(
        status="accepted",
        detail="scheduler-style sweep triggered",
    )


@router.post("/enqueue/{org_id}", response_model=EnqueueOrgActionResponse)
async def enqueue_org(org_id: str, response: Response) -> EnqueueOrgActionResponse:
    """Enqueue one organization when it is not already active."""
    queue_service = get_denied_claims_service()
    result = await queue_service.enqueue_org(org_id, trigger_source="manual")
    return await _enqueue_response(result, response, queue_service)


@router.delete("/queue", response_model=BulkOrgActionResponse)
async def remove_all_queue_orgs() -> BulkOrgActionResponse:
    """Remove all organizations from executor-owned queue/runtime state."""
    queue_service = get_denied_claims_service()
    return await queue_service.remove_all_queued_orgs()


@router.delete("/queue/{org_id}", response_model=OrgActionResponse)
async def remove_queue_org(org_id: str, force: bool = False) -> OrgActionResponse:
    """Remove one organization from executor-owned queue/runtime state."""
    queue_service = get_denied_claims_service()
    removed = await queue_service.remove_queued_org(org_id, force=force)
    if not removed:
        org_state = await queue_service.get_org_state(org_id)
        state = org_state.get("state") if org_state else None
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=(
                "Org is not removable by executor"
                + (f" (current state: {state})" if state else "")
            ),
        )
    return OrgActionResponse(status="removed", org_id=org_id)


async def _enqueue_response(
    result: EnqueueResult,
    response: Response,
    queue_service,
) -> EnqueueOrgActionResponse:
    if result.accepted:
        response.status_code = status.HTTP_202_ACCEPTED
        org_state = await queue_service.get_org_state(result.org_id)
        return EnqueueOrgActionResponse(
            status=result.reason,
            execution_id=org_state.get("execution_id") if org_state else None,
            state=org_state.get("state") if org_state else None,
            queue_class=org_state.get("queue_class") if org_state else None,
        )

    if result.reason == "already_active":
        org_state = await queue_service.get_org_state(result.org_id)
        state = org_state.get("state") if org_state else "unknown"
        owner_service = org_state.get("owner_service") if org_state else None
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                f"Organization is already active (state={state}"
                + (f", owner_service={owner_service}" if owner_service else "")
                + ")"
            ),
        )
    if result.reason == "missing_connection":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Organization exists but does not have a connection configured",
        )
    if result.reason == "not_found":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Organization not found",
        )
    raise HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail=result.reason,
    )

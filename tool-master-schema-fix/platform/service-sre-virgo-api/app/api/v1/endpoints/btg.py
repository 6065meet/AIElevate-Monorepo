"""Break-the-Glass (BTG) endpoints for managing access requests and audit logs."""

import contextlib
from datetime import datetime, timedelta, timezone
from typing import Annotated, Any, Literal
from uuid import UUID

from fastapi import (
    APIRouter,
    BackgroundTasks,
    Depends,
    HTTPException,
    Query,
    Request,
    status,
)
from library_ai_logging import setup_logging
from pydantic import BaseModel, Field

from app.auth.permissions import (
    require_admin_role,
    require_btg_submitter_or_manager,
    require_manager_role,
)
from app.clients.sre_api_client import (
    GrantResult,
    SREAPIClientProtocol,
    get_sre_api_client,
)
from app.clients.virgo_data_client import VirgoDataClient, get_virgo_data_client
from app.core.config import settings
from app.services.btg_state_machine import (
    BTGStateMachine,
    InvalidTransition,
    get_btg_state_machine,
)
from app.services.slack_service import (
    SlackService,
    get_slack_service,
    resolve_slack_user_id,
)

logger = setup_logging(settings.service_name)

router = APIRouter(tags=["BTG"])

_PAGINATION_SORTING_KEYS = {"page", "page_size", "sort_by", "sort_order"}


# ---------------------------------------------------------------------------
# Slack notification helpers
# ---------------------------------------------------------------------------


async def _resolve_manager_slack_ids(
    tenant_id: str,
    requester_user_id: str,
    data_client: VirgoDataClient,
) -> list[str]:
    """Resolve Slack user IDs for managers relevant to a BTG request.

    Collects managers (is_manager=true in team_has_user) from two sources
    and deduplicates:
    - Teams that the tenant owner (virgo_user_owner_user_id) belongs to
    - Teams that the requester belongs to

    For users without a stored slack_user_id, a live lookup is attempted and
    the result is written back to the user record (best-effort backfill).

    Args:
        tenant_id: UUID of the tenant the BTG request is for.
        requester_user_id: UUID of the user who submitted the request.
        data_client: VirgoDataClient instance.

    Returns:
        Deduplicated list of Slack user ID strings. Empty list on any failure.

    """
    try:
        # Step 1: Determine source user IDs: requester + tenant owner
        source_user_ids: list[str] = [uid for uid in [requester_user_id] if uid]
        try:
            tenant = await data_client.get_entity("tenant", tenant_id)
            owner_id = tenant.get("virgo_user_owner_user_id")
            if owner_id:
                source_user_ids.append(str(owner_id))
        except Exception:
            logger.warning(
                "Could not fetch tenant owner for manager resolution",
                tenant_id=tenant_id,
            )

        # Step 2: Collect all team IDs those users belong to
        all_team_ids: set[str] = set()
        for uid in source_user_ids:
            memberships = await data_client.list_entities(
                "team_has_user", filters={"user_id": f"eq:{uid}"}
            )
            for m in memberships.get("items", []):
                all_team_ids.add(m["team_id"])

        if not all_team_ids:
            return []

        # Step 3: For each team, fetch members with is_manager=true
        slack_ids: list[str] = []
        seen_user_ids: set[str] = set()
        for team_id in all_team_ids:
            managers = await data_client.list_entities(
                "team_has_user",
                filters={"team_id": f"eq:{team_id}", "is_manager": "eq:true"},
            )
            for membership in managers.get("items", []):
                uid = membership["user_id"]
                if uid in seen_user_ids:
                    continue
                seen_user_ids.add(uid)

                user = await data_client.get_entity("user", uid)
                sid = user.get("slack_user_id")

                # Backfill: live-resolve and persist if not already stored
                if not sid:
                    email = user.get("email")
                    if email:
                        sid = await resolve_slack_user_id(email)
                        if sid:
                            with contextlib.suppress(Exception):
                                await data_client.patch_entity(
                                    "user", uid, {"slack_user_id": sid}
                                )

                if sid:
                    slack_ids.append(sid)
                else:
                    logger.warning(
                        "Manager has no Slack user ID, skipping notification",
                        user_email=user.get("email"),
                        team_id=team_id,
                    )
        return slack_ids
    except Exception:
        logger.error(
            "Failed to resolve manager Slack IDs",
            tenant_id=tenant_id,
            exc_info=True,
        )
        return []


async def _resolve_requester_info(
    user_id: str, data_client: VirgoDataClient
) -> tuple[str | None, str]:
    """Resolve requester Slack ID and display name.

    Args:
        user_id: UUID of the requester user.
        data_client: VirgoDataClient instance.

    Returns:
        Tuple of (slack_user_id or None, display name string).

    """
    try:
        user = await data_client.get_entity("user", user_id)
        slack_id = user.get("slack_user_id")
        name = user.get("name") or user.get("email", "Unknown")
        return slack_id, name
    except Exception:
        return None, "Unknown"


# ---------------------------------------------------------------------------
# Request/response schemas
# ---------------------------------------------------------------------------


class BtgRequestCreate(BaseModel):
    """Payload for creating a new BTG request."""

    tenant_id: str
    requester_user_id: str
    priority: Literal["Low", "Medium", "High", "Critical"]
    reason: str = Field(..., min_length=10)
    duration_minutes: int = Field(..., gt=0)
    kubectl_commands: list[str] = Field(default_factory=list)
    kubernetes_services: list[str] = Field(default_factory=list)


_BtgTransitionStatus = Literal[
    "APPROVED",
    "DECLINED",
    "ACTIVE",
    "CLOSED",
    "FAILED",
    "EXPIRED",
    "AUTO_EXPIRED",
]


class BtgRequestPatch(BaseModel):
    """Payload for transitioning a BTG request to a new state."""

    status: _BtgTransitionStatus
    actor_user_id: str | None = None
    context: dict[str, Any] | None = None


class DeclineRequest(BaseModel):
    """Payload for declining a BTG request."""

    reason: str | None = Field(None, description="Optional reason for declining")


# ---------------------------------------------------------------------------
# BTG Requests
# ---------------------------------------------------------------------------


@router.get(
    "/btg_requests",
    response_model=dict[str, Any],
    summary="List BTG requests",
    description="List BTG access requests with pagination and filtering.",
)
async def list_btg_requests(
    request: Request,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=1000)] = 25,
    sort_by: Annotated[str | None, Query()] = None,
    sort_order: Annotated[str, Query(pattern="^(asc|desc)(,(asc|desc))*$")] = "desc",
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)] = None,
) -> dict[str, Any]:
    filters = {
        k: v
        for k, v in request.query_params.items()
        if k not in _PAGINATION_SORTING_KEYS
    }
    try:
        results = await client.list_entities(
            "btg_request", page, page_size, sort_by, sort_order, filters
        )
        return {
            "items": results.get("items", []),
            "total": results.get("total", 0),
            "page": page,
            "page_size": page_size,
        }
    except Exception as e:
        logger.error("Failed to list BTG requests", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to list BTG requests: {e}",
        ) from e


@router.post(
    "/btg_requests",
    response_model=dict[str, Any],
    status_code=status.HTTP_201_CREATED,
    summary="Submit a BTG request",
    description=(
        "Create a new BTG access request in PENDING state "
        "and record a SUBMITTED audit event."
    ),
)
async def create_btg_request(
    body: BtgRequestCreate,
    background_tasks: BackgroundTasks,
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)] = None,
    _state_machine: Annotated[BTGStateMachine, Depends(get_btg_state_machine)] = None,
    slack_service: Annotated[SlackService, Depends(get_slack_service)] = None,
) -> dict[str, Any]:
    try:
        created = await client.create_entity(
            "btg_request",
            {
                **body.model_dump(),
                "status": "PENDING",
            },
        )
    except Exception as e:
        logger.error("Failed to create BTG request", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to create BTG request: {e}",
        ) from e

    # Record the initial SUBMITTED audit log event
    try:
        await client.create_entity(
            "btg_audit_log",
            {
                "btg_request_id": created["id"],
                "actor_user_id": body.requester_user_id,
                "event_type": "SUBMITTED",
                "from_state": None,
                "to_state": "PENDING",
                "context": {},
            },
        )
    except Exception:
        # Audit log failure is non-fatal — the request is already created
        logger.error(
            "Failed to write SUBMITTED audit log",
            exc_info=True,
            metadata={"btg_request_id": created.get("id")},
        )

    # Resolve notification targets synchronously so background task has all data
    manager_slack_ids = await _resolve_manager_slack_ids(
        body.tenant_id, body.requester_user_id, client
    )
    _, requester_name = await _resolve_requester_info(body.requester_user_id, client)
    tenant_name = body.tenant_id  # fallback to ID if lookup fails
    try:
        tenant = await client.get_entity("tenant", body.tenant_id)
        tenant_name = tenant.get("name", body.tenant_id)
    except Exception:
        logger.warning(
            "Could not resolve tenant name for Slack notification",
            tenant_id=body.tenant_id,
        )
    if manager_slack_ids:
        background_tasks.add_task(
            slack_service.send_btg_submitted,
            manager_slack_ids=manager_slack_ids,
            request_id=created.get("short_id", created["id"]),
            tenant_name=tenant_name,
            requester_name=requester_name,
            priority=body.priority,
            justification=body.reason,
        )

    return created


@router.get(
    "/btg_requests/{btg_id}",
    response_model=dict[str, Any],
    summary="Get a BTG request",
)
async def get_btg_request(
    btg_id: UUID,
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)] = None,
) -> dict[str, Any]:
    try:
        return await client.get_entity("btg_request", btg_id)
    except Exception as e:
        logger.error(
            "Failed to get BTG request",
            exc_info=True,
            metadata={"id": str(btg_id)},
        )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to get BTG request: {e}",
        ) from e


@router.patch(
    "/btg_requests/{btg_id}",
    response_model=dict[str, Any],
    summary="Transition a BTG request state",
    description="Apply a validated state transition via the BTG state machine.",
)
async def patch_btg_request(
    btg_id: UUID,
    body: BtgRequestPatch,
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)] = None,
    state_machine: Annotated[BTGStateMachine, Depends(get_btg_state_machine)] = None,
) -> dict[str, Any]:
    # Fetch current state
    try:
        current = await client.get_entity("btg_request", btg_id)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"BTG request '{btg_id}' not found.",
        ) from e

    from_state: str = current["status"]

    try:
        updated = await state_machine.transition(
            btg_request_id=str(btg_id),
            from_state=from_state,
            to_state=body.status,
            actor_user_id=body.actor_user_id,
            context=body.context,
        )
    except InvalidTransition as e:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Invalid state transition: {e.from_state} → {e.to_state}",
        ) from e
    except Exception as e:
        logger.error(
            "BTG state transition failed",
            exc_info=True,
            metadata={"id": str(btg_id)},
        )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"State transition failed: {e}",
        ) from e

    return updated


@router.delete(
    "/btg_requests/{btg_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a BTG request",
    description="Hard-delete a BTG request. Requires Administrator role.",
)
async def delete_btg_request(
    btg_id: UUID,
    _user_teams: Annotated[dict, Depends(require_admin_role)],
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)],
) -> None:
    """Delete a BTG request by ID (admin only)."""
    try:
        await client.delete_entity("btg_request", btg_id)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"BTG request '{btg_id}' not found.",
        ) from e


# ---------------------------------------------------------------------------
# BTG Audit Logs
# ---------------------------------------------------------------------------


@router.get(
    "/btg_audit_logs",
    response_model=dict[str, Any],
    summary="List BTG audit log entries",
)
async def list_btg_audit_logs(
    request: Request,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=1000)] = 25,
    sort_by: Annotated[str | None, Query()] = None,
    sort_order: Annotated[str, Query(pattern="^(asc|desc)(,(asc|desc))*$")] = "desc",
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)] = None,
) -> dict[str, Any]:
    filters = {
        k: v
        for k, v in request.query_params.items()
        if k not in _PAGINATION_SORTING_KEYS
    }
    try:
        results = await client.list_entities(
            "btg_audit_log", page, page_size, sort_by, sort_order, filters
        )
        return {
            "items": results.get("items", []),
            "total": results.get("total", 0),
            "page": page,
            "page_size": page_size,
        }
    except Exception as e:
        logger.error("Failed to list BTG audit logs", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to list BTG audit logs: {e}",
        ) from e


# ---------------------------------------------------------------------------
# BTG reference data (kubectl commands and services)
# Backed by seed tables populated on every data service startup.
# ---------------------------------------------------------------------------


@router.get(
    "/btg_kubectl_commands",
    response_model=dict[str, Any],
    summary="List available kubectl command templates",
)
async def list_btg_kubectl_commands(
    request: Request,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=200)] = 100,
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)] = None,
) -> dict[str, Any]:
    """Return the catalogue of pre-approved kubectl command templates."""
    filters = {
        k: v
        for k, v in request.query_params.items()
        if k not in _PAGINATION_SORTING_KEYS
    }
    try:
        results = await client.list_entities(
            "btg_kubectl_command", page, page_size, None, "asc", filters
        )
        return {
            "items": results.get("items", []),
            "total": results.get("total", 0),
            "page": page,
            "page_size": page_size,
        }
    except Exception as e:
        logger.error("Failed to list BTG kubectl commands", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to list BTG kubectl commands: {e}",
        ) from e


@router.get(
    "/btg_services",
    response_model=dict[str, Any],
    summary="List known Kubernetes services for BTG targeting",
)
async def list_btg_services(
    request: Request,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=200)] = 100,
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)] = None,
) -> dict[str, Any]:
    """Return the list of known Kubernetes services available for BTG requests."""
    filters = {
        k: v
        for k, v in request.query_params.items()
        if k not in _PAGINATION_SORTING_KEYS
    }
    try:
        results = await client.list_entities(
            "btg_service", page, page_size, None, "asc", filters
        )
        return {
            "items": results.get("items", []),
            "total": results.get("total", 0),
            "page": page,
            "page_size": page_size,
        }
    except Exception as e:
        logger.error("Failed to list BTG services", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to list BTG services: {e}",
        ) from e


# ---------------------------------------------------------------------------
# Manager approve / decline endpoints (RBAC-enforced)
# ---------------------------------------------------------------------------


async def _get_user_by_email(data_client: VirgoDataClient, email: str) -> dict:
    """Fetch a user record by email address.

    Args:
        data_client: VirgoDataClient instance.
        email: User email to look up.

    Returns:
        User dict from the data service.

    Raises:
        HTTPException 500: If the user record cannot be found.

    """
    result = await data_client.list_entities(
        "user",
        page=1,
        page_size=1,
        filters={"email": f"eq:{email}"},
    )
    items = result.get("items", [])
    if not items:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Manager user record not found for email: {email}",
        )
    return items[0]


async def _get_user_name(data_client: VirgoDataClient, user_id: str) -> str:
    """Fetch a user's display name by UUID.

    Args:
        data_client: VirgoDataClient instance.
        user_id: UUID of the user.

    Returns:
        User's name, or "Unknown" if the record cannot be found.

    """
    try:
        result = await data_client.list_entities(
            "user",
            page=1,
            page_size=1,
            filters={"id": f"eq:{user_id}"},
        )
        items = result.get("items", [])
        if items:
            return items[0].get("name") or items[0].get("email", "Unknown")
    except Exception:
        logger.warning("Could not look up user name", user_id=user_id)
    return "Unknown"


@router.post(
    "/btg_requests/{request_id}/approve",
    response_model=dict[str, Any],
    summary="Approve a BTG request",
    description=(
        "Transition a PENDING BTG request to APPROVED. "
        "Requires manager role. Returns 409 if already acted on by another manager."
    ),
)
async def approve_btg_request(
    request_id: UUID,
    background_tasks: BackgroundTasks,
    user_teams: Annotated[dict, Depends(require_manager_role)],
    data_client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)],
    sre_client: Annotated[SREAPIClientProtocol, Depends(get_sre_api_client)],
    slack_service: Annotated[SlackService, Depends(get_slack_service)] = None,
) -> dict[str, Any]:
    """Approve a BTG request as a manager with race condition guard.

    Args:
        request_id: UUID of the BTG request to approve.
        background_tasks: FastAPI BackgroundTasks for async Slack notifications.
        user_teams: Manager identity resolved by require_manager_role dependency.
        data_client: VirgoDataClient instance.
        sre_client: SREAPIClientProtocol instance for access provisioning.
        slack_service: SlackService instance for sending notifications.

    Returns:
        Dict with status and approved_by fields.

    Raises:
        HTTPException 404: If the BTG request does not exist.
        HTTPException 409: If the request was already acted on by another manager.
        HTTPException 422: If the request is not in PENDING state.

    """
    manager_email: str = user_teams["email"]

    # 1. Fetch the BTG request
    try:
        current = await data_client.get_entity("btg_request", request_id)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"BTG request '{request_id}' not found.",
        ) from e

    # 2. Check it is still PENDING
    if current.get("status") != "PENDING":
        actor_id = current.get("approved_by_user_id")
        if actor_id:
            actor_name = await _get_user_name(data_client, actor_id)
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"This request was already acted on by {actor_name}",
            )
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=(
                "BTG request is not in PENDING state"
                f" (current: {current.get('status')})"
            ),
        )

    # 3. Resolve manager user record
    manager_user = await _get_user_by_email(data_client, manager_email)
    manager_id: str = manager_user["id"]
    manager_name: str = manager_user.get("name") or manager_email

    # 4. PATCH the request to APPROVED
    now_iso = datetime.now(timezone.utc).isoformat()
    await data_client.patch_entity(
        "btg_request",
        request_id,
        {
            "status": "APPROVED",
            "approved_by_user_id": manager_id,
            "approved_at": now_iso,
        },
    )

    # 5. Soft race guard re-read — verify our update stuck
    # TODO: Soft race guard has a small race window (~ms). For hard atomicity,
    # add a conditional UPDATE endpoint in virgo-data.
    updated = await data_client.get_entity("btg_request", request_id)
    if updated.get("approved_by_user_id") != manager_id:
        actual_actor_id = updated.get("approved_by_user_id")
        actual_name = (
            await _get_user_name(data_client, actual_actor_id)
            if actual_actor_id
            else "another manager"
        )
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"This request was already acted on by {actual_name}",
        )

    # 6. Create audit log entry
    try:
        await data_client.create_entity(
            "btg_audit_log",
            {
                "btg_request_id": str(request_id),
                "actor_user_id": manager_id,
                "event_type": "APPROVED",
                "from_state": "PENDING",
                "to_state": "APPROVED",
                "context": None,
            },
        )
    except Exception:
        # Audit log failure is non-fatal — approval is already persisted
        logger.error(
            "Failed to write APPROVED audit log",
            exc_info=True,
            metadata={"btg_request_id": str(request_id)},
        )

    logger.info(
        "BTG request approved",
        request_id=str(request_id),
        manager_email=manager_email,
        action="APPROVED",
    )

    # 7. Resolve SRE call context: tenant, hosting region, requester email
    sre_context_error: str | None = None
    tenant_platform_id: str | None = None
    tenant_environment: str | None = None
    hosting_region_code: str | None = None
    requester_email_for_sre: str | None = None
    try:
        sre_tenant = await data_client.get_entity("tenant", current["tenant_id"])
        tenant_platform_id = sre_tenant["platform_id"]
        tenant_environment = sre_tenant["environment"]
        hosting_result = await data_client.list_entities(
            "tenant_hosting_region",
            filters={"tenant_id": f"eq:{current['tenant_id']}"},
            page=1,
            page_size=1,
        )
        hosting_items = hosting_result.get("items", [])
        if not hosting_items:
            sre_context_error = "Hosting region not configured for this tenant"
        else:
            hosting_region_code = hosting_items[0]["region_programmatic_name"]
        requester_user = await data_client.get_entity(
            "user", current["requester_user_id"]
        )
        requester_email_for_sre = requester_user.get("email")
    except Exception as e:
        sre_context_error = f"Failed to resolve SRE call context: {e}"
        logger.error(
            "Failed to resolve SRE context for grant",
            request_id=str(request_id),
            error=str(e),
            exc_info=True,
        )

    # 8. SRE API: Grant access synchronously (SREA-01, SREA-04)
    sre_result: GrantResult
    if sre_context_error:
        sre_result = GrantResult(success=False, error=sre_context_error)
    else:
        try:
            sre_result = await sre_client.grant_access(
                customer=tenant_platform_id,
                environment=tenant_environment,
                location=hosting_region_code,
                requester_email=requester_email_for_sre,
            )
        except Exception as e:
            sre_result = GrantResult(success=False, error=str(e))
            logger.error(
                "SRE grant_access call failed",
                request_id=str(request_id),
                error=str(e),
                exc_info=True,
            )

    if sre_result.success:
        access_expires_at = (
            datetime.now(timezone.utc)
            + timedelta(minutes=current.get("duration_minutes", 240))
        ).isoformat()
        await data_client.patch_entity(
            "btg_request",
            request_id,
            {
                "status": "ACTIVE",
                "expires_at": access_expires_at,
            },
        )
        try:
            await data_client.create_entity(
                "btg_audit_log",
                {
                    "btg_request_id": str(request_id),
                    "actor_user_id": None,
                    "event_type": "ACCESS_GRANTED",
                    "from_state": "APPROVED",
                    "to_state": "ACTIVE",
                    "context": {},
                },
            )
        except Exception:
            logger.error(
                "Failed to write ACCESS_GRANTED audit log",
                exc_info=True,
                metadata={"btg_request_id": str(request_id)},
            )
        logger.info(
            "SRE access granted",
            request_id=str(request_id),
        )
        final_status = "ACTIVE"
    else:
        # Grant failed — transition to FAILED
        error_detail = sre_result.error or "SRE API call exception"
        await data_client.patch_entity("btg_request", request_id, {"status": "FAILED"})
        try:
            await data_client.create_entity(
                "btg_audit_log",
                {
                    "btg_request_id": str(request_id),
                    "actor_user_id": None,
                    "event_type": "ACCESS_GRANT_FAILED",
                    "from_state": "APPROVED",
                    "to_state": "FAILED",
                    "context": {"error": error_detail},
                },
            )
        except Exception:
            logger.error(
                "Failed to write ACCESS_GRANT_FAILED audit log",
                exc_info=True,
                metadata={"btg_request_id": str(request_id)},
            )
        logger.error(
            "SRE access grant failed",
            request_id=str(request_id),
            error=error_detail,
        )
        # Notify requester and managers of SRE failure (SLCK-06)
        manager_slack_ids = await _resolve_manager_slack_ids(
            str(current["tenant_id"]),
            str(current.get("requester_user_id", "")),
            data_client,
        )
        requester_slack_id_fail, _ = await _resolve_requester_info(
            str(current.get("requester_user_id", "")), data_client
        )
        tenant_name_fail = str(current.get("tenant_id", ""))
        try:
            tenant_fail = await data_client.get_entity("tenant", current["tenant_id"])
            tenant_name_fail = tenant_fail.get("name", tenant_name_fail)
        except Exception:
            pass
        background_tasks.add_task(
            slack_service.send_btg_sre_failure,
            requester_slack_id=requester_slack_id_fail or "",
            manager_slack_ids=manager_slack_ids,
            request_id=current.get("short_id", str(request_id)),
            tenant_name=tenant_name_fail,
            tenant_id=str(current["tenant_id"]),
        )
        final_status = "FAILED"

    # Dispatch Slack approval notification to requester (fire-and-forget)
    requester_slack_id, _ = await _resolve_requester_info(
        current.get("requester_user_id", ""), data_client
    )
    if requester_slack_id and final_status == "ACTIVE":
        tenant_name = current.get("tenant_id", "")
        try:
            tenant = await data_client.get_entity("tenant", current["tenant_id"])
            tenant_name = tenant.get("name", current.get("tenant_id", ""))
        except Exception:
            logger.warning(
                "Could not resolve tenant name for Slack notification",
                tenant_id=current.get("tenant_id"),
            )
        background_tasks.add_task(
            slack_service.send_btg_approved,
            requester_slack_id=requester_slack_id,
            request_id=current.get("short_id", str(request_id)),
            tenant_name=tenant_name,
            tenant_id=current.get("tenant_id", ""),
            duration=str(current.get("duration_minutes", "")),
            btg_request_id=str(request_id),
        )

    return {"status": final_status, "approved_by": manager_name}


@router.post(
    "/btg_requests/{request_id}/decline",
    response_model=dict[str, Any],
    summary="Decline a BTG request",
    description=(
        "Transition a PENDING BTG request to DECLINED. "
        "Requires manager role. Returns 409 if already acted on by another manager."
    ),
)
async def decline_btg_request(
    request_id: UUID,
    body: DeclineRequest,
    background_tasks: BackgroundTasks,
    user_teams: Annotated[dict, Depends(require_manager_role)],
    data_client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)],
    slack_service: Annotated[SlackService, Depends(get_slack_service)] = None,
) -> dict[str, Any]:
    """Decline a BTG request as a manager with race condition guard.

    Args:
        request_id: UUID of the BTG request to decline.
        body: Optional decline reason.
        background_tasks: FastAPI BackgroundTasks for async Slack notifications.
        user_teams: Manager identity resolved by require_manager_role dependency.
        data_client: VirgoDataClient instance.
        slack_service: SlackService instance for sending notifications.

    Returns:
        Dict with status field.

    Raises:
        HTTPException 404: If the BTG request does not exist.
        HTTPException 409: If the request was already acted on by another manager.
        HTTPException 422: If the request is not in PENDING state.

    """
    manager_email: str = user_teams["email"]

    # 1. Fetch the BTG request
    try:
        current = await data_client.get_entity("btg_request", request_id)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"BTG request '{request_id}' not found.",
        ) from e

    # 2. Check it is still PENDING
    if current.get("status") != "PENDING":
        actor_id = current.get("approved_by_user_id")
        if actor_id:
            actor_name = await _get_user_name(data_client, actor_id)
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"This request was already acted on by {actor_name}",
            )
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=(
                "BTG request is not in PENDING state"
                f" (current: {current.get('status')})"
            ),
        )

    # 3. Resolve manager user record
    manager_user = await _get_user_by_email(data_client, manager_email)
    manager_id: str = manager_user["id"]

    # 4. PATCH the request to DECLINED
    # Note: btg_request schema has no declined_by or decline_reason fields;
    # the reason is stored in the audit log context instead.
    await data_client.patch_entity(
        "btg_request",
        request_id,
        {"status": "DECLINED"},
    )

    # 5. Soft race guard re-read — verify our update stuck
    # TODO: Soft race guard has a small race window (~ms). For hard atomicity,
    # add a conditional UPDATE endpoint in virgo-data.
    updated = await data_client.get_entity("btg_request", request_id)
    if updated.get("status") != "DECLINED":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This request was already acted on by another manager",
        )

    # 6. Create audit log entry (reason stored in context)
    try:
        await data_client.create_entity(
            "btg_audit_log",
            {
                "btg_request_id": str(request_id),
                "actor_user_id": manager_id,
                "event_type": "DECLINED",
                "from_state": "PENDING",
                "to_state": "DECLINED",
                "context": {"reason": body.reason} if body.reason else None,
            },
        )
    except Exception:
        # Audit log failure is non-fatal — decline is already persisted
        logger.error(
            "Failed to write DECLINED audit log",
            exc_info=True,
            metadata={"btg_request_id": str(request_id)},
        )

    logger.info(
        "BTG request declined",
        request_id=str(request_id),
        manager_email=manager_email,
        action="DECLINED",
    )

    # Dispatch Slack notification to requester (fire-and-forget)
    requester_slack_id, _ = await _resolve_requester_info(
        current.get("requester_user_id", ""), data_client
    )
    if requester_slack_id:
        tenant_name = current.get("tenant_id", "")
        try:
            tenant = await data_client.get_entity("tenant", current["tenant_id"])
            tenant_name = tenant.get("name", current.get("tenant_id", ""))
        except Exception:
            logger.warning(
                "Could not resolve tenant name for Slack notification",
                tenant_id=current.get("tenant_id"),
            )
        background_tasks.add_task(
            slack_service.send_btg_declined,
            requester_slack_id=requester_slack_id,
            request_id=current.get("short_id", str(request_id)),
            tenant_name=tenant_name,
            tenant_id=current.get("tenant_id", ""),
            reason=body.reason,
        )

    return {"status": "DECLINED"}


@router.post(
    "/btg_requests/{request_id}/close",
    response_model=dict[str, Any],
    summary="Close active BTG access",
    description=(
        "Revoke active production access via SRE API. "
        "The requester or a manager can close active access."
    ),
)
async def close_btg_request(
    request_id: UUID,
    user_teams: Annotated[dict, Depends(require_btg_submitter_or_manager)],
    data_client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)],
    sre_client: Annotated[SREAPIClientProtocol, Depends(get_sre_api_client)],
) -> dict[str, Any]:
    """Close an ACTIVE BTG request by revoking SRE access.

    Args:
        request_id: UUID of the BTG request to close.
        user_teams: User identity resolved by require_btg_submitter_or_manager.
        data_client: VirgoDataClient instance.
        sre_client: SREAPIClientProtocol instance.

    Returns:
        Dict with status field ("CLOSED" on success, "ACTIVE" with error on failure).

    Raises:
        HTTPException 404: If the BTG request does not exist.
        HTTPException 403: If the current user is not the requester.
        HTTPException 409: If the request is not in ACTIVE state.

    """
    user_email: str = user_teams["email"]

    # 1. Fetch the BTG request
    try:
        btg_request = await data_client.get_entity("btg_request", request_id)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"BTG request '{request_id}' not found.",
        ) from e

    # 2. Check it is ACTIVE
    if btg_request.get("status") != "ACTIVE":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Request is not in ACTIVE state",
        )

    # 3. Resolve closer's user ID and verify ownership
    user_result = await data_client.list_entities(
        "user",
        page=1,
        page_size=1,
        filters={"email": f"eq:{user_email}"},
    )
    user_items = user_result.get("items", [])
    if not user_items:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"User record not found for email: {user_email}",
        )
    current_user_id: str = user_items[0]["id"]

    is_manager = any(t["is_manager"] for t in user_teams.get("teams", []))

    if (
        not is_manager
        and str(btg_request.get("requester_user_id", "")) != current_user_id
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the requester or a manager can close access",
        )

    # 4. Resolve SRE call context: tenant, hosting region, requester email
    try:
        sre_tenant = await data_client.get_entity("tenant", btg_request["tenant_id"])
        hosting_result = await data_client.list_entities(
            "tenant_hosting_region",
            filters={"tenant_id": f"eq:{btg_request['tenant_id']}"},
            page=1,
            page_size=1,
        )
        hosting_items = hosting_result.get("items", [])
        if not hosting_items:
            raise ValueError("Hosting region not configured for this tenant")
        requester_user = await data_client.get_entity(
            "user", btg_request["requester_user_id"]
        )
        revoke_customer = sre_tenant["platform_id"]
        revoke_environment = sre_tenant["environment"]
        revoke_location = hosting_items[0]["region_programmatic_name"]
        revoke_requester_email = requester_user.get("email", "")
    except Exception as e:
        logger.error(
            "Failed to resolve SRE context for revoke",
            request_id=str(request_id),
            error=str(e),
            exc_info=True,
        )
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Cannot revoke access: {e}",
        ) from e

    # 5. Call SRE revoke_access
    revoke_success = False
    try:
        revoke_success = await sre_client.revoke_access(
            customer=revoke_customer,
            environment=revoke_environment,
            location=revoke_location,
            requester_email=revoke_requester_email,
        )
    except Exception as e:
        logger.error(
            "SRE revoke_access call failed",
            request_id=str(request_id),
            error=str(e),
            exc_info=True,
        )

    if revoke_success:
        # 6a. Transition to CLOSED and audit log
        await data_client.patch_entity("btg_request", request_id, {"status": "CLOSED"})
        try:
            await data_client.create_entity(
                "btg_audit_log",
                {
                    "btg_request_id": str(request_id),
                    "actor_user_id": current_user_id,
                    "event_type": "ACCESS_REVOKED",
                    "from_state": "ACTIVE",
                    "to_state": "CLOSED",
                    "context": None,
                },
            )
        except Exception:
            logger.error(
                "Failed to write ACCESS_REVOKED audit log",
                exc_info=True,
                metadata={"btg_request_id": str(request_id)},
            )
        logger.info(
            "BTG access closed",
            request_id=str(request_id),
            user_email=user_email,
        )
        return {"status": "CLOSED"}
    else:
        # 6b. Revoke failed — stay ACTIVE, audit log the failure
        try:
            await data_client.create_entity(
                "btg_audit_log",
                {
                    "btg_request_id": str(request_id),
                    "actor_user_id": current_user_id,
                    "event_type": "ACCESS_REVOKE_FAILED",
                    "from_state": "ACTIVE",
                    "to_state": "ACTIVE",
                    "context": {"error": "SRE revoke call failed"},
                },
            )
        except Exception:
            logger.error(
                "Failed to write ACCESS_REVOKE_FAILED audit log",
                exc_info=True,
                metadata={"btg_request_id": str(request_id)},
            )
        logger.error(
            "BTG revoke failed",
            request_id=str(request_id),
            user_email=user_email,
        )
        return {
            "status": "ACTIVE",
            "error": "Failed to revoke access. Please try again.",
        }

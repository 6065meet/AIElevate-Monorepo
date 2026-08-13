"""Deploy2Dev API endpoints.

Exposes:
- Discovery: open PRs, services, PR impact, build info, active group.
- CRUD: deployment_groups (POST creates + triggers async run; GET lists;
        DELETE admin-only)
        deployments (GET lists child rows; read-only via this API).

Tenant guard scope: ``create_group`` is the only mutating endpoint that
accepts a ``tenant_id`` and is gated by ``_require_ailevate_dev_tenant`` so
that groups can only ever be created for the tenant whose ``platform_id``
matches ``settings.deploy2dev_allowed_platform_id`` (default ``ailevate-dev``).
As a consequence, every row stored in ``deploy2dev_deployment_group`` /
``deploy2dev_deployment`` belongs to that single tenant, so the list/get/
delete and discovery endpoints do not need a per-request tenant guard:
there is no cross-tenant data to expose. ``delete_group`` is additionally
restricted to admins.
"""

from __future__ import annotations

from typing import Annotated, Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from library_ai_logging import setup_logging
from pydantic import BaseModel, Field

from app.auth.permissions import (
    get_current_user_teams,
    require_admin_role,
)
from app.clients.deploy2dev_client import (
    Deploy2DevClient,
    compute_impacted_services,
    get_deploy2dev_client,
)
from app.clients.virgo_data_client import VirgoDataClient, get_virgo_data_client
from app.core.config import settings
from app.services.deploy2dev_orchestrator import (
    ActiveDeploymentError,
    Deploy2DevOrchestrator,
    ImpactMismatchError,
    PrClosedError,
    schedule_run_group,
)

logger = setup_logging(settings.service_name)

router = APIRouter(tags=["Deploy2Dev"])

_PAGINATION_SORTING_KEYS = {"page", "page_size", "sort_by", "sort_order"}


# ---------------------------------------------------------------------------
# Pydantic models
# ---------------------------------------------------------------------------


class DeploymentGroupCreate(BaseModel):
    """Payload for submitting a new Deploy2Dev group."""

    tenant_id: str = Field(..., description="UUID of the target tenant")
    pr_number: str = Field(..., description="PR number or 'main'")
    services: list[str] = Field(..., min_length=1, description="Services to deploy")


# ---------------------------------------------------------------------------
# Tenant guard
# ---------------------------------------------------------------------------


async def _require_ailevate_dev_tenant(
    tenant_id: str,
    data_client: VirgoDataClient,
) -> dict[str, Any]:
    """Load the tenant and 403 if its platform_id is not the allowed value."""
    try:
        tenant = await data_client.get_entity("tenant", tenant_id)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Tenant not found: {tenant_id}",
        ) from exc
    if tenant.get("platform_id") != settings.deploy2dev_allowed_platform_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=(
                f"Deploy2Dev is restricted to platform_id="
                f"{settings.deploy2dev_allowed_platform_id}"
            ),
        )
    return tenant


# ---------------------------------------------------------------------------
# Discovery endpoints
# ---------------------------------------------------------------------------


@router.get("/deploy2dev/services", response_model=dict[str, Any])
async def list_services(
    deploy_client: Annotated[Deploy2DevClient, Depends(get_deploy2dev_client)],
) -> dict[str, Any]:
    """Return the discovered services and their AzDO PR trigger paths."""
    trigger_map = await deploy_client.discover_services_with_triggers()
    return {"services": sorted(trigger_map.keys()), "trigger_map": trigger_map}


@router.get("/deploy2dev/prs", response_model=dict[str, Any])
async def list_open_prs(
    deploy_client: Annotated[Deploy2DevClient, Depends(get_deploy2dev_client)],
) -> dict[str, Any]:
    """Return open PRs from the platform repo plus a synthetic 'main' entry."""
    prs = await deploy_client.fetch_open_prs()
    return {"items": prs, "total": len(prs)}


@router.get("/deploy2dev/pr_impact", response_model=dict[str, Any])
async def pr_impact(
    pr_number: Annotated[str, Query(..., description="PR number or 'main'")],
    deploy_client: Annotated[Deploy2DevClient, Depends(get_deploy2dev_client)],
) -> dict[str, Any]:
    """Return services impacted by the changes in `pr_number`.

    For `main`, returns every discovered service (no PR file diff).
    """
    trigger_map = await deploy_client.discover_services_with_triggers()
    if pr_number == "main":
        return {
            "pr_number": pr_number,
            "branch": "main",
            "files": [],
            "services": sorted(trigger_map.keys()),
        }
    files = await deploy_client.get_pr_files(pr_number)
    branch = await deploy_client.get_pr_branch(pr_number) or f"PR-{pr_number}"
    services = compute_impacted_services(files, trigger_map)
    return {
        "pr_number": pr_number,
        "branch": branch,
        "files": files,
        "services": services,
    }


@router.get("/deploy2dev/build_info", response_model=dict[str, Any])
async def build_info(
    service: Annotated[str, Query(...)],
    pr_number: Annotated[str, Query(...)],
    deploy_client: Annotated[Deploy2DevClient, Depends(get_deploy2dev_client)],
) -> dict[str, Any]:
    """Resolve build_id / commit_sha / branch_name for `service`@`pr_number`."""
    info = await deploy_client.fetch_build_info(service, pr_number)
    return {"service": service, "pr_number": pr_number, **info}


@router.get("/deploy2dev/active", response_model=dict[str, Any] | None)
async def get_active(
    data_client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)],
    deploy_client: Annotated[Deploy2DevClient, Depends(get_deploy2dev_client)],
) -> dict[str, Any] | None:
    """Return the currently in-progress group, or null."""
    orchestrator = Deploy2DevOrchestrator(data_client, deploy_client)
    return await orchestrator.get_active_group()


# ---------------------------------------------------------------------------
# Deployment groups CRUD
# ---------------------------------------------------------------------------


@router.get("/deploy2dev_deployment_groups", response_model=dict[str, Any])
async def list_groups(
    request: Request,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=1000)] = 25,
    sort_by: Annotated[str | None, Query()] = "created_at",
    sort_order: Annotated[str, Query(pattern="^(asc|desc)(,(asc|desc))*$")] = "desc",
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)] = None,
) -> dict[str, Any]:
    """List Deploy2Dev groups with pagination/filtering."""
    filters = {
        k: v
        for k, v in request.query_params.items()
        if k not in _PAGINATION_SORTING_KEYS
    }
    try:
        results = await client.list_entities(
            "deploy2dev_deployment_group",
            page,
            page_size,
            sort_by,
            sort_order,
            filters,
        )
        return {
            "items": results.get("items", []),
            "total": results.get("total", 0),
            "page": page,
            "page_size": page_size,
        }
    except Exception as exc:
        logger.error("Failed to list Deploy2Dev groups", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to list deployment groups: {exc}",
        ) from exc


@router.get("/deploy2dev_deployment_groups/{group_id}", response_model=dict[str, Any])
async def get_group(
    group_id: UUID,
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)],
) -> dict[str, Any]:
    """Fetch a single deployment group."""
    try:
        return await client.get_entity("deploy2dev_deployment_group", group_id)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Group not found: {group_id}",
        ) from exc


@router.post(
    "/deploy2dev_deployment_groups",
    response_model=dict[str, Any],
    status_code=status.HTTP_201_CREATED,
)
async def create_group(
    body: DeploymentGroupCreate,
    user_teams: Annotated[dict, Depends(get_current_user_teams)],
    data_client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)],
    deploy_client: Annotated[Deploy2DevClient, Depends(get_deploy2dev_client)],
) -> dict[str, Any]:
    """Submit a new multi-service Deploy2Dev group and start orchestration."""
    if not user_teams.get("user_id"):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authenticated user could not be resolved",
        )

    await _require_ailevate_dev_tenant(body.tenant_id, data_client)

    orchestrator = Deploy2DevOrchestrator(data_client, deploy_client)
    try:
        group = await orchestrator.submit_group(
            tenant_id=UUID(body.tenant_id),
            requester_user_id=UUID(user_teams["user_id"]),
            requester_email=user_teams.get("email", ""),
            pr_number=body.pr_number,
            services=body.services,
        )
    except ActiveDeploymentError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail=str(exc)
        ) from exc
    except PrClosedError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail=str(exc)
        ) from exc
    except ImpactMismatchError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail=str(exc)
        ) from exc
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)
        ) from exc

    schedule_run_group(orchestrator, group["id"])
    return group


@router.delete(
    "/deploy2dev_deployment_groups/{group_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def delete_group(
    group_id: UUID,
    _user_teams: Annotated[dict, Depends(require_admin_role)],
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)],
) -> None:
    """Admin-only: delete a deployment group and its child rows (cascade)."""
    try:
        await client.delete_entity("deploy2dev_deployment_group", group_id)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to delete group: {exc}",
        ) from exc


# ---------------------------------------------------------------------------
# Deployments (child rows) — read-only
# ---------------------------------------------------------------------------


@router.get("/deploy2dev_deployments", response_model=dict[str, Any])
async def list_deployments(
    request: Request,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=1000)] = 100,
    sort_by: Annotated[str | None, Query()] = "created_at",
    sort_order: Annotated[str, Query(pattern="^(asc|desc)(,(asc|desc))*$")] = "asc",
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)] = None,
) -> dict[str, Any]:
    """List per-service deployment rows."""
    filters = {
        k: v
        for k, v in request.query_params.items()
        if k not in _PAGINATION_SORTING_KEYS
    }
    try:
        results = await client.list_entities(
            "deploy2dev_deployment", page, page_size, sort_by, sort_order, filters
        )
        return {
            "items": results.get("items", []),
            "total": results.get("total", 0),
            "page": page,
            "page_size": page_size,
        }
    except Exception as exc:
        logger.error("Failed to list Deploy2Dev deployments", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to list deployments: {exc}",
        ) from exc


@router.get("/deploy2dev_deployments/{deployment_id}", response_model=dict[str, Any])
async def get_deployment(
    deployment_id: UUID,
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)],
) -> dict[str, Any]:
    """Fetch a single deployment row."""
    try:
        return await client.get_entity("deploy2dev_deployment", deployment_id)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Deployment not found: {deployment_id}",
        ) from exc

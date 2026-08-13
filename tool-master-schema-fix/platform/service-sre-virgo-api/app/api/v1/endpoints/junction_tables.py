"""Passthrough list endpoints for team junction tables.

These expose team_has_user and team_has_role records through the API service
so the frontend can fetch membership and role-assignment data without
calling the data service directly.
"""

from typing import Annotated, Any

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from library_ai_logging import setup_logging

from app.auth.permissions import get_current_user_teams
from app.clients.virgo_data_client import VirgoDataClient, get_virgo_data_client
from app.core.config import settings

logger = setup_logging(settings.service_name)

_PAGINATION_SORTING = {"page", "page_size", "sort_by", "sort_order"}

router = APIRouter(tags=["Team Memberships"])


@router.get("/team_has_users", response_model=dict[str, Any])
async def list_team_has_users(
    request: Request,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=1000)] = 50,
    sort_by: Annotated[str | None, Query()] = None,
    sort_order: Annotated[str, Query(pattern="^(asc|desc)(,(asc|desc))*$")] = "asc",
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)] = None,
    _user: Annotated[dict, Depends(get_current_user_teams)] = None,
) -> dict[str, Any]:
    """List team_has_user records with pagination and filtering."""
    filters = {
        k: v for k, v in request.query_params.items() if k not in _PAGINATION_SORTING
    }
    try:
        results = await client.list_entities(
            "team_has_user", page, page_size, sort_by, sort_order, filters
        )
        return {
            "items": results.get("items", []),
            "total": results.get("total", 0),
            "page": page,
            "page_size": page_size,
        }
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to list team members: {str(e)}",
        ) from e


@router.get("/team_has_roles", response_model=dict[str, Any])
async def list_team_has_roles(
    request: Request,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=1000)] = 50,
    sort_by: Annotated[str | None, Query()] = None,
    sort_order: Annotated[str, Query(pattern="^(asc|desc)(,(asc|desc))*$")] = "asc",
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)] = None,
    _user: Annotated[dict, Depends(get_current_user_teams)] = None,
) -> dict[str, Any]:
    """List team_has_role records with pagination and filtering."""
    filters = {
        k: v for k, v in request.query_params.items() if k not in _PAGINATION_SORTING
    }
    try:
        results = await client.list_entities(
            "team_has_role", page, page_size, sort_by, sort_order, filters
        )
        return {
            "items": results.get("items", []),
            "total": results.get("total", 0),
            "page": page,
            "page_size": page_size,
        }
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to list team role assignments: {str(e)}",
        ) from e

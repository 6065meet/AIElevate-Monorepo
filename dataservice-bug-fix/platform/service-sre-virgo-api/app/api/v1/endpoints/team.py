"""Team management endpoints for Virgo API."""

import logging
from typing import Annotated, Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.clients.virgo_data_client import VirgoDataClient, get_virgo_data_client
from app.models import Team
from app.utils import create_input_schema, create_patch_schema

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/teams", tags=["Teams"])

# Dynamically create input schemas
TeamCreate = create_input_schema(Team, "TeamCreate", {"id", "created_at", "updated_at"})
TeamUpdate = create_input_schema(Team, "TeamUpdate", {"id", "created_at", "updated_at"})
TeamPatch = create_patch_schema(Team, "TeamPatch", {"id", "created_at", "updated_at"})


@router.post(
    "",
    status_code=status.HTTP_201_CREATED,
    response_model=Team,
)
async def create_team(
    team_data: TeamCreate,
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)],
) -> Team:
    """Create a new team.

    Args:
        team_data: Team information to create
        client: Virgo Data Service client

    Returns:
        Created team with assigned ID

    Raises:
        HTTPException: If creation fails

    """
    try:
        result = await client.create_entity(
            "team",
            team_data.model_dump(
                mode='json', exclude={'id', 'created_at', 'updated_at'}
            ),
        )
        return Team(**result)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to create team: {str(e)}",
        ) from e


@router.get(
    "/{team_id}",
    response_model=Team,
)
async def get_team(
    team_id: UUID,
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)],
) -> Team:
    """Retrieve a specific team by ID.

    Args:
        team_id: Unique identifier of the team
        client: Virgo Data Service client

    Returns:
        Team details

    Raises:
        HTTPException: If team not found or retrieval fails

    """
    try:
        result = await client.get_entity("team", team_id)
        if not result:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Team {team_id} not found",
            )
        return Team(**result)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to retrieve team: {str(e)}",
        ) from e


@router.get(
    "",
    response_model=dict[str, Any],
)
async def list_teams(
    skip: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    tenant_id: Annotated[UUID | None, Query()] = None,
    client: Annotated[
        VirgoDataClient, Depends(get_virgo_data_client)
    ] = None,
) -> dict[str, Any]:
    """List teams with optional filtering.

    Args:
        skip: Number of records to skip (pagination)
        limit: Maximum number of records to return
        tenant_id: Filter by tenant ID
        client: Virgo Data Service client

    Returns:
        Paginated response with items, total count, skip, and limit

    """
    filters = {}
    if tenant_id:
        filters["tenant_id"] = str(tenant_id)

    try:
        results = await client.list_entities("team", skip, limit, filters)
        items = results.get("items", [])
        return {
            "items": [Team(**item) for item in items],
            "total": results.get("total", len(items)),
            "skip": skip,
            "limit": limit,
        }
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to list teams: {str(e)}",
        ) from e


@router.put(
    "/{team_id}",
    response_model=Team,
)
async def update_team(
    team_id: UUID,
    team_data: TeamUpdate,
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)],
) -> Team:
    """Update an existing team.

    Args:
        team_id: Unique identifier of the team to update
        team_data: Updated team information
        client: Virgo Data Service client

    Returns:
        Updated team details

    Raises:
        HTTPException: If team not found or update fails

    """
    try:
        result = await client.update_entity(
            "team",
            team_id,
            team_data.model_dump(
                mode='json', exclude={'id', 'created_at', 'updated_at'}
            ),
        )
        if not result:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Team {team_id} not found",
            )
        return Team(**result)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to update team: {str(e)}",
        ) from e


@router.patch(
    "/{team_id}",
    response_model=Team,
)
async def patch_team(
    team_id: UUID,
    team_data: TeamPatch,
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)],
) -> Team:
    """Patch team with partial data.

    Only the fields provided in team_data will be updated.
    Other fields remain unchanged.

    Args:
        team_id: Unique identifier of the team to update
        team_data: Partial team information to update
        client: Virgo Data Service client

    Returns:
        Updated team details

    Raises:
        HTTPException: If team not found or update fails

    """
    try:
        result = await client.patch_entity(
            "team",
            team_id,
            team_data.model_dump(
                mode='json',
                exclude_unset=True,
                exclude={'id', 'created_at', 'updated_at'},
            ),
        )
        if not result:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Team {team_id} not found",
            )
        return Team(**result)
    except HTTPException:
        raise
    except Exception as e:
        logger.error(
            "Failed to patch team",
            error_type=type(e).__name__,
            error_message=str(e),
            team_id=str(team_id),
            exc_info=True,
        )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to patch team: {str(e)}",
        ) from e


@router.delete(
    "/{team_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def delete_team(
    team_id: UUID,
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)],
) -> None:
    """Delete a team.

    Args:
        team_id: Unique identifier of the team to delete
        client: Virgo Data Service client

    Raises:
        HTTPException: If team not found or deletion fails

    """
    try:
        success = await client.delete_entity("team", team_id)
        if not success:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Team {team_id} not found",
            )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to delete team: {str(e)}",
        ) from e

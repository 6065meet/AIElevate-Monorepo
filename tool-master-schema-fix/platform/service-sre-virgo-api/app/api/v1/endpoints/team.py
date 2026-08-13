"""Team management endpoints for Virgo API."""

from typing import Annotated, Any
from uuid import UUID

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Query,
    Request,
    status,
)
from library_ai_logging import setup_logging
from pydantic import BaseModel

from app.auth.permissions import get_current_user_teams, require_admin_role
from app.clients.virgo_data_client import VirgoDataClient, get_virgo_data_client
from app.core.config import settings
from app.models import Team
from app.utils import create_input_schema, create_patch_schema

logger = setup_logging(settings.service_name)

router = APIRouter(prefix="/teams", tags=["Teams"])

# Dynamically create input schemas
TeamCreate = create_input_schema(Team, "TeamCreate", {"id", "created_at", "updated_at"})
TeamUpdate = create_input_schema(Team, "TeamUpdate", {"id", "created_at", "updated_at"})
TeamPatch = create_patch_schema(Team, "TeamPatch", {"id", "created_at", "updated_at"})


class UserMembership(BaseModel):
    """A single user membership entry with optional manager flag."""

    user_id: UUID
    is_manager: bool = False


class TeamUserSync(BaseModel):
    """Payload for syncing team user memberships."""

    user_memberships: list[UserMembership]


class TeamRoleSync(BaseModel):
    """Payload for syncing team role assignments."""

    role_ids: list[UUID]


@router.post(
    "",
    status_code=status.HTTP_201_CREATED,
    response_model=Team,
)
async def create_team(
    team_data: TeamCreate,
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)],
    _admin: Annotated[dict, Depends(require_admin_role)],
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
                mode="json", exclude={"id", "created_at", "updated_at"}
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
    _user: Annotated[dict, Depends(get_current_user_teams)],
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
    summary="List teams",
    description="""List teams with pagination, filtering, and sorting.

**Pagination:**
- `page`: Page number (default: 1, min: 1)
- `page_size`: Items per page (default: 50, min: 1, max: 100)

**Sorting:**
- `sort_by`: Field name(s) to sort by (optional).
  Use comma-separated for multiple: `name,created_at`
- `sort_order`: Sort direction(s) - 'asc' or 'desc' (default: 'asc').
  Use comma-separated to match fields: `asc,desc`
- If one order is provided for multiple fields, it applies to all fields
- Sorting is applied left-to-right (first field is primary sort)

**Filtering:**
Any field can be filtered using the format: `field=operator:value`

Available operators:
- `eq:value` - Equal (default if no operator specified)
- `ne:value` - Not equal
- `gt:value` - Greater than
- `gte:value` - Greater than or equal
- `lt:value` - Less than
- `lte:value` - Less than or equal
- `contains:value` - Case-insensitive text search
- `in:val1,val2,val3` - Value in list

**Examples:**
- `?page=1&page_size=20`
- `?sort_by=name&sort_order=asc`
- `?sort_by=tenant_id,name&sort_order=asc,asc`
- `?tenant_id=eq:123e4567-e89b-12d3-a456-426614174000`
- `?name=contains:Engineering`
- `?tenant_id=eq:123e4567-e89b-12d3-a456-426614174000&sort_by=created_at`
  `&sort_order=desc`

**Available filter fields:** id, name, description, tenant_id,
created_at, updated_at
    """,
)
async def list_teams(
    request: Request,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=1000)] = 50,
    sort_by: Annotated[str | None, Query()] = None,
    sort_order: Annotated[str, Query(pattern="^(asc|desc)(,(asc|desc))*$")] = "asc",
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)] = None,
    _user: Annotated[dict, Depends(get_current_user_teams)] = None,
) -> dict[str, Any]:
    """List teams with pagination, filtering, and sorting.

    Args:
        request: FastAPI Request object for extracting dynamic filters
        page: Page number (1-indexed)
        page_size: Number of records per page
        sort_by: Field name to sort by
        sort_order: Sort direction (asc/desc)
        client: Virgo Data Service client

    Returns:
        Paginated response with items, total count, page, and page_size

    """
    # Extract filter parameters from query string
    pagination_sorting_params = {"page", "page_size", "sort_by", "sort_order"}
    filters = {
        key: value
        for key, value in request.query_params.items()
        if key not in pagination_sorting_params
    }

    try:
        results = await client.list_entities(
            "team", page, page_size, sort_by, sort_order, filters
        )
        items = results.get("items", [])
        return {
            "items": [Team(**item) for item in items],
            "total": results.get("total", len(items)),
            "page": page,
            "page_size": page_size,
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
    _admin: Annotated[dict, Depends(require_admin_role)],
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
                mode="json", exclude={"id", "created_at", "updated_at"}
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
    _admin: Annotated[dict, Depends(require_admin_role)],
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
                mode="json",
                exclude_unset=True,
                exclude={"id", "created_at", "updated_at"},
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
    _admin: Annotated[dict, Depends(require_admin_role)],
) -> None:
    """Delete a team.

    Args:
        team_id: Unique identifier of the team to delete
        client: Virgo Data Service client

    Raises:
        HTTPException: If team not found, deletion fails, or the team is
            the protected 'Administrators' team.

    """
    try:
        team = await client.get_entity("team", team_id)
        if not team:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Team {team_id} not found",
            )
        if team.get("name") == "Administrators":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="The 'Administrators' team is protected and cannot be deleted.",
            )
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


@router.put(
    "/{team_id}/users",
    response_model=list[dict[str, Any]],
    status_code=status.HTTP_200_OK,
    summary="Sync team user memberships",
    description=(
        "Replaces the team's user memberships with the provided list. "
        "Memberships in the new list that are not yet assigned are added. "
        "Memberships currently assigned but not in the new list are removed. "
        "The is_manager flag is set on newly created memberships."
    ),
)
async def sync_team_users(
    team_id: UUID,
    body: TeamUserSync,
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)],
    _admin: Annotated[dict, Depends(require_admin_role)],
) -> list[dict[str, Any]]:
    """Sync user memberships for a team.

    Args:
        team_id: UUID of the team.
        body: Sync payload listing target user UUIDs with manager flags.
        client: Virgo Data Service client.

    Returns:
        Current user memberships after sync.

    Raises:
        HTTPException: If sync fails.

    """
    try:
        # Fetch current memberships
        current_result = await client.list_entities(
            "team_has_user",
            page=1,
            page_size=1000,
            filters={"team_id": f"eq:{team_id}"},
        )
        current_items = current_result.get("items", [])
        current_user_ids = {UUID(item["user_id"]) for item in current_items}

        target_user_ids = {m.user_id for m in body.user_memberships}
        membership_map = {m.user_id: m.is_manager for m in body.user_memberships}

        # Fetch team once for all Administrators guards
        team = await client.get_entity("team", team_id)
        is_administrators = team is not None and team.get("name") == "Administrators"

        # Guard: 'Administrators' team must always have at least one member.
        if is_administrators and not target_user_ids:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="The 'Administrators' team must have at least one member.",
            )

        # Guard: 'Administrators' team manager must always be the first user.
        if is_administrators and body.user_memberships:
            managers = [m for m in body.user_memberships if m.is_manager]
            if len(managers) != 1:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="The 'Administrators' team must have exactly one manager.",
                )
            first_user_result = await client.list_entities(
                "user",
                page=1,
                page_size=1,
                sort_by="created_at",
                sort_order="asc",
            )
            first_user_items = first_user_result.get("items", [])
            if first_user_items:
                first_user_id = UUID(first_user_items[0]["id"])
                if managers[0].user_id != first_user_id:
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail=(
                            "The 'Administrators' team manager must be the "
                            "first user (earliest created account)."
                        ),
                    )

        # Add new memberships
        to_add = target_user_ids - current_user_ids
        for user_id in to_add:
            await client.create_entity(
                "team_has_user",
                {
                    "team_id": str(team_id),
                    "user_id": str(user_id),
                    "is_manager": membership_map[user_id],
                },
            )

        # Remove stale memberships
        to_remove = current_user_ids - target_user_ids
        for user_id in to_remove:
            await client.delete_team_membership(team_id, user_id)

        # Return updated memberships
        updated_result = await client.list_entities(
            "team_has_user",
            page=1,
            page_size=1000,
            filters={"team_id": f"eq:{team_id}"},
        )
        return updated_result.get("items", [])
    except HTTPException:
        raise
    except Exception as e:
        logger.error(
            "Failed to sync team users",
            team_id=str(team_id),
            error_type=type(e).__name__,
            error_message=str(e),
            exc_info=True,
        )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to sync team users: {str(e)}",
        ) from e


@router.put(
    "/{team_id}/roles",
    response_model=list[dict[str, Any]],
    status_code=status.HTTP_200_OK,
    summary="Sync team role assignments",
    description=(
        "Replaces the team's role assignments with the provided list. "
        "Roles in the new list that are not yet assigned are added. "
        "Roles currently assigned but not in the new list are removed."
    ),
)
async def sync_team_roles(
    team_id: UUID,
    body: TeamRoleSync,
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)],
    _admin: Annotated[dict, Depends(require_admin_role)],
) -> list[dict[str, Any]]:
    """Sync role assignments for a team.

    Args:
        team_id: UUID of the team.
        body: Sync payload listing target role UUIDs.
        client: Virgo Data Service client.

    Returns:
        Current role assignments after sync.

    Raises:
        HTTPException: If sync fails.

    """
    try:
        # Fetch current assignments
        current_result = await client.list_entities(
            "team_has_role",
            page=1,
            page_size=1000,
            filters={"team_id": f"eq:{team_id}"},
        )
        current_items = current_result.get("items", [])
        current_role_ids = {UUID(item["role_id"]) for item in current_items}

        target_role_ids = set(body.role_ids)

        # Add new assignments
        to_add = target_role_ids - current_role_ids
        for role_id in to_add:
            await client.create_entity(
                "team_has_role",
                {"team_id": str(team_id), "role_id": str(role_id)},
            )

        # Remove stale assignments
        to_remove = current_role_ids - target_role_ids
        for role_id in to_remove:
            await client.delete_team_role_assignment(team_id, role_id)

        # Return updated assignments
        updated_result = await client.list_entities(
            "team_has_role",
            page=1,
            page_size=1000,
            filters={"team_id": f"eq:{team_id}"},
        )
        return updated_result.get("items", [])
    except HTTPException:
        raise
    except Exception as e:
        logger.error(
            "Failed to sync team roles",
            team_id=str(team_id),
            error_type=type(e).__name__,
            error_message=str(e),
            exc_info=True,
        )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to sync team roles: {str(e)}",
        ) from e

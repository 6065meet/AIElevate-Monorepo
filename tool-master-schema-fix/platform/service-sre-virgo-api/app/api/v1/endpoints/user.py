"""User management endpoints for Virgo API."""

from typing import Annotated, Any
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
from library_ai_logging.logging_config import setup_logging
from pydantic import BaseModel

from app.auth.permissions import get_current_user_teams, require_admin_role
from app.clients.virgo_data_client import VirgoDataClient, get_virgo_data_client
from app.core.config import settings
from app.models import User
from app.services.slack_service import resolve_slack_user_id
from app.utils import create_input_schema, create_patch_schema

logger = setup_logging(settings.service_name)
router = APIRouter(prefix="/users", tags=["Users"])

# Dynamically create input schemas
UserCreate = create_input_schema(User, "UserCreate", {"id", "created_at", "updated_at"})
UserUpdate = create_input_schema(User, "UserUpdate", {"id", "created_at", "updated_at"})
UserPatch = create_patch_schema(User, "UserPatch", {"id", "created_at", "updated_at"})


class UserTeamSync(BaseModel):
    """Payload for syncing a user's team memberships."""

    team_ids: list[UUID]


async def _resolve_and_update_slack_id(
    user_id: str, email: str, data_client: VirgoDataClient
) -> None:
    """Resolve Slack user ID from email and update the user record. Best-effort.

    Runs as a background task after user create or update. Failures are logged
    but do not affect the user record or the original API response.

    Args:
        user_id: UUID string of the user to update.
        email: Email address to resolve Slack user ID for.
        data_client: VirgoDataClient instance.

    """
    slack_id = await resolve_slack_user_id(email)
    if slack_id:
        try:
            await data_client.patch_entity("user", user_id, {"slack_user_id": slack_id})
            logger.info(
                "Updated user slack_user_id",
                user_id=user_id,
                slack_user_id=slack_id,
            )
        except Exception as e:
            logger.warning(
                "Failed to update user slack_user_id",
                user_id=user_id,
                error=str(e),
            )


@router.post(
    "",
    status_code=status.HTTP_201_CREATED,
    response_model=User,
)
async def create_user(
    user_data: UserCreate,
    background_tasks: BackgroundTasks,
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)],
    _admin: Annotated[dict, Depends(require_admin_role)],
) -> User:
    """Create a new Virgo user.

    Args:
        user_data: User information to create
        background_tasks: FastAPI BackgroundTasks for async Slack ID resolution.
        client: Virgo Data Service client

    Returns:
        Created user with assigned ID

    Raises:
        HTTPException: If creation fails

    """
    try:
        result = await client.create_entity(
            "user",
            user_data.model_dump(
                mode="json", exclude={"id", "created_at", "updated_at"}
            ),
        )
        created_user = User(**result)
        background_tasks.add_task(
            _resolve_and_update_slack_id,
            str(created_user.id),
            created_user.email,
            client,
        )
        return created_user
    except Exception as e:
        logger.error(
            "Failed to create user",
            error_type=type(e).__name__,
            error_message=str(e),
            user_email=user_data.email,
            exc_info=True,
        )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to create user: {str(e)}",
        ) from e


@router.get(
    "/{user_id}",
    response_model=User,
)
async def get_user(
    user_id: UUID,
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)],
    _user: Annotated[dict, Depends(get_current_user_teams)],
) -> User:
    """Retrieve a specific user by ID.

    Args:
        user_id: Unique identifier of the user
        client: Virgo Data Service client

    Returns:
        User details

    Raises:
        HTTPException: If user not found or retrieval fails

    """
    try:
        result = await client.get_entity("user", user_id)
        if not result:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"User {user_id} not found",
            )
        return User(**result)
    except HTTPException:
        raise
    except Exception as e:
        logger.error(
            "Failed to retrieve user",
            error_type=type(e).__name__,
            error_message=str(e),
            user_id=str(user_id),
            exc_info=True,
        )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to retrieve user: {str(e)}",
        ) from e


@router.get(
    "",
    response_model=dict[str, Any],
    summary="List users",
    description="""List users with pagination, filtering, and sorting.

**Pagination:**
- `page`: Page number (default: 1, min: 1)
- `page_size`: Items per page (default: 50, min: 1, max: 1000)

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
- `?sort_by=created_at&sort_order=desc`
- `?sort_by=status,name&sort_order=asc,asc`
  (sort by status ascending, then name ascending)
- `?sort_by=status,created_at&sort_order=asc,desc`
- `?status=eq:Active`
- `?name=contains:John`
- `?email=contains:@ailevate.com`
- `?status=in:Active,Inactive&sort_by=name&page=1`

**Available filter fields:** id, name, email, status, last_sign_in_at,
created_at, updated_at
    """,
)
async def list_users(
    request: Request,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=1000)] = 50,
    sort_by: Annotated[str | None, Query()] = None,
    sort_order: Annotated[str, Query(pattern="^(asc|desc)(,(asc|desc))*$")] = "asc",
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)] = None,
    _user: Annotated[dict, Depends(get_current_user_teams)] = None,
) -> dict[str, Any]:
    """List users with pagination, filtering, and sorting.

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
            "user", page, page_size, sort_by, sort_order, filters
        )
        # Convert items to User models while preserving pagination metadata
        items = results.get("items", [])
        return {
            "items": [User(**item) for item in items],
            "total": results.get("total", len(items)),
            "page": page,
            "page_size": page_size,
        }
    except Exception as e:
        logger.error(
            "Failed to list users",
            error_type=type(e).__name__,
            error_message=str(e),
            page=page,
            page_size=page_size,
            filters=filters,
            exc_info=True,
        )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to list users: {str(e)}",
        ) from e


@router.put(
    "/{user_id}",
    response_model=User,
)
async def update_user(
    user_id: UUID,
    user_data: UserUpdate,
    background_tasks: BackgroundTasks,
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)],
    _admin: Annotated[dict, Depends(require_admin_role)],
) -> User:
    """Update an existing user.

    Args:
        user_id: Unique identifier of the user to update
        user_data: Updated user information
        background_tasks: FastAPI BackgroundTasks for async Slack ID resolution.
        client: Virgo Data Service client

    Returns:
        Updated user details

    Raises:
        HTTPException: If user not found or update fails

    """
    try:
        # Check if attempting to deactivate the primary administrator account
        user_dict = user_data.model_dump(
            mode="json", exclude={"id", "created_at", "updated_at"}
        )
        if user_dict.get("status") == "Inactive":
            # Get the first user (primary admin)
            first_user = await client.list_entities(
                "user", page=1, page_size=1, sort_by="created_at", sort_order="asc"
            )
            if first_user.get("items") and first_user["items"][0]["id"] == str(user_id):
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Cannot deactivate the primary administrator account",
                )

        result = await client.update_entity("user", user_id, user_dict)
        if not result:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"User {user_id} not found",
            )
        updated_user = User(**result)
        background_tasks.add_task(
            _resolve_and_update_slack_id,
            str(updated_user.id),
            updated_user.email,
            client,
        )
        return updated_user
    except HTTPException:
        raise
    except Exception as e:
        logger.error(
            "Failed to update user",
            error_type=type(e).__name__,
            error_message=str(e),
            user_id=str(user_id),
            exc_info=True,
        )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to update user: {str(e)}",
        ) from e


@router.patch(
    "/{user_id}",
    response_model=User,
)
async def patch_user(
    user_id: UUID,
    user_data: UserPatch,
    background_tasks: BackgroundTasks,
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)],
    _admin: Annotated[dict, Depends(require_admin_role)],
) -> User:
    """Patch user with partial data.

    Only the fields provided in user_data will be updated.
    Other fields remain unchanged.

    Args:
        user_id: Unique identifier of the user to update
        user_data: Partial user information to update
        background_tasks: FastAPI BackgroundTasks for async Slack ID resolution.
        client: Virgo Data Service client

    Returns:
        Updated user details

    Raises:
        HTTPException: If user not found or update fails

    """
    try:
        # Check if attempting to deactivate the primary administrator account
        user_dict = user_data.model_dump(
            mode="json",
            exclude_unset=True,
            exclude={"id", "created_at", "updated_at"},
        )
        if user_dict.get("status") == "Inactive":
            # Get the first user (primary admin)
            first_user = await client.list_entities(
                "user", page=1, page_size=1, sort_by="created_at", sort_order="asc"
            )
            if first_user.get("items") and first_user["items"][0]["id"] == str(user_id):
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Cannot deactivate the primary administrator account",
                )

        result = await client.patch_entity("user", user_id, user_dict)
        if not result:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"User {user_id} not found",
            )
        patched_user = User(**result)
        # Re-resolve Slack user ID if email was updated
        if user_dict.get("email"):
            background_tasks.add_task(
                _resolve_and_update_slack_id,
                str(user_id),
                user_dict["email"],
                client,
            )
        return patched_user
    except HTTPException:
        raise
    except Exception as e:
        logger.error(
            "Failed to patch user",
            error_type=type(e).__name__,
            error_message=str(e),
            user_id=str(user_id),
            exc_info=True,
        )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to patch user: {str(e)}",
        ) from e


@router.delete(
    "/{user_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def delete_user(
    user_id: UUID,
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)],
    _admin: Annotated[dict, Depends(require_admin_role)],
) -> None:
    """Delete a user.

    Args:
        user_id: Unique identifier of the user to delete
        client: Virgo Data Service client

    Raises:
        HTTPException: If user not found or deletion fails

    """
    try:
        success = await client.delete_entity("user", user_id)
        if not success:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"User {user_id} not found",
            )
    except HTTPException:
        raise
    except Exception as e:
        logger.error(
            "Failed to delete user",
            error_type=type(e).__name__,
            error_message=str(e),
            user_id=str(user_id),
            exc_info=True,
        )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to delete user: {str(e)}",
        ) from e


@router.put(
    "/{user_id}/teams",
    response_model=list[dict[str, Any]],
    status_code=status.HTTP_200_OK,
    summary="Sync user team memberships",
    description=(
        "Replaces the user's team memberships with the provided list. "
        "Teams in the new list that are not yet assigned are added. "
        "Teams currently assigned but not in the new list are removed."
    ),
)
async def sync_user_teams(
    user_id: UUID,
    body: UserTeamSync,
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)],
    _admin: Annotated[dict, Depends(require_admin_role)],
) -> list[dict[str, Any]]:
    """Sync team memberships for a user.

    Args:
        user_id: UUID of the user.
        body: Team sync payload listing target team UUIDs.
        client: Virgo Data Service client.

    Returns:
        Current team memberships after sync.

    Raises:
        HTTPException: If sync fails.

    """
    try:
        # Fetch current team memberships
        current_result = await client.list_entities(
            "team_has_user",
            page=1,
            page_size=100,
            filters={"user_id": f"eq:{user_id}"},
        )
        current_items = current_result.get("items", [])
        current_team_ids = {UUID(item["team_id"]) for item in current_items}

        target_team_ids = set(body.team_ids)

        # Guard: 'Administrators' team must always have at least one member.
        # If this user is being removed from a team they are currently in,
        # check whether that team is 'Administrators' and whether they are
        # the last member.
        to_remove = current_team_ids - target_team_ids
        if to_remove:
            admin_teams_result = await client.list_entities(
                "team",
                page=1,
                page_size=1000,
                filters={"name": "eq:Administrators"},
            )
            admin_teams = admin_teams_result.get("items", [])
            if admin_teams:
                admin_team_id = UUID(admin_teams[0]["id"])
                if admin_team_id in to_remove:
                    # Check how many members the Administrators team currently has
                    members_result = await client.list_entities(
                        "team_has_user",
                        page=1,
                        page_size=2,
                        filters={"team_id": f"eq:{admin_team_id}"},
                    )
                    if len(members_result.get("items", [])) <= 1:
                        raise HTTPException(
                            status_code=status.HTTP_400_BAD_REQUEST,
                            detail=(
                                "The 'Administrators' team must have "
                                "at least one member."
                            ),
                        )

        # Add new memberships
        to_add = target_team_ids - current_team_ids
        for team_id in to_add:
            await client.create_entity(
                "team_has_user",
                {"team_id": str(team_id), "user_id": str(user_id)},
            )

        # Remove stale memberships
        for team_id in to_remove:
            await client.delete_team_membership(team_id, user_id)

        # Return updated memberships
        updated_result = await client.list_entities(
            "team_has_user",
            page=1,
            page_size=100,
            filters={"user_id": f"eq:{user_id}"},
        )
        return updated_result.get("items", [])
    except HTTPException:
        raise
    except Exception as e:
        logger.error(
            "Failed to sync user teams",
            user_id=str(user_id),
            error_type=type(e).__name__,
            error_message=str(e),
            exc_info=True,
        )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to sync user teams: {str(e)}",
        ) from e

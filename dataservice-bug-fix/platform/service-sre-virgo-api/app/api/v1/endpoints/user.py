"""User management endpoints for Virgo API."""

from typing import Annotated, Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from library_ai_logging.logging_config import setup_logging

from app.clients.virgo_data_client import VirgoDataClient, get_virgo_data_client
from app.models import User
from app.utils import create_input_schema, create_patch_schema

logger = setup_logging("service-sre-virgo-api")
router = APIRouter(prefix="/users", tags=["Users"])

# Dynamically create input schemas
UserCreate = create_input_schema(User, "UserCreate", {"id", "created_at", "updated_at"})
UserUpdate = create_input_schema(User, "UserUpdate", {"id", "created_at", "updated_at"})
UserPatch = create_patch_schema(User, "UserPatch", {"id", "created_at", "updated_at"})


@router.post(
    "",
    status_code=status.HTTP_201_CREATED,
    response_model=User,
)
async def create_user(
    user_data: UserCreate,
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)],
) -> User:
    """Create a new Virgo user.

    Args:
        user_data: User information to create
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
                mode='json', exclude={'id', 'created_at', 'updated_at'}
            ),
        )
        return User(**result)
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
)
async def list_users(
    skip: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    status_filter: Annotated[str | None, Query(alias="status")] = None,
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)] = None,
) -> dict[str, Any]:
    """List users with optional filtering.

    Args:
        skip: Number of records to skip (pagination)
        limit: Maximum number of records to return
        status_filter: Filter by user status (Active/Inactive)
        client: Virgo Data Service client

    Returns:
        Paginated response with items, total count, skip, and limit

    """
    filters = {}
    if status_filter:
        filters["status"] = status_filter

    try:
        results = await client.list_entities("user", skip, limit, filters)
        # Convert items to User models while preserving pagination metadata
        items = results.get("items", [])
        return {
            "items": [User(**item) for item in items],
            "total": results.get("total", len(items)),
            "skip": skip,
            "limit": limit,
        }
    except Exception as e:
        logger.error(
            "Failed to list users",
            error_type=type(e).__name__,
            error_message=str(e),
            skip=skip,
            limit=limit,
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
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)],
) -> User:
    """Update an existing user.

    Args:
        user_id: Unique identifier of the user to update
        user_data: Updated user information
        client: Virgo Data Service client

    Returns:
        Updated user details

    Raises:
        HTTPException: If user not found or update fails

    """
    try:
        result = await client.update_entity(
            "user",
            user_id,
            user_data.model_dump(
                mode='json', exclude={'id', 'created_at', 'updated_at'}
            ),
        )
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
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)],
) -> User:
    """Patch user with partial data.

    Only the fields provided in user_data will be updated.
    Other fields remain unchanged.

    Args:
        user_id: Unique identifier of the user to update
        user_data: Partial user information to update
        client: Virgo Data Service client

    Returns:
        Updated user details

    Raises:
        HTTPException: If user not found or update fails

    """
    try:
        result = await client.patch_entity(
            "user",
            user_id,
            user_data.model_dump(
                mode='json',
                exclude_unset=True,
                exclude={'id', 'created_at', 'updated_at'},
            ),
        )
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

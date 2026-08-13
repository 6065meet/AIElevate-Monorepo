"""Role management endpoints for Virgo API."""

import logging
from typing import Annotated, Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.clients.virgo_data_client import VirgoDataClient, get_virgo_data_client
from app.models import Role
from app.utils import create_input_schema, create_patch_schema

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/roles", tags=["Roles"])

# Dynamically create input schemas
RoleCreate = create_input_schema(Role, "RoleCreate", {"id", "created_at", "updated_at"})
RoleUpdate = create_input_schema(Role, "RoleUpdate", {"id", "created_at", "updated_at"})
RolePatch = create_patch_schema(Role, "RolePatch", {"id", "created_at", "updated_at"})


@router.post(
    "",
    status_code=status.HTTP_201_CREATED,
    response_model=Role,
)
async def create_role(
    role_data: RoleCreate,
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)],
) -> Role:
    """Create a new role.

    Args:
        role_data: Role information to create
        client: Virgo Data Service client

    Returns:
        Created role with assigned ID

    Raises:
        HTTPException: If creation fails

    """
    try:
        result = await client.create_entity(
            "role",
            role_data.model_dump(
                mode='json', exclude={'id', 'created_at', 'updated_at'}
            ),
        )
        return Role(**result)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to create role: {str(e)}",
        ) from e


@router.get(
    "/{role_id}",
    response_model=Role,
)
async def get_role(
    role_id: UUID,
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)],
) -> Role:
    """Retrieve a specific role by ID.

    Args:
        role_id: Unique identifier of the role
        client: Virgo Data Service client

    Returns:
        Role details

    Raises:
        HTTPException: If role not found or retrieval fails

    """
    try:
        result = await client.get_entity("role", role_id)
        if not result:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Role {role_id} not found",
            )
        return Role(**result)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to retrieve role: {str(e)}",
        ) from e


@router.get(
    "",
    response_model=dict[str, Any],
)
async def list_roles(
    skip: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    client: Annotated[
        VirgoDataClient, Depends(get_virgo_data_client)
    ] = None,
) -> dict[str, Any]:
    """List roles with optional filtering.

    Args:
        skip: Number of records to skip (pagination)
        limit: Maximum number of records to return
        client: Virgo Data Service client

    Returns:
        Paginated response with items, total count, skip, and limit

    """
    try:
        results = await client.list_entities("role", skip, limit, {})
        items = results.get("items", [])
        return {
            "items": [Role(**item) for item in items],
            "total": results.get("total", len(items)),
            "skip": skip,
            "limit": limit,
        }
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to list roles: {str(e)}",
        ) from e


@router.put(
    "/{role_id}",
    response_model=Role,
)
async def update_role(
    role_id: UUID,
    role_data: RoleUpdate,
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)],
) -> Role:
    """Update an existing role.

    Args:
        role_id: Unique identifier of the role to update
        role_data: Updated role information
        client: Virgo Data Service client

    Returns:
        Updated role details

    Raises:
        HTTPException: If role not found or update fails

    """
    try:
        result = await client.update_entity(
            "role",
            role_id,
            role_data.model_dump(
                mode='json', exclude={'id', 'created_at', 'updated_at'}
            ),
        )
        if not result:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Role {role_id} not found",
            )
        return Role(**result)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to update role: {str(e)}",
        ) from e


@router.patch(
    "/{role_id}",
    response_model=Role,
)
async def patch_role(
    role_id: UUID,
    role_data: RolePatch,
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)],
) -> Role:
    """Patch role with partial data.

    Only the fields provided in role_data will be updated.
    Other fields remain unchanged.

    Args:
        role_id: Unique identifier of the role to update
        role_data: Partial role information to update
        client: Virgo Data Service client

    Returns:
        Updated role details

    Raises:
        HTTPException: If role not found or update fails

    """
    try:
        result = await client.patch_entity(
            "role",
            role_id,
            role_data.model_dump(
                mode='json',
                exclude_unset=True,
                exclude={'id', 'created_at', 'updated_at'},
            ),
        )
        if not result:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Role {role_id} not found",
            )
        return Role(**result)
    except HTTPException:
        raise
    except Exception as e:
        logger.error(
            "Failed to patch role",
            error_type=type(e).__name__,
            error_message=str(e),
            role_id=str(role_id),
            exc_info=True,
        )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to patch role: {str(e)}",
        ) from e


@router.delete(
    "/{role_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def delete_role(
    role_id: UUID,
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)],
) -> None:
    """Delete a role.

    Args:
        role_id: Unique identifier of the role to delete
        client: Virgo Data Service client

    Raises:
        HTTPException: If role not found or deletion fails

    """
    try:
        success = await client.delete_entity("role", role_id)
        if not success:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Role {role_id} not found",
            )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to delete role: {str(e)}",
        ) from e

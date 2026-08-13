"""Tenant management endpoints with workflow for Virgo API."""

import logging
from typing import Annotated, Any, Literal
from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, status

from app.clients.virgo_data_client import VirgoDataClient, get_virgo_data_client
from app.models import Tenant
from app.services.email_service import EmailService, get_email_service
from app.utils import create_input_schema, create_patch_schema

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/tenants", tags=["Tenants"])

# Dynamically create input schemas
TenantCreate = create_input_schema(
    Tenant, "TenantCreate", {"id", "created_at", "updated_at", "status"}
)
TenantUpdate = create_input_schema(
    Tenant, "TenantUpdate", {"id", "created_at", "updated_at"}
)

# Create TenantPatch schema with all fields optional for PATCH operations
TenantPatch = create_patch_schema(
    Tenant, "TenantPatch", {"id", "created_at", "updated_at"}
)

# Valid tenant status transitions
VALID_TRANSITIONS = {
    "Under Construction": ["Active", "Inactive"],
    "Active": ["Inactive", "Expired"],
    "Inactive": ["Active", "Expired"],
    "Expired": [],  # Terminal state
}


async def _validate_status_transition(
    tenant_id: UUID,
    old_status: str,
    new_status: str,
) -> None:
    """Validate tenant status transition.

    Args:
        tenant_id: Unique identifier of the tenant
        old_status: Current status of the tenant
        new_status: Desired new status

    Raises:
        HTTPException: If the status transition is invalid

    """
    if (
        old_status != new_status
        and new_status not in VALID_TRANSITIONS.get(old_status, [])
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Invalid status transition: "
                f"{old_status} → {new_status}. "
                f"Valid transitions from {old_status}: "
                f"{', '.join(VALID_TRANSITIONS.get(old_status, []))}"
            ),
        )


@router.post(
    "",
    status_code=status.HTTP_201_CREATED,
    response_model=Tenant,
)
async def create_tenant(
    tenant_data: TenantCreate,
    background_tasks: BackgroundTasks,
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)],
    email_service: Annotated[EmailService, Depends(get_email_service)],
) -> Tenant:
    """Create a new tenant.

    Creates a tenant with status 'Under Construction' and sends notification
    email to SRE team for review.

    Args:
        tenant_data: Tenant information to create
        background_tasks: FastAPI background tasks
        client: Virgo Data Service client
        email_service: Email service for notifications

    Returns:
        Created tenant with assigned ID

    Raises:
        HTTPException: If creation fails

    """
    try:
        # Ensure status is "Under Construction" for new tenants
        tenant_dict = tenant_data.model_dump(
            mode='json', exclude={'id', 'created_at', 'updated_at'}
        )
        tenant_dict["status"] = "Under Construction"

        result = await client.create_entity("tenant", tenant_dict)
        created_tenant = Tenant(**result)

        # Send email notification to SRE team in background
        background_tasks.add_task(
            email_service.send_tenant_creation_notification,
            created_tenant.model_dump(mode='json'),
        )

        logger.info(
            f"Tenant created: {created_tenant.id}",
            extra={"tenant_id": str(created_tenant.id)},
        )

        return created_tenant
    except Exception as e:
        logger.error(f"Failed to create tenant: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to create tenant: {str(e)}",
        ) from e


@router.get(
    "/{tenant_id}",
    response_model=Tenant,
)
async def get_tenant(
    tenant_id: UUID,
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)],
) -> Tenant:
    """Retrieve a specific tenant by ID.

    Args:
        tenant_id: Unique identifier of the tenant
        client: Virgo Data Service client

    Returns:
        Tenant details

    Raises:
        HTTPException: If tenant not found or retrieval fails

    """
    try:
        result = await client.get_entity("tenant", tenant_id)
        if not result:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Tenant {tenant_id} not found",
            )
        return Tenant(**result)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to retrieve tenant: {str(e)}",
        ) from e


@router.get(
    "",
    response_model=dict[str, Any],
)
async def list_tenants(
    skip: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    status_filter: Annotated[
        Literal[
            "Under Construction", "Active", "Inactive", "Expired"
        ] | None,
        Query(alias="status"),
    ] = None,
    environment_filter: Annotated[
        Literal[
            "Production", "Development", "Testing", "Staging"
        ] | None,
        Query(alias="environment"),
    ] = None,
    client: Annotated[
        VirgoDataClient, Depends(get_virgo_data_client)
    ] = None,
) -> dict[str, Any]:
    """List tenants with optional filtering.

    Args:
        skip: Number of records to skip (pagination)
        limit: Maximum number of records to return
        status_filter: Filter by tenant status
        environment_filter: Filter by environment
        client: Virgo Data Service client

    Returns:
        Paginated response with items, total count, skip, and limit

    """
    filters = {}
    if status_filter:
        filters["status"] = status_filter
    if environment_filter:
        filters["environment"] = environment_filter

    try:
        results = await client.list_entities("tenant", skip, limit, filters)
        items = results.get("items", [])
        return {
            "items": [Tenant(**item) for item in items],
            "total": results.get("total", len(items)),
            "skip": skip,
            "limit": limit,
        }
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to list tenants: {str(e)}",
        ) from e


@router.put(
    "/{tenant_id}",
    response_model=Tenant,
)
async def update_tenant(
    tenant_id: UUID,
    tenant_data: TenantUpdate,
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)],
) -> Tenant:
    """Update an existing tenant.

    Validates status transitions if status field is being updated.

    Args:
        tenant_id: Unique identifier of the tenant to update
        tenant_data: Updated tenant information
        client: Virgo Data Service client

    Returns:
        Updated tenant details

    Raises:
        HTTPException: If tenant not found, invalid status transition, or update fails

    """
    try:
        # Check if status is being updated
        update_dict = tenant_data.model_dump(
            mode='json', exclude={'id', 'created_at', 'updated_at'}
        )
        
        if "status" in update_dict:
            # Get current tenant to validate transition
            current_result = await client.get_entity("tenant", tenant_id)
            if not current_result:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Tenant {tenant_id} not found",
                )
            
            current_tenant = Tenant(**current_result)
            await _validate_status_transition(
                tenant_id, current_tenant.status, update_dict["status"]
            )
        
        result = await client.update_entity(
            "tenant",
            tenant_id,
            update_dict,
        )
        if not result:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Tenant {tenant_id} not found",
            )
        return Tenant(**result)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to update tenant: {str(e)}",
        ) from e


@router.patch(
    "/{tenant_id}",
    response_model=Tenant,
)
async def patch_tenant(
    tenant_id: UUID,
    tenant_data: TenantPatch,
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)],
) -> Tenant:
    """Patch tenant with partial data.

    Only the fields provided in tenant_data will be updated.
    Other fields remain unchanged.
    Validates status transitions if status field is being updated.

    Args:
        tenant_id: Unique identifier of the tenant to update
        tenant_data: Partial tenant information to update
        client: Virgo Data Service client

    Returns:
        Updated tenant details

    Raises:
        HTTPException: If tenant not found, invalid status transition, or update fails

    """
    try:
        # Check if status is being updated
        update_dict = tenant_data.model_dump(
            mode='json',
            exclude_unset=True,
            exclude={'id', 'created_at', 'updated_at'},
        )
        
        if "status" in update_dict:
            # Get current tenant to validate transition
            current_result = await client.get_entity("tenant", tenant_id)
            if not current_result:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Tenant {tenant_id} not found",
                )
            
            current_tenant = Tenant(**current_result)
            await _validate_status_transition(
                tenant_id, current_tenant.status, update_dict["status"]
            )
        
        result = await client.patch_entity(
            "tenant",
            tenant_id,
            update_dict,
        )
        if not result:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Tenant {tenant_id} not found",
            )
        return Tenant(**result)
    except HTTPException:
        raise
    except Exception as e:
        logger.error(
            "Failed to patch tenant",
            error_type=type(e).__name__,
            error_message=str(e),
            tenant_id=str(tenant_id),
            exc_info=True,
        )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to patch tenant: {str(e)}",
        ) from e


@router.delete(
    "/{tenant_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def delete_tenant(
    tenant_id: UUID,
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)],
) -> None:
    """Delete a tenant.

    Args:
        tenant_id: Unique identifier of the tenant to delete
        client: Virgo Data Service client

    Raises:
        HTTPException: If tenant not found or deletion fails

    """
    try:
        success = await client.delete_entity("tenant", tenant_id)
        if not success:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Tenant {tenant_id} not found",
            )
        logger.info(
            f"Tenant deleted: {tenant_id}",
            extra={"tenant_id": str(tenant_id)},
        )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to delete tenant: {str(e)}",
        ) from e

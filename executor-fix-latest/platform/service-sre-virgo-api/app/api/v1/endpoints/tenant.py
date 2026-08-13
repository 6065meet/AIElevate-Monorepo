"""Tenant management endpoints with workflow for Virgo API."""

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
from library_ai_logging import setup_logging

from app.clients.virgo_data_client import VirgoDataClient, get_virgo_data_client
from app.core.config import settings
from app.models import Tenant
from app.services.email_service import EmailService, get_email_service
from app.utils import create_input_schema, create_patch_schema

logger = setup_logging(settings.service_name)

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

    Creates a tenant with status 'Requested' and sends notification
    email to SRE team for review.

    **Status Values:**
    - Requested (default for new tenants)
    - Under Construction
    - Active
    - Inactive
    - Expired
    - Deleted
    - Under Maintenance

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
        # Ensure status is "Requested" for new tenants
        tenant_dict = tenant_data.model_dump(
            mode='json', exclude={'id', 'created_at', 'updated_at'}
        )
        tenant_dict["status"] = "Requested"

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
    summary="List tenants",
    description="""List tenants with pagination, filtering, and sorting.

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
- `?sort_by=created_at&sort_order=desc`
- `?sort_by=status,name&sort_order=asc,asc`
- `?status=eq:Active`
- `?name=contains:Demo`
- `?environment=in:Production,Staging`
- `?status=eq:Active&environment=eq:Production&sort_by=name`

**Available filter fields:** id, name, platform_id, platform_dns, description, 
status, environment, tenant_type, salesforce_opportunity, created_at, updated_at

**Status Values:**
- Requested
- Under Construction
- Active
- Inactive
- Expired
- Deleted
- Under Maintenance
    """,
)
async def list_tenants(
    request: Request,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 50,
    sort_by: Annotated[str | None, Query()] = None,
    sort_order: Annotated[
        str, Query(pattern="^(asc|desc)(,(asc|desc))*$")
    ] = "asc",
    client: Annotated[
        VirgoDataClient, Depends(get_virgo_data_client)
    ] = None,
) -> dict[str, Any]:
    """List tenants with pagination, filtering, and sorting.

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
            "tenant", page, page_size, sort_by, sort_order, filters
        )
        items = results.get("items", [])
        return {
            "items": [Tenant(**item) for item in items],
            "total": results.get("total", len(items)),
            "page": page,
            "page_size": page_size,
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
    background_tasks: BackgroundTasks,
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)],
    email_service: Annotated[EmailService, Depends(get_email_service)],
) -> Tenant:
    """Update an existing tenant.

    No status transition validation is enforced. Any status can be set.
    Sends email notification to SRE team when status is changed to 'Requested'.

    **Status Values:**
    - Requested
    - Under Construction
    - Active
    - Inactive
    - Expired
    - Deleted
    - Under Maintenance

    Args:
        tenant_id: Unique identifier of the tenant to update
        tenant_data: Updated tenant information
        background_tasks: FastAPI background tasks
        client: Virgo Data Service client
        email_service: Email service for notifications

    Returns:
        Updated tenant details

    Raises:
        HTTPException: If tenant not found or update fails

    """
    try:
        # Check if status is being updated
        update_dict = tenant_data.model_dump(
            mode='json', exclude={'id', 'created_at', 'updated_at'}
        )
        
        # Get current tenant for status change detection
        current_result = await client.get_entity("tenant", tenant_id)
        if not current_result:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Tenant {tenant_id} not found",
            )
        
        current_tenant = Tenant(**current_result)
        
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
        
        updated_tenant = Tenant(**result)
        
        # Send email notification if status actually changed to 'Requested'
        if (
            "status" in update_dict
            and update_dict["status"] == "Requested"
            and current_tenant.status != "Requested"
        ):
            background_tasks.add_task(
                email_service.send_tenant_status_change_notification,
                updated_tenant.model_dump(mode='json'),
                current_tenant.status,
                "Requested",
            )
            logger.info(
                f"Tenant status changed to Requested: {tenant_id}",
                extra={
                    "tenant_id": str(tenant_id),
                    "old_status": current_tenant.status,
                    "new_status": "Requested",
                },
            )
        
        return updated_tenant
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
    background_tasks: BackgroundTasks,
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)],
    email_service: Annotated[EmailService, Depends(get_email_service)],
) -> Tenant:
    """Patch tenant with partial data.

    Only the fields provided in tenant_data will be updated.
    Other fields remain unchanged.
    No status transition validation is enforced. Any status can be set.
    Sends email notification to SRE team when status is changed to 'Requested'.

    **Status Values:**
    - Requested
    - Under Construction
    - Active
    - Inactive
    - Expired
    - Deleted
    - Under Maintenance

    Args:
        tenant_id: Unique identifier of the tenant to update
        tenant_data: Partial tenant information to update
        background_tasks: FastAPI background tasks
        client: Virgo Data Service client
        email_service: Email service for notifications

    Returns:
        Updated tenant details

    Raises:
        HTTPException: If tenant not found or update fails

    """
    try:
        # Check if status is being updated
        update_dict = tenant_data.model_dump(
            mode='json',
            exclude_unset=True,
            exclude={'id', 'created_at', 'updated_at'},
        )
        
        # Get current tenant for status change detection
        current_result = await client.get_entity("tenant", tenant_id)
        if not current_result:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Tenant {tenant_id} not found",
            )
        
        current_tenant = Tenant(**current_result)
        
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
        
        updated_tenant = Tenant(**result)
        
        # Send email notification if status changed to 'Requested'
        if (
            "status" in update_dict
            and update_dict["status"] == "Requested"
            and current_tenant.status != "Requested"
        ):
            background_tasks.add_task(
                email_service.send_tenant_status_change_notification,
                updated_tenant.model_dump(mode='json'),
                current_tenant.status,
                "Requested",
            )
            logger.info(
                f"Tenant status changed to Requested: {tenant_id}",
                extra={
                    "tenant_id": str(tenant_id),
                    "old_status": current_tenant.status,
                    "new_status": "Requested",
                },
            )
        
        return updated_tenant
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

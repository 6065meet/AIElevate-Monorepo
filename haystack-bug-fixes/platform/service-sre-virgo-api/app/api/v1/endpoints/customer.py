"""Customer management endpoints (contacts and enterprises)."""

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

from app.clients.virgo_data_client import VirgoDataClient, get_virgo_data_client
from app.core.config import settings
from app.models import CustomerContact, CustomerEnterprise
from app.utils import create_input_schema, create_patch_schema

logger = setup_logging(settings.service_name)

router = APIRouter(prefix="/customers", tags=["Customers"])

# Dynamically create input schemas
CustomerContactCreate = create_input_schema(
    CustomerContact, "CustomerContactCreate", {"id", "created_at", "updated_at"}
)
CustomerContactUpdate = create_input_schema(
    CustomerContact, "CustomerContactUpdate", {"id", "created_at", "updated_at"}
)
CustomerContactPatch = create_patch_schema(
    CustomerContact, "CustomerContactPatch", {"id", "created_at", "updated_at"}
)
CustomerEnterpriseCreate = create_input_schema(
    CustomerEnterprise, "CustomerEnterpriseCreate", {"id", "created_at", "updated_at"}
)
CustomerEnterpriseUpdate = create_input_schema(
    CustomerEnterprise, "CustomerEnterpriseUpdate", {"id", "created_at", "updated_at"}
)
CustomerEnterprisePatch = create_patch_schema(
    CustomerEnterprise, "CustomerEnterprisePatch", {"id", "created_at", "updated_at"}
)


async def _check_enterprise_duplicate(
    enterprise_data: CustomerEnterpriseCreate,
    client: VirgoDataClient,
) -> None:
    """Check for duplicate enterprise by name (case-insensitive).

    Pages through all results to avoid missing duplicates when more
    than one page of partial matches exists.

    Raises:
        HTTPException: 409 Conflict if a duplicate is found

    """
    name = enterprise_data.name  # type: ignore[attr-defined]
    target = name.strip().lower()
    page = 1
    page_size = 100

    while True:
        results = await client.list_entities(
            "customer_enterprise",
            page=page,
            page_size=page_size,
            filters={"name": f"eq:{name}"},
        )
        items = results.get("items", [])
        for item in items:
            if item.get("name", "").strip().lower() == target:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=(
                        f"An enterprise with the name '{name}' "
                        "already exists."
                    ),
                )
        if len(items) < page_size:
            break
        page += 1


async def _check_contact_duplicate(
    contact_data: CustomerContactCreate,
    client: VirgoDataClient,
) -> None:
    """Check for duplicate contact by email or full name.

    Raises:
        HTTPException: 409 Conflict if a duplicate is found

    """
    email = getattr(contact_data, "email", None)
    first_name = getattr(contact_data, "first_name", "")
    middle_name = getattr(contact_data, "middle_name", None) or ""
    last_name = getattr(contact_data, "last_name", "")

    # Check email duplicate
    if email:
        results = await client.list_entities(
            "customer_contact",
            page=1,
            page_size=1,
            filters={"email": f"eq:{email}"},
        )
        if results.get("items"):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=(
                    f"A contact with the email '{email}' "
                    "already exists."
                ),
            )

    # Check name duplicate (case-insensitive), paging through all results
    if first_name and last_name:
        target_first = first_name.strip().lower()
        target_middle = middle_name.strip().lower()
        target_last = last_name.strip().lower()
        page = 1
        page_size = 100

        while True:
            results = await client.list_entities(
                "customer_contact",
                page=page,
                page_size=page_size,
                filters={"first_name": f"eq:{first_name}"},
            )
            items = results.get("items", [])
            for item in items:
                item_first = (item.get("first_name") or "").strip().lower()
                item_middle = (
                    item.get("middle_name") or ""
                ).strip().lower()
                item_last = (item.get("last_name") or "").strip().lower()
                if (
                    item_first == target_first
                    and item_middle == target_middle
                    and item_last == target_last
                ):
                    full_name = " ".join(
                        part
                        for part in [first_name, middle_name, last_name]
                        if part
                    )
                    raise HTTPException(
                        status_code=status.HTTP_409_CONFLICT,
                        detail=(
                            f"A contact with the name '{full_name}' "
                            "already exists."
                        ),
                    )
            if len(items) < page_size:
                break
            page += 1


# Customer Contact endpoints
@router.post(
    "/contacts",
    status_code=status.HTTP_201_CREATED,
    response_model=CustomerContact,
)
async def create_customer_contact(
    contact_data: CustomerContactCreate,
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)],
) -> CustomerContact:
    """Create a new customer contact.

    Args:
        contact_data: Customer contact information to create
        client: Virgo Data Service client

    Returns:
        Created customer contact with assigned ID

    Raises:
        HTTPException: If duplicate or creation fails

    """
    try:
        await _check_contact_duplicate(contact_data, client)
        result = await client.create_entity(
            "customer_contact",
            contact_data.model_dump(
                mode='json', exclude={'id', 'created_at', 'updated_at'}
            ),
        )
        return CustomerContact(**result)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to create customer contact: {str(e)}",
        ) from e


@router.get(
    "/contacts/{contact_id}",
    response_model=CustomerContact,
)
async def get_customer_contact(
    contact_id: UUID,
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)],
) -> CustomerContact:
    """Retrieve a specific customer contact by ID.

    Args:
        contact_id: Unique identifier of the customer contact
        client: Virgo Data Service client

    Returns:
        Customer contact details

    Raises:
        HTTPException: If contact not found or retrieval fails

    """
    try:
        result = await client.get_entity("customer_contact", contact_id)
        if not result:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Customer contact {contact_id} not found",
            )
        return CustomerContact(**result)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to retrieve customer contact: {str(e)}",
        ) from e


@router.get(
    "/contacts",
    response_model=dict[str, Any],
    summary="List customer contacts",
    description="""List customer contacts with pagination, filtering, and sorting.

**Pagination:**
- `page`: Page number (default: 1, min: 1)
- `page_size`: Items per page (default: 50, min: 1, max: 100)

**Sorting:**
- `sort_by`: Field name to sort by (optional)
- `sort_order`: Sort direction - 'asc' or 'desc' (default: 'asc')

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
- `?name=contains:John`
- `?email=contains:@example.com`

**Available filter fields:** id, name, email, phone, tenant_id, created_at, updated_at
    """,
)
async def list_customer_contacts(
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
    """List customer contacts with pagination, filtering, and sorting.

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
            "customer_contact", page, page_size, sort_by, sort_order, filters
        )
        items = results.get("items", [])
        return {
            "items": [CustomerContact(**item) for item in items],
            "total": results.get("total", len(items)),
            "page": page,
            "page_size": page_size,
        }
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to list customer contacts: {str(e)}",
        ) from e


@router.put(
    "/contacts/{contact_id}",
    response_model=CustomerContact,
)
async def update_customer_contact(
    contact_id: UUID,
    contact_data: CustomerContactUpdate,
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)],
) -> CustomerContact:
    """Update an existing customer contact.

    Args:
        contact_id: Unique identifier of the contact to update
        contact_data: Updated contact information
        client: Virgo Data Service client

    Returns:
        Updated customer contact details

    Raises:
        HTTPException: If contact not found or update fails

    """
    try:
        result = await client.update_entity(
            "customer_contact",
            contact_id,
            contact_data.model_dump(
                mode='json', exclude={'id', 'created_at', 'updated_at'}
            ),
        )
        if not result:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Customer contact {contact_id} not found",
            )
        return CustomerContact(**result)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to update customer contact: {str(e)}",
        ) from e


@router.patch(
    "/contacts/{contact_id}",
    response_model=CustomerContact,
)
async def patch_customer_contact(
    contact_id: UUID,
    contact_data: CustomerContactPatch,
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)],
) -> CustomerContact:
    """Patch customer contact with partial data.

    Only the fields provided in contact_data will be updated.
    Other fields remain unchanged.

    Args:
        contact_id: Unique identifier of the contact to update
        contact_data: Partial contact information to update
        client: Virgo Data Service client

    Returns:
        Updated customer contact details

    Raises:
        HTTPException: If contact not found or update fails

    """
    try:
        result = await client.patch_entity(
            "customer_contact",
            contact_id,
            contact_data.model_dump(
                mode='json',
                exclude_unset=True,
                exclude={'id', 'created_at', 'updated_at'},
            ),
        )
        if not result:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Customer contact {contact_id} not found",
            )
        return CustomerContact(**result)
    except HTTPException:
        raise
    except Exception as e:
        logger.error(
            "Failed to patch customer contact",
            error_type=type(e).__name__,
            error_message=str(e),
            contact_id=str(contact_id),
            exc_info=True,
        )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to patch customer contact: {str(e)}",
        ) from e


@router.delete(
    "/contacts/{contact_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def delete_customer_contact(
    contact_id: UUID,
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)],
) -> None:
    """Delete a customer contact.

    Args:
        contact_id: Unique identifier of the contact to delete
        client: Virgo Data Service client

    Raises:
        HTTPException: If contact not found or deletion fails

    """
    try:
        success = await client.delete_entity("customer_contact", contact_id)
        if not success:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Customer contact {contact_id} not found",
            )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to delete customer contact: {str(e)}",
        ) from e


# Customer Enterprise endpoints
@router.post(
    "/enterprises",
    status_code=status.HTTP_201_CREATED,
    response_model=CustomerEnterprise,
)
async def create_customer_enterprise(
    enterprise_data: CustomerEnterpriseCreate,
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)],
) -> CustomerEnterprise:
    """Create a new customer enterprise.

    Args:
        enterprise_data: Customer enterprise information to create
        client: Virgo Data Service client

    Returns:
        Created customer enterprise with assigned ID

    Raises:
        HTTPException: If duplicate or creation fails

    """
    try:
        await _check_enterprise_duplicate(enterprise_data, client)
        result = await client.create_entity(
            "customer_enterprise",
            enterprise_data.model_dump(
                mode='json', exclude={'id', 'created_at', 'updated_at'}
            ),
        )
        return CustomerEnterprise(**result)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to create customer enterprise: {str(e)}",
        ) from e


@router.get(
    "/enterprises/{enterprise_id}",
    response_model=CustomerEnterprise,
)
async def get_customer_enterprise(
    enterprise_id: UUID,
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)],
) -> CustomerEnterprise:
    """Retrieve a specific customer enterprise by ID.

    Args:
        enterprise_id: Unique identifier of the customer enterprise
        client: Virgo Data Service client

    Returns:
        Customer enterprise details

    Raises:
        HTTPException: If enterprise not found or retrieval fails

    """
    try:
        result = await client.get_entity("customer_enterprise", enterprise_id)
        if not result:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Customer enterprise {enterprise_id} not found",
            )
        return CustomerEnterprise(**result)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to retrieve customer enterprise: {str(e)}",
        ) from e


@router.get(
    "/enterprises",
    response_model=dict[str, Any],
    summary="List customer enterprises",
    description="""List customer enterprises with pagination, filtering, and sorting.

**Pagination:**
- `page`: Page number (default: 1, min: 1)
- `page_size`: Items per page (default: 50, min: 1, max: 100)

**Sorting:**
- `sort_by`: Field name to sort by. Use comma-separated for multiple:
  `name,created_at` (optional)
- `sort_order`: Sort direction - 'asc' or 'desc'. Use comma-separated
  for multiple: `asc,desc` (default: 'asc')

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
- `?sort_by=tenant_id,name&sort_order=asc,desc` (multi-field sorting)
- `?tenant_id=eq:123e4567-e89b-12d3-a456-426614174000`
- `?name=contains:Healthcare`
- `?tenant_id=eq:123e4567-e89b-12d3-a456-426614174000&sort_by=created_at`
  `&sort_order=desc`

**Available filter fields:** id, name, description, tenant_id,
created_at, updated_at
    """,
)
async def list_customer_enterprises(
    request: Request,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 50,
    sort_by: Annotated[str | None, Query()] = None,
    sort_order: Annotated[str, Query(pattern="^(asc|desc)(,(asc|desc))*$")] = "asc",
    client: Annotated[
        VirgoDataClient, Depends(get_virgo_data_client)
    ] = None,
) -> dict[str, Any]:
    """List customer enterprises with pagination, filtering, and sorting.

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
            "customer_enterprise", page, page_size, sort_by, sort_order, filters
        )
        items = results.get("items", [])
        return {
            "items": [CustomerEnterprise(**item) for item in items],
            "total": results.get("total", len(items)),
            "page": page,
            "page_size": page_size,
        }
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to list customer enterprises: {str(e)}",
        ) from e


@router.put(
    "/enterprises/{enterprise_id}",
    response_model=CustomerEnterprise,
)
async def update_customer_enterprise(
    enterprise_id: UUID,
    enterprise_data: CustomerEnterpriseUpdate,
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)],
) -> CustomerEnterprise:
    """Update an existing customer enterprise.

    Args:
        enterprise_id: Unique identifier of the enterprise to update
        enterprise_data: Updated enterprise information
        client: Virgo Data Service client

    Returns:
        Updated customer enterprise details

    Raises:
        HTTPException: If enterprise not found or update fails

    """
    try:
        result = await client.update_entity(
            "customer_enterprise",
            enterprise_id,
            enterprise_data.model_dump(
                mode='json', exclude={'id', 'created_at', 'updated_at'}
            ),
        )
        if not result:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Customer enterprise {enterprise_id} not found",
            )
        return CustomerEnterprise(**result)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to update customer enterprise: {str(e)}",
        ) from e


@router.patch(
    "/enterprises/{enterprise_id}",
    response_model=CustomerEnterprise,
)
async def patch_customer_enterprise(
    enterprise_id: UUID,
    enterprise_data: CustomerEnterprisePatch,
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)],
) -> CustomerEnterprise:
    """Patch customer enterprise with partial data.

    Only the fields provided in enterprise_data will be updated.
    Other fields remain unchanged.

    Args:
        enterprise_id: Unique identifier of the enterprise to update
        enterprise_data: Partial enterprise information to update
        client: Virgo Data Service client

    Returns:
        Updated customer enterprise details

    Raises:
        HTTPException: If enterprise not found or update fails

    """
    try:
        result = await client.patch_entity(
            "customer_enterprise",
            enterprise_id,
            enterprise_data.model_dump(
                mode='json',
                exclude_unset=True,
                exclude={'id', 'created_at', 'updated_at'},
            ),
        )
        if not result:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Customer enterprise {enterprise_id} not found",
            )
        return CustomerEnterprise(**result)
    except HTTPException:
        raise
    except Exception as e:
        logger.error(
            "Failed to patch customer enterprise",
            error_type=type(e).__name__,
            error_message=str(e),
            enterprise_id=str(enterprise_id),
            exc_info=True,
        )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to patch customer enterprise: {str(e)}",
        ) from e


@router.delete(
    "/enterprises/{enterprise_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def delete_customer_enterprise(
    enterprise_id: UUID,
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)],
) -> None:
    """Delete a customer enterprise.

    Args:
        enterprise_id: Unique identifier of the enterprise to delete
        client: Virgo Data Service client

    Raises:
        HTTPException: If enterprise not found or deletion fails

    """
    try:
        success = await client.delete_entity(
            "customer_enterprise", enterprise_id
        )
        if not success:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Customer enterprise {enterprise_id} not found",
            )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to delete customer enterprise: {str(e)}",
        ) from e

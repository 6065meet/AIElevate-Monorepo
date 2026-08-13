"""Customer management endpoints (contacts and enterprises)."""

import logging
from typing import Annotated, Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.clients.virgo_data_client import VirgoDataClient, get_virgo_data_client
from app.models import CustomerContact, CustomerEnterprise
from app.utils import create_input_schema, create_patch_schema

logger = logging.getLogger(__name__)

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
        HTTPException: If creation fails

    """
    try:
        result = await client.create_entity(
            "customer_contact",
            contact_data.model_dump(
                mode='json', exclude={'id', 'created_at', 'updated_at'}
            ),
        )
        return CustomerContact(**result)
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
)
async def list_customer_contacts(
    skip: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    tenant_id: Annotated[UUID | None, Query()] = None,
    client: Annotated[
        VirgoDataClient, Depends(get_virgo_data_client)
    ] = None,
) -> dict[str, Any]:
    """List customer contacts with optional filtering.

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
        results = await client.list_entities(
            "customer_contact", skip, limit, filters
        )
        items = results.get("items", [])
        return {
            "items": [CustomerContact(**item) for item in items],
            "total": results.get("total", len(items)),
            "skip": skip,
            "limit": limit,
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
        HTTPException: If creation fails

    """
    try:
        result = await client.create_entity(
            "customer_enterprise",
            enterprise_data.model_dump(
                mode='json', exclude={'id', 'created_at', 'updated_at'}
            ),
        )
        return CustomerEnterprise(**result)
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
)
async def list_customer_enterprises(
    skip: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    tenant_id: Annotated[UUID | None, Query()] = None,
    client: Annotated[
        VirgoDataClient, Depends(get_virgo_data_client)
    ] = None,
) -> dict[str, Any]:
    """List customer enterprises with optional filtering.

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
        results = await client.list_entities(
            "customer_enterprise", skip, limit, filters
        )
        items = results.get("items", [])
        return {
            "items": [CustomerEnterprise(**item) for item in items],
            "total": results.get("total", len(items)),
            "skip": skip,
            "limit": limit,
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

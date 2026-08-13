"""Tenant management endpoints with workflow for Virgo API."""

from datetime import date, timedelta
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
from pydantic import BaseModel, Field

from app.auth.permissions import (
    require_admin_or_collaborator,
    require_tenant_writer,
)
from app.clients.azure_apim_client import AzureAPIMClient, get_apim_client
from app.clients.virgo_data_client import VirgoDataClient, get_virgo_data_client
from app.core.config import settings
from app.models import Tenant
from app.services.candidate_service import CandidateService, get_candidate_service
from app.services.email_service import EmailService, get_email_service
from app.services.slack_service import SlackService, get_slack_service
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


# Extract enum values from Tenant model's Literal type annotations
def _get_literal_values(model: type, field_name: str) -> list[str]:
    """Extract Literal values from a Pydantic model field."""
    from typing import get_args, get_type_hints

    hints = get_type_hints(model)
    return list(get_args(hints[field_name]))


TENANT_TYPE_VALUES = _get_literal_values(Tenant, "tenant_type")
ENVIRONMENT_VALUES = _get_literal_values(Tenant, "environment")


@router.get(
    "/enums/tenant-types",
    response_model=list[str],
    summary="List available tenant types",
)
async def list_tenant_types() -> list[str]:
    """Return available tenant type enum values."""
    return TENANT_TYPE_VALUES


@router.get(
    "/enums/environments",
    response_model=list[str],
    summary="List available environments",
)
async def list_environments() -> list[str]:
    """Return available environment enum values."""
    return ENVIRONMENT_VALUES


# Uniqueness validation models
class UniquenessCheckRequest(BaseModel):
    """Request model for tenant uniqueness validation."""

    platform_name: str | None = None
    platform_id: str | None = None


class FieldUniquenessResult(BaseModel):
    """Result for a single field uniqueness check."""

    available: bool
    value: str


class UniquenessCheckResponse(BaseModel):
    """Response model for tenant uniqueness validation."""

    platform_name: FieldUniquenessResult | None = None
    platform_id: FieldUniquenessResult | None = None


# Candidate values models
class CandidateValuesResponse(BaseModel):
    """Response model for candidate tenant values."""

    platform_name: str
    platform_id: str
    dns_prefix: str


# Wizard completion models

# Maps wizard hosting_region keys to tenant_hosting_region entity fields.
_REGION_MAP: dict[str, dict[str, str]] = {
    "us-east-1": {
        "region_name": "East US 2",
        "region_programmatic_name": "eastus2",
        "region_location": "Virginia",
        "region_geography": "North America",
    },
    "us-west-2": {
        "region_name": "West US 2",
        "region_programmatic_name": "westus2",
        "region_location": "Washington",
        "region_geography": "North America",
    },
    "eu-west-1": {
        "region_name": "West Europe",
        "region_programmatic_name": "westeurope",
        "region_location": "Amsterdam",
        "region_geography": "Europe",
    },
    "eu-central-1": {
        "region_name": "Germany West Central",
        "region_programmatic_name": "germanywestcentral",
        "region_location": "Frankfurt",
        "region_geography": "Europe",
    },
    "ap-southeast-1": {
        "region_name": "Southeast Asia",
        "region_programmatic_name": "southeastasia",
        "region_location": "Singapore",
        "region_geography": "Asia Pacific",
    },
}


class LicenseCreateInput(BaseModel):
    """License fields for wizard completion."""

    product_id: str = Field(..., description="Product UUID")
    volume: int = Field(..., ge=1, description="License volume")
    start_date: date = Field(
        default_factory=date.today,
        description="License start date (default: today)",
    )
    end_date: date = Field(
        default_factory=lambda: date.today() + timedelta(days=365),
        description="License end date (default: 1 year from today)",
    )


class WizardCompleteRequest(BaseModel):
    """Full wizard submission payload - tenant + license."""

    # Tenant fields (match Tenant model fields used in create)
    name: str = Field(..., description="Platform name")
    platform_id: str = Field(..., description="Platform identifier")
    platform_dns: str | None = Field(None, description="DNS prefix")
    description: str | None = Field(None, description="Platform description")
    environment: str = Field(
        ..., description="Environment (Production, Development, etc.)"
    )
    tenant_type: str = Field(
        ..., description="Tenant type (Customer, Partner, Internal)"
    )
    enterprise_id: str | None = Field(None, description="Enterprise UUID")
    virgo_user_owner_user_id: str | None = Field(
        None, description="Ailevate owner user UUID"
    )
    customer_contact_tenant_admin_contact_id: str | None = Field(
        None, description="Customer contact UUID"
    )
    hosting_region: str | None = Field(
        None, description="Hosting region key (e.g. 'us-east-1')"
    )
    # License
    license: LicenseCreateInput


class WizardCompleteResponse(BaseModel):
    """Response from wizard completion - includes partial failure info."""

    tenant_id: str
    tenant_created: bool = True
    license_id: str | None = None
    license_created: bool = False
    license_error: str | None = None


# Deployment request models
class DeploymentRequestPayload(BaseModel):
    """Request model for tenant deployment via Azure APIM."""

    customer: str = Field(..., description="Customer/tenant name")
    environment: str = Field(..., description="Target environment (prod, dev, etc.)")
    location: str = Field(..., description="Azure region (e.g., eastus2)")
    dns_prefix: str = Field(..., description="DNS prefix for deployment")
    tag: str = Field(default="stable", description="Deployment tag")
    scenario: str = Field(default="fully", description="Deployment scenario")
    elasticsearch: str = Field(
        default="saas", description="Elasticsearch mode (saas or dedicated)"
    )
    tenstorrent: str = Field(
        default="saas", description="Tenstorrent mode (saas or dedicated)"
    )
    lab: str = Field(default="false", description="Whether this is a lab deployment")


@router.get(
    "/candidate-values",
    response_model=CandidateValuesResponse,
    summary="Get candidate tenant values",
    description="""Generate candidate values for tenant creation based on enterprise
and product selection.

**Returns:**
- platform_name: Formatted as "Enterprise Name - Product Name"
- platform_id: Kebab-case enterprise name with product abbreviation (e.g.,
  "acme-corp-rr")
- dns_prefix: Kebab-case enterprise name (e.g., "acme-corp")

All values are pre-checked for availability. If the base value is taken, an
incrementing suffix (-1, -2, etc.) is added.

**Examples:**
- Enterprise: "Acme Corporation", Product: "Revenue Recovery"
  → platform_name: "Acme Corporation - Revenue Recovery"
  → platform_id: "acme-corporation-rr"
  → dns_prefix: "acme-corporation"
    """,
)
async def get_candidate_values(
    enterprise_id: Annotated[str, Query(description="Enterprise UUID")],
    product_id: Annotated[
        str,
        Query(
            description="Product UUID or product name (revenue_recovery, agent_builder)"
        ),
    ],
    candidate_service: Annotated[CandidateService, Depends(get_candidate_service)],
    data_client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)],
) -> CandidateValuesResponse:
    """Get candidate tenant values based on enterprise and product.

    Args:
        enterprise_id: Enterprise UUID
        product_id: Product UUID or product name (revenue_recovery, agent_builder)
        candidate_service: CandidateService instance
        data_client: VirgoDataClient instance for database queries

    Returns:
        Candidate values for platform_name, platform_id, and dns_prefix

    Raises:
        HTTPException: 404 if enterprise/product not found, 500 for other errors

    """
    try:
        # If product_id is not a UUID, treat it as a product name and query by name
        try:
            from uuid import UUID

            UUID(product_id)
            # Valid UUID, use as-is
            resolved_product_id = product_id
        except ValueError:
            # Not a UUID, treat as product name and resolve to ID
            # Product names: "revenue_recovery" or "agent_builder"
            # Map to database names: "Revenue Recovery" or "Agent Builder"
            product_name_map = {
                "revenue_recovery": "Revenue Recovery",
                "agent_builder": "Agent Builder",
            }
            product_name = product_name_map.get(product_id.lower())
            if not product_name:
                msg = (
                    f"Invalid product identifier: {product_id}. "
                    "Must be a UUID or one of: revenue_recovery, agent_builder"
                )
                raise ValueError(msg) from None

            # Query data service to get product by name
            products_response = await data_client.list_entities(
                "tenant_product",
                filters={"name": f"eq:{product_name}"},
                page=1,
                page_size=1,
            )
            if not products_response.get("items"):
                raise ValueError(
                    f"Product '{product_name}' not found in database"
                ) from None

            resolved_product_id = products_response["items"][0]["id"]
            logger.debug(
                "Resolved product name to ID",
                product_name=product_id,
                resolved_id=resolved_product_id,
            )

        candidates = await candidate_service.generate_candidates(
            enterprise_id, resolved_product_id
        )
        return CandidateValuesResponse(**candidates)
    except ValueError as e:
        # Enterprise or product not found
        logger.error(
            "Invalid enterprise or product",
            enterprise_id=enterprise_id,
            product_id=product_id,
            error=str(e),
        )
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(e),
        ) from e
    except Exception as e:
        # APIM or other errors - log but return best-effort candidates
        logger.warning(
            "Error generating candidates, returning best-effort values",
            enterprise_id=enterprise_id,
            product_id=product_id,
            error_type=type(e).__name__,
            error_message=str(e),
        )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to generate candidate values: {str(e)}",
        ) from e


@router.post(
    "/wizard-complete",
    status_code=status.HTTP_201_CREATED,
    response_model=WizardCompleteResponse,
    summary="Complete tenant creation wizard",
    description="""Complete the tenant creation wizard by creating both tenant and
license.

This endpoint performs two separate operations:
1. Create tenant with status 'Requested'
2. Create license linked to the tenant

If tenant creation fails, a 500 error is returned.
If license creation fails, the response includes the tenant_id with license_error
(not a 500 error), allowing the frontend to retry license creation.

**Non-transactional behavior:**
Tenant and license are created as separate operations. If license creation fails,
the tenant still exists and the response indicates partial success.
    """,
)
async def complete_wizard(
    request: WizardCompleteRequest,
    background_tasks: BackgroundTasks,
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)],
    email_service: Annotated[EmailService, Depends(get_email_service)],
    slack_service: Annotated[SlackService, Depends(get_slack_service)],
    _: Annotated[dict, Depends(require_admin_or_collaborator)] = None,
) -> WizardCompleteResponse:
    """Complete tenant creation wizard.

    Creates tenant first, then license as a separate operation.
    Returns partial success if license creation fails.

    Args:
        request: Wizard completion request with tenant and license data
        background_tasks: FastAPI background tasks
        client: Virgo Data Service client
        email_service: Email service for notifications
        slack_service: Slack service for notifications

    Returns:
        WizardCompleteResponse with tenant_id and license status

    Raises:
        HTTPException: 500 if tenant creation fails (critical error)

    """
    # Step 1: Create tenant
    try:
        tenant_dict = {
            "name": request.name,
            "platform_id": request.platform_id,
            "platform_dns": request.platform_dns,
            "description": request.description,
            "environment": request.environment,
            "tenant_type": request.tenant_type,
            "enterprise_id": request.enterprise_id,
            "virgo_user_owner_user_id": request.virgo_user_owner_user_id,
            "customer_contact_tenant_admin_contact_id": (
                request.customer_contact_tenant_admin_contact_id
            ),
            "status": "Requested",
        }

        logger.info(
            "Creating tenant via wizard",
            platform_id=request.platform_id,
            environment=request.environment,
        )

        tenant_result = await client.create_entity("tenant", tenant_dict)
        tenant_id = tenant_result.get("id")

        logger.info(
            "Tenant created via wizard",
            tenant_id=tenant_id,
            platform_id=request.platform_id,
        )

        # Resolve owner display name for notifications
        requester_name = "Unknown"
        if request.virgo_user_owner_user_id:
            try:
                owner_user = await client.get_entity(
                    "user", request.virgo_user_owner_user_id
                )
                requester_name = owner_user.get("name") or "Unknown"
            except Exception:
                logger.warning(
                    "Could not resolve owner user name for wizard notification",
                    user_id=request.virgo_user_owner_user_id,
                )

        # Send notifications to SRE team in background
        background_tasks.add_task(
            email_service.send_tenant_creation_notification,
            tenant_result,
        )
        background_tasks.add_task(
            slack_service.send_tenant_creation_notification,
            tenant_result,
            requester_name,
        )

    except Exception as e:
        logger.error(
            "Failed to create tenant in wizard",
            platform_id=request.platform_id,
            error_type=type(e).__name__,
            error_message=str(e),
            exc_info=True,
        )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to create tenant: {str(e)}",
        ) from e

    # Step 2: Create license (non-transactional)
    license_id = None
    license_created = False
    license_error = None

    try:
        # Resolve product_id: may be a name like "revenue_recovery" instead of a UUID
        resolved_product_id = request.license.product_id
        try:
            from uuid import UUID

            UUID(resolved_product_id)
        except ValueError:
            # Not a UUID — resolve product name to UUID
            product_name_map = {
                "revenue_recovery": "Revenue Recovery",
                "agent_builder": "Agent Builder",
            }
            product_name = product_name_map.get(resolved_product_id.lower())
            if not product_name:
                raise ValueError(
                    f"Invalid product identifier: {resolved_product_id}"
                ) from None
            products_response = await client.list_entities(
                "tenant_product",
                filters={"name": f"eq:{product_name}"},
                page=1,
                page_size=1,
            )
            if not products_response.get("items"):
                raise ValueError(
                    f"Product '{product_name}' not found in database"
                ) from None
            resolved_product_id = products_response["items"][0]["id"]
            logger.debug(
                "Resolved product name to ID in wizard",
                product_name=request.license.product_id,
                resolved_id=resolved_product_id,
            )

        license_dict = {
            "tenant_id": tenant_id,
            "product_id": resolved_product_id,
            "license_volume": request.license.volume,
            "start_date": request.license.start_date.isoformat(),
            "end_date": request.license.end_date.isoformat(),
            "status": "Pending",
        }

        logger.info(
            "Creating license via wizard",
            tenant_id=tenant_id,
            product_id=request.license.product_id,
        )

        license_result = await client.create_entity(
            "tenant_product_license", license_dict
        )
        license_id = license_result.get("id")
        license_created = True

        logger.info(
            "License created via wizard",
            tenant_id=tenant_id,
            license_id=license_id,
        )

    except Exception as e:
        # License creation failed - log but don't raise
        # Tenant already exists, return partial success
        license_error = f"License creation failed: {str(e)}"
        logger.error(
            "Failed to create license in wizard",
            tenant_id=tenant_id,
            product_id=request.license.product_id,
            error_type=type(e).__name__,
            error_message=str(e),
            exc_info=True,
        )

    # Step 3: Persist hosting region (non-transactional — does not fail the wizard)
    if request.hosting_region:
        region_data = _REGION_MAP.get(request.hosting_region)
        if region_data:
            try:
                await client.create_entity(
                    "tenant_hosting_region",
                    {"tenant_id": tenant_id, **region_data},
                )
                logger.info(
                    "Hosting region saved for tenant",
                    tenant_id=tenant_id,
                    hosting_region=request.hosting_region,
                )
            except Exception as e:
                logger.warning(
                    "Failed to save hosting region (non-fatal)",
                    tenant_id=tenant_id,
                    hosting_region=request.hosting_region,
                    error_message=str(e),
                )
        else:
            logger.warning(
                "Unknown hosting region key, skipping persistence",
                tenant_id=tenant_id,
                hosting_region=request.hosting_region,
            )

    # Step 4: Return response
    return WizardCompleteResponse(
        tenant_id=tenant_id,
        tenant_created=True,
        license_id=license_id,
        license_created=license_created,
        license_error=license_error,
    )


@router.post(
    "/deployment-request",
    summary="Submit a deployment request via Azure APIM",
    description="""Proxy a deployment request to the Azure APIM
deployment-request endpoint with the subscription key added server-side.

Returns the raw response from the APIM service.
    """,
)
async def create_deployment_request(
    request: DeploymentRequestPayload,
    apim_client: Annotated[AzureAPIMClient, Depends(get_apim_client)],
) -> dict[str, Any]:
    """Submit a deployment request to Azure APIM.

    Args:
        request: Deployment request payload.
        apim_client: Azure APIM client instance.

    Returns:
        Response JSON from the APIM deployment-request endpoint.

    Raises:
        HTTPException: 502 if APIM service is unavailable.

    """
    try:
        result = await apim_client.create_deployment_request(request.model_dump())
        return result
    except Exception as e:
        logger.error(
            "Deployment request failed",
            customer=request.customer,
            environment=request.environment,
            error_type=type(e).__name__,
            error_message=str(e),
            exc_info=True,
        )
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Deployment request service unavailable",
        ) from e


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
    _: Annotated[dict, Depends(require_admin_or_collaborator)] = None,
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
            mode="json", exclude={"id", "created_at", "updated_at"}
        )
        tenant_dict["status"] = "Requested"

        result = await client.create_entity("tenant", tenant_dict)
        created_tenant = Tenant(**result)

        # Send email notification to SRE team in background
        background_tasks.add_task(
            email_service.send_tenant_creation_notification,
            created_tenant.model_dump(mode="json"),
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
    page_size: Annotated[int, Query(ge=1, le=1000)] = 50,
    sort_by: Annotated[str | None, Query()] = None,
    sort_order: Annotated[str, Query(pattern="^(asc|desc)(,(asc|desc))*$")] = "asc",
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)] = None,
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
    _: Annotated[dict, Depends(require_tenant_writer)] = None,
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
            mode="json", exclude={"id", "created_at", "updated_at"}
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
                updated_tenant.model_dump(mode="json"),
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
    _: Annotated[dict, Depends(require_tenant_writer)] = None,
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
            mode="json",
            exclude_unset=True,
            exclude={"id", "created_at", "updated_at"},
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
                updated_tenant.model_dump(mode="json"),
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


@router.post(
    "/validate-unique",
    response_model=UniquenessCheckResponse,
    summary="Validate tenant field uniqueness",
    description="""Validate platform name and/or platform ID uniqueness.

**Platform name validation:**
- Case-insensitive comparison
- Alphabetical characters only (non-alpha stripped before comparison)
- Checks against all existing tenants including deleted ones
- Example: "Acme Corp", "acme corp", and "AcmeCorp" are considered identical

**Platform ID validation:**
- Exact match comparison
- Checks against all existing tenants including deleted ones

**Request:**
At least one field (platform_name or platform_id) must be provided.

**Response:**
Returns per-field availability results only for the fields that were requested.
    """,
)
async def validate_tenant_uniqueness(
    request: UniquenessCheckRequest,
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)],
) -> UniquenessCheckResponse:
    """Validate tenant platform name and/or platform ID uniqueness.

    Args:
        request: Uniqueness check request with optional platform_name and/or
                platform_id
        client: Virgo Data Service client

    Returns:
        Per-field uniqueness results

    Raises:
        HTTPException: 422 if no fields provided, 500 for internal errors

    """
    if not request.platform_name and not request.platform_id:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="At least one field (platform_name or platform_id) must be provided",
        )

    response = UniquenessCheckResponse()

    # Helper function for alphabetical-only normalization
    def normalize_name(name: str) -> str:
        """Strip non-alphabetical characters and lowercase."""
        return "".join(c.lower() for c in name if c.isalpha())

    # Check platform_name uniqueness
    if request.platform_name:
        logger.info(
            "Checking platform_name uniqueness",
            platform_name=request.platform_name,
        )

        try:
            # Use contains filter to narrow results, then exact match in Python
            results = await client.list_entities(
                "tenant",
                page=1,
                page_size=100,
                filters={"name": f"contains:{request.platform_name}"},
            )

            clean_input = normalize_name(request.platform_name)
            is_available = True

            for item in results.get("items", []):
                item_name = item.get("name", "")
                if normalize_name(item_name) == clean_input:
                    is_available = False
                    logger.info(
                        "Platform name already exists",
                        requested=request.platform_name,
                        existing=item_name,
                    )
                    break

            response.platform_name = FieldUniquenessResult(
                available=is_available,
                value=request.platform_name,
            )

            logger.info(
                "Platform name uniqueness check complete",
                platform_name=request.platform_name,
                available=is_available,
            )

        except Exception as e:
            logger.error(
                "Failed to check platform_name uniqueness",
                platform_name=request.platform_name,
                error_type=type(e).__name__,
                error_message=str(e),
                exc_info=True,
            )
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to check platform_name uniqueness: {str(e)}",
            ) from e

    # Check platform_id uniqueness
    if request.platform_id:
        logger.info(
            "Checking platform_id uniqueness",
            platform_id=request.platform_id,
        )

        try:
            results = await client.list_entities(
                "tenant",
                page=1,
                page_size=1,
                filters={"platform_id": f"eq:{request.platform_id}"},
            )

            total = results.get("total", 0)
            is_available = total == 0

            response.platform_id = FieldUniquenessResult(
                available=is_available,
                value=request.platform_id,
            )

            logger.info(
                "Platform ID uniqueness check complete",
                platform_id=request.platform_id,
                available=is_available,
            )

        except Exception as e:
            logger.error(
                "Failed to check platform_id uniqueness",
                platform_id=request.platform_id,
                error_type=type(e).__name__,
                error_message=str(e),
                exc_info=True,
            )
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to check platform_id uniqueness: {str(e)}",
            ) from e

    return response


@router.delete(
    "/{tenant_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def delete_tenant(
    tenant_id: UUID,
    client: Annotated[VirgoDataClient, Depends(get_virgo_data_client)],
    _: Annotated[dict, Depends(require_tenant_writer)] = None,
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

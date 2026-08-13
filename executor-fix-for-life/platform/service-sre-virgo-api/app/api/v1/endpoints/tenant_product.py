"""Tenant product catalog endpoints."""

from typing import Annotated, Any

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
from app.models import TenantProduct

logger = setup_logging(settings.service_name)

router = APIRouter(prefix="/tenant_products", tags=["Tenant Products"])


@router.get(
    "",
    response_model=dict[str, Any],
    summary="List tenant products",
    description="List available tenant products (product catalog) with pagination.",
)
async def list_tenant_products(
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
    """List tenant products with pagination, filtering, and sorting."""
    pagination_sorting_params = {"page", "page_size", "sort_by", "sort_order"}
    filters = {
        key: value
        for key, value in request.query_params.items()
        if key not in pagination_sorting_params
    }

    try:
        results = await client.list_entities(
            "tenant_product", page, page_size, sort_by, sort_order, filters
        )
        items = results.get("items", [])
        return {
            "items": [TenantProduct(**item) for item in items],
            "total": results.get("total", len(items)),
            "page": page,
            "page_size": page_size,
        }
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to list tenant products: {str(e)}",
        ) from e

"""Table CRUD endpoints — /api/v1/tables/{table}/..."""

import logging

from fastapi import APIRouter, Depends, Query, Response

from app.core.dependencies import get_relational_manager
from app.managers.relational_data_manager import RelationalDataManager
from app.models.requests import (
    BulkCreateRequest,
    BulkDeleteRequest,
    BulkUpdateRequest,
    CreateRequest,
    TableQueryRequest,
    UpdateRequest,
    UpsertRequest,
)
from app.models.responses import (
    BulkOperationResponse,
    PaginatedTableResponse,
    RowResponse,
)

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/tables", tags=["tables"])


# ─── Specific literal-suffix routes first (to avoid collision with /{id}) ────


@router.post("/{table}/query", response_model=PaginatedTableResponse)
async def query_table(
    table: str,
    req: TableQueryRequest,
    manager: RelationalDataManager = Depends(get_relational_manager),
) -> PaginatedTableResponse:
    """Run a filtered, sorted, paginated query with optional join eager-loading."""
    return await manager.query(table, req)


@router.post("/{table}/upsert", response_model=RowResponse)
async def upsert_row(
    table: str,
    req: UpsertRequest,
    response: Response,
    manager: RelationalDataManager = Depends(get_relational_manager),
) -> RowResponse:
    """Insert or update by ID using PostgreSQL ON CONFLICT DO UPDATE.

    Returns 201 when a new row is created; 200 when an existing row is updated.
    """
    result, was_created = await manager.upsert_row(table, req)
    response.status_code = 201 if was_created else 200
    return result


@router.post("/{table}/bulk", response_model=BulkOperationResponse, status_code=201)
async def bulk_create(
    table: str,
    req: BulkCreateRequest,
    manager: RelationalDataManager = Depends(get_relational_manager),
) -> BulkOperationResponse:
    """Batch insert rows into the specified table."""
    return await manager.bulk_create(table, req)


@router.put("/{table}/bulk", response_model=BulkOperationResponse)
async def bulk_update(
    table: str,
    req: BulkUpdateRequest,
    manager: RelationalDataManager = Depends(get_relational_manager),
) -> BulkOperationResponse:
    """Batch partial update of rows in the specified table."""
    return await manager.bulk_update(table, req)


@router.delete("/{table}/bulk", response_model=BulkOperationResponse)
async def bulk_delete(
    table: str,
    req: BulkDeleteRequest,
    manager: RelationalDataManager = Depends(get_relational_manager),
) -> BulkOperationResponse:
    """Batch delete rows using direct SQL (no ORM cascade).

    Use the transaction endpoint if cascading lifecycle behavior is required.

    Note: HTTP DELETE with a request body is technically valid (RFC 7231) but
    non-standard. Some proxies and HTTP clients drop the body silently. Callers
    should use an HTTP client that explicitly supports DELETE + body (e.g. httpx,
    requests, curl -X DELETE -d '...')
    """
    return await manager.bulk_delete(table, req)


# ─── Generic table routes ─────────────────────────────────────────────────────


@router.get("/{table}", response_model=PaginatedTableResponse)
async def list_rows(
    table: str,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=1000),
    manager: RelationalDataManager = Depends(get_relational_manager),
) -> PaginatedTableResponse:
    """Return a paginated list of rows. No relationship data is included."""
    return await manager.list_rows(table, page, page_size)


@router.post("/{table}", response_model=RowResponse, status_code=201)
async def create_row(
    table: str,
    req: CreateRequest,
    manager: RelationalDataManager = Depends(get_relational_manager),
) -> RowResponse:
    """Insert a single row and return the persisted record."""
    return await manager.create_row(table, req)


# ─── ID-parameterised routes last ────────────────────────────────────────────


@router.get("/{table}/{id}", response_model=RowResponse)
async def get_row(
    table: str,
    id: str,
    joins: str | None = Query(
        default=None,
        description="Comma-separated dot-notation paths (e.g. services.adjustments)",
    ),
    manager: RelationalDataManager = Depends(get_relational_manager),
) -> RowResponse:
    """Fetch a single row by ID with optional eager-loaded relationships."""
    join_paths = [j.strip() for j in joins.split(",")] if joins else []
    return await manager.get_row(table, id, join_paths)


@router.put("/{table}/{id}", response_model=RowResponse)
async def update_row(
    table: str,
    id: str,
    req: UpdateRequest,
    manager: RelationalDataManager = Depends(get_relational_manager),
) -> RowResponse:
    """Update specific fields on a row. Unknown keys are silently ignored."""
    return await manager.update_row(table, id, req)


@router.delete("/{table}/{id}", status_code=204)
async def delete_row(
    table: str,
    id: str,
    manager: RelationalDataManager = Depends(get_relational_manager),
) -> None:
    """Delete a single row. Owned children are removed via ORM cascade."""
    await manager.delete_row(table, id)

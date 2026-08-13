"""API response models for relational data endpoints."""

from typing import Any
from uuid import UUID

from pydantic import BaseModel, Field


class RowResponse(BaseModel):
    """Response envelope for single-row operations."""

    id: UUID | str
    table: str
    data: dict[str, Any]


class PaginatedTableResponse(BaseModel):
    """Paginated list/query response."""

    items: list[dict[str, Any]]
    total: int
    page: int
    page_size: int
    total_pages: int


class BulkOperationResponse(BaseModel):
    """Response for bulk operations; only relevant counters are populated."""

    rows_created: int = 0
    rows_updated: int = 0
    rows_deleted: int = 0
    ids: list[UUID | str] = Field(default_factory=list)


class TransactionResult(BaseModel):
    """Response for POST /transactions."""

    operations_applied: int
    rows: list[RowResponse]

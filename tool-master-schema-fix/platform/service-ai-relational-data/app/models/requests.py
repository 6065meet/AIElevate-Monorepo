"""API request models for relational data endpoints."""

from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, Field, model_validator

from app.utils.filtering import FilterOperator


class FilterSpec(BaseModel):
    """Single filter condition."""

    field: str
    operator: FilterOperator
    value: Any


class OrderSpec(BaseModel):
    """Single sort specification."""

    field: str
    direction: Literal["asc", "desc"] = "asc"


class TableQueryRequest(BaseModel):
    """Request body for POST /tables/{table}/query."""

    filters: list[FilterSpec] = Field(default_factory=list)
    joins: list[str] = Field(default_factory=list)
    order_by: list[OrderSpec] = Field(default_factory=list)
    page: int = Field(default=1, ge=1)
    page_size: int = Field(default=50, ge=1, le=1000)
    select: list[str] | None = None


class CreateRequest(BaseModel):
    """Request body for POST /tables/{table}."""

    data: dict[str, Any]


class UpdateRequest(BaseModel):
    """Request body for PUT /tables/{table}/{id}."""

    data: dict[str, Any]


class UpsertRequest(BaseModel):
    """Request body for POST /tables/{table}/upsert."""

    id: UUID | str
    data: dict[str, Any]


class BulkCreateRequest(BaseModel):
    """Request body for POST /tables/{table}/bulk."""

    rows: list[dict[str, Any]]


class BulkUpdateRow(BaseModel):
    """Single row entry in a bulk update request."""

    id: UUID | str
    data: dict[str, Any]


class BulkUpdateRequest(BaseModel):
    """Request body for PUT /tables/{table}/bulk."""

    rows: list[BulkUpdateRow]


class BulkDeleteRequest(BaseModel):
    """Request body for DELETE /tables/{table}/bulk."""

    ids: list[UUID | str]


class NodeOperation(BaseModel):
    """A single node in a recursive transaction graph."""

    operation: Literal["create", "update", "delete", "upsert"]
    table: str
    id: UUID | str | None = None
    data: dict[str, Any] | None = None
    relationship: str | None = None
    children: list["NodeOperation"] = Field(default_factory=list)

    @model_validator(mode="after")
    def _validate_required_fields(self) -> "NodeOperation":
        if self.operation in {"update", "delete", "upsert"} and self.id is None:
            raise ValueError("'id' is required for update/delete/upsert operations")
        if self.operation in {"create", "update", "upsert"} and self.data is None:
            raise ValueError("'data' is required for create/update/upsert operations")
        return self


NodeOperation.model_rebuild()


class TransactionRequest(BaseModel):
    """Request body for POST /transactions."""

    operations: list[NodeOperation]

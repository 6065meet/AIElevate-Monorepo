"""Manager for all relational data CRUD and transaction operations."""

from __future__ import annotations

import logging
from datetime import datetime
from typing import Any
from uuid import UUID

from fastapi import HTTPException
from pydantic import ValidationError
from sqlalchemy import DateTime, delete, func, inspect, select
from sqlalchemy.dialects.postgresql import UUID as PostgresUUID
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.table_registry import (
    resolve_create_schema,
    resolve_model,
    resolve_update_schema,
)
from app.models.base import BaseModel as Base
from app.models.requests import (
    BulkCreateRequest,
    BulkDeleteRequest,
    BulkUpdateRequest,
    CreateRequest,
    FilterSpec,
    NodeOperation,
    OrderSpec,
    TableQueryRequest,
    TransactionRequest,
    UpdateRequest,
    UpsertRequest,
)
from app.models.responses import (
    BulkOperationResponse,
    PaginatedTableResponse,
    RowResponse,
    TransactionResult,
)
from app.utils.filtering import FilterOperator

logger = logging.getLogger(__name__)

# Root operation ordering for transaction engine (create → upsert → update → delete)
_ROOT_ORDER: dict[str, int] = {"create": 0, "upsert": 1, "update": 2, "delete": 3}


class RelationalDataManager:
    """Handles all relational data operations against PostgreSQL via SQLAlchemy."""

    def __init__(self, db: AsyncSession) -> None:
        """Initialize with the current request's async database session."""
        self.db = db

    # ─────────────────────────────────────────────────────────────
    # Data helpers
    # ─────────────────────────────────────────────────────────────

    @staticmethod
    def _coerce_column_value(column: Any, value: Any) -> Any:
        """Coerce JSON-compatible values for known SQLAlchemy column types."""
        if value is None:
            return None
        if isinstance(column.type, DateTime) and isinstance(value, str):
            normalized = value.replace("Z", "+00:00")
            return datetime.fromisoformat(normalized)
        if isinstance(column.type, PostgresUUID) and isinstance(value, str):
            try:
                return UUID(value)
            except ValueError as exc:
                raise HTTPException(
                    status_code=422,
                    detail=f"Invalid UUID value: '{value}'",
                ) from exc
        return value

    @classmethod
    def _coerce_primary_key(cls, model: type[Base], row_id: Any) -> Any:
        """Coerce a row ID according to the model's primary-key column type."""
        primary_key = inspect(model).primary_key
        if not primary_key:
            return row_id
        return cls._coerce_column_value(primary_key[0], row_id)

    @classmethod
    def _filter_data(cls, model: type[Base], data: dict[str, Any]) -> dict[str, Any]:
        """Return only keys from data that exist as mapped column attributes."""
        try:
            columns = {
                attr.key: attr.columns[0] for attr in inspect(model).column_attrs
            }
        except Exception:
            # Fallback for mocks / non-mapped types
            return {k: v for k, v in data.items() if hasattr(model, k)}
        return {
            key: cls._coerce_column_value(columns[key], value)
            for key, value in data.items()
            if key in columns
        }

    @classmethod
    def _validate_data(
        cls, table: str, data: dict[str, Any], is_update: bool = False
    ) -> dict[str, Any]:
        """Validate data against Pydantic schema and return valid dictionary."""
        try:
            model = resolve_model(table)
            data = cls._filter_data(model, data)
            if is_update:
                schema = resolve_update_schema(table)
            else:
                schema = resolve_create_schema(table)

            validated = schema.model_validate(data)
            return validated.model_dump(exclude_unset=True)
        except ValidationError as e:
            raise HTTPException(status_code=422, detail=e.errors()) from e

    @classmethod
    def _apply_data(cls, instance: Any, data: dict[str, Any]) -> None:
        """Set mapped column attributes from data dict, ignoring unknown keys."""
        try:
            columns = {
                attr.key: attr.columns[0]
                for attr in inspect(instance).mapper.column_attrs
            }
        except Exception:
            for key, value in data.items():
                if hasattr(instance, key):
                    setattr(instance, key, value)
            return

        for key, value in data.items():
            if key in columns:
                setattr(
                    instance,
                    key,
                    cls._coerce_column_value(columns[key], value),
                )

    # ─────────────────────────────────────────────────────────────
    # Serialization helpers
    # ─────────────────────────────────────────────────────────────

    def _model_to_flat_dict(self, instance: Any) -> dict[str, Any]:
        """Serialize an ORM instance to a plain dict.

        Includes all column attributes and any eagerly-loaded relationships.
        Unloaded relationships are skipped to avoid triggering async lazy loads.
        """
        state = inspect(instance)
        result: dict[str, Any] = {}

        for attr in state.mapper.column_attrs:
            result[attr.key] = getattr(instance, attr.key)

        for rel in state.mapper.relationships:
            if rel.key in state.unloaded:
                continue
            value = getattr(instance, rel.key)
            if isinstance(value, list):
                result[rel.key] = [self._model_to_flat_dict(v) for v in value]
            elif value is not None:
                result[rel.key] = self._model_to_flat_dict(value)
            else:
                result[rel.key] = None

        return result

    def _to_row_response(self, instance: Any, table: str) -> RowResponse:
        """Convert an ORM instance to a RowResponse (id at top level, rest in data)."""
        row_dict = self._model_to_flat_dict(instance)
        row_id = row_dict.pop("id")
        return RowResponse(id=row_id, table=table, data=row_dict)

    # ─────────────────────────────────────────────────────────────
    # Query building helpers
    # ─────────────────────────────────────────────────────────────

    def _build_filters(self, model: type[Base], filters: list[FilterSpec]) -> list[Any]:
        """Map FilterSpec objects to SQLAlchemy WHERE clauses."""
        clauses: list[Any] = []
        columns = {attr.key: attr.columns[0] for attr in inspect(model).column_attrs}
        for f in filters:
            if f.field not in columns:
                raise HTTPException(
                    status_code=400,
                    detail=(
                        f"Unknown filter field '{f.field}'"
                        f" on table '{model.__tablename__}'"
                    ),
                )
            column = getattr(model, f.field)
            value = self._coerce_column_value(columns[f.field], f.value)
            match f.operator:
                case FilterOperator.EQ:
                    clauses.append(column == value)
                case FilterOperator.NE:
                    clauses.append(column != value)
                case FilterOperator.GT:
                    clauses.append(column > value)
                case FilterOperator.GTE:
                    clauses.append(column >= value)
                case FilterOperator.LT:
                    clauses.append(column < value)
                case FilterOperator.LTE:
                    clauses.append(column <= value)
                case FilterOperator.CONTAINS:
                    clauses.append(column.ilike(f"%{value}%"))
                case FilterOperator.IN:
                    values = f.value if isinstance(f.value, list) else [f.value]
                    values = [
                        self._coerce_column_value(columns[f.field], item)
                        for item in values
                    ]
                    clauses.append(column.in_(values))
        return clauses

    def _build_order(self, model: type[Base], order_by: list[OrderSpec]) -> list[Any]:
        """Map OrderSpec objects to SQLAlchemy ORDER BY clauses."""
        clauses: list[Any] = []
        column_keys = {attr.key for attr in inspect(model).column_attrs}
        for o in order_by:
            if o.field not in column_keys:
                raise HTTPException(
                    status_code=400,
                    detail=(
                        f"Unknown order field '{o.field}'"
                        f" on table '{model.__tablename__}'"
                    ),
                )
            column = getattr(model, o.field)
            clauses.append(column.desc() if o.direction == "desc" else column.asc())
        return clauses

    def _resolve_load_options(
        self, model: type[Base], join_paths: list[str]
    ) -> list[Any]:
        """Resolve dot-notation join paths to chained selectinload() options.

        E.g. "a.b" → selectinload(Model.a).selectinload(RelatedModel.b)
        """
        options: list[Any] = []
        for path in join_paths:
            parts = path.split(".")
            current_model = model
            loader: Any = None
            for part in parts:
                rel_attr = getattr(current_model, part, None)
                prop = (
                    getattr(rel_attr, "property", None)
                    if rel_attr is not None
                    else None
                )  # noqa: E501
                if prop is None or not hasattr(prop, "mapper"):
                    raise HTTPException(
                        status_code=400,
                        detail=(
                            f"Unknown join path segment '{part}'"
                            f" on '{current_model.__tablename__}'"
                        ),
                    )
                loader = (
                    selectinload(rel_attr)
                    if loader is None
                    else loader.selectinload(rel_attr)
                )
                current_model = prop.mapper.class_
            if loader is not None:
                options.append(loader)
        return options

    # ─────────────────────────────────────────────────────────────
    # Error translation
    # ─────────────────────────────────────────────────────────────

    def _translate_error(self, exc: Exception) -> HTTPException:
        """Normalize database and application errors to HTTPException."""
        if isinstance(exc, HTTPException):
            return exc
        if isinstance(exc, IntegrityError):
            return HTTPException(
                status_code=409,
                detail=f"Integrity constraint violation: {exc.orig}",
            )
        logger.error(
            "Relational data operation failed: %s",
            exc,
            exc_info=(type(exc), exc, exc.__traceback__),
        )
        return HTTPException(status_code=500, detail="Internal server error")

    # ─────────────────────────────────────────────────────────────
    # Core DB helpers
    # ─────────────────────────────────────────────────────────────

    async def _get_required(self, model: type[Base], row_id: Any) -> Any:
        """Fetch a row by primary key or raise HTTP 404."""
        row_id = self._coerce_primary_key(model, row_id)
        row = await self.db.get(model, row_id)
        if row is None:
            raise HTTPException(
                status_code=404,
                detail=f"Row '{row_id}' not found in '{model.__tablename__}'",
            )
        return row

    # ─────────────────────────────────────────────────────────────
    # CRUD operations
    # ─────────────────────────────────────────────────────────────

    async def query(self, table: str, req: TableQueryRequest) -> PaginatedTableResponse:
        """POST /tables/{table}/query — filtered, paginated, sorted query with joins."""
        try:
            model = resolve_model(table)
            filter_clauses = self._build_filters(model, req.filters)
            order_clauses = self._build_order(model, req.order_by)
            load_options = self._resolve_load_options(model, req.joins)
            skip = (req.page - 1) * req.page_size

            count_stmt = select(func.count()).select_from(model)
            if filter_clauses:
                count_stmt = count_stmt.where(*filter_clauses)
            total: int = (await self.db.execute(count_stmt)).scalar_one()

            stmt = select(model)
            if filter_clauses:
                stmt = stmt.where(*filter_clauses)
            if load_options:
                stmt = stmt.options(*load_options)
            if order_clauses:
                stmt = stmt.order_by(*order_clauses)
            stmt = stmt.offset(skip).limit(req.page_size)

            rows = (await self.db.execute(stmt)).scalars().all()
            total_pages = (
                (total + req.page_size - 1) // req.page_size if req.page_size else 0
            )

            items = [self._model_to_flat_dict(r) for r in rows]
            if req.select:
                allowed = set(req.select) | {"id"}
                items = [
                    {k: v for k, v in item.items() if k in allowed} for item in items
                ]  # noqa: E501
            return PaginatedTableResponse(
                items=items,
                total=total,
                page=req.page,
                page_size=req.page_size,
                total_pages=total_pages,
            )
        except Exception as exc:
            raise self._translate_error(exc) from exc

    async def list_rows(
        self, table: str, page: int, page_size: int
    ) -> PaginatedTableResponse:
        """GET /tables/{table} — simple paginated row list, no joins."""
        try:
            model = resolve_model(table)
            skip = (page - 1) * page_size

            total: int = (
                await self.db.execute(select(func.count()).select_from(model))
            ).scalar_one()

            rows = (
                (await self.db.execute(select(model).offset(skip).limit(page_size)))
                .scalars()
                .all()
            )

            total_pages = (total + page_size - 1) // page_size if page_size else 0

            return PaginatedTableResponse(
                items=[self._model_to_flat_dict(r) for r in rows],
                total=total,
                page=page,
                page_size=page_size,
                total_pages=total_pages,
            )
        except Exception as exc:
            raise self._translate_error(exc) from exc

    async def get_row(
        self, table: str, row_id: str, join_paths: list[str]
    ) -> RowResponse:
        """GET /tables/{table}/{id} — fetch single row with optional eager joins."""
        try:
            model = resolve_model(table)
            row_id = self._coerce_primary_key(model, row_id)
            load_options = self._resolve_load_options(model, join_paths)

            if load_options:
                stmt = select(model).where(model.id == row_id).options(*load_options)
                row = (await self.db.execute(stmt)).scalars().first()
                if row is None:
                    raise HTTPException(
                        status_code=404,
                        detail=f"Row '{row_id}' not found in '{table}'",
                    )
            else:
                row = await self._get_required(model, row_id)

            return self._to_row_response(row, table)
        except Exception as exc:
            raise self._translate_error(exc) from exc

    async def create_row(self, table: str, req: CreateRequest) -> RowResponse:
        """POST /tables/{table} — insert a single row."""
        try:
            model = resolve_model(table)
            row = model(**self._validate_data(table, req.data))
            self.db.add(row)
            await self.db.flush()
            await self.db.commit()
            await self.db.refresh(row)
            return self._to_row_response(row, table)
        except Exception as exc:
            await self.db.rollback()
            raise self._translate_error(exc) from exc

    async def update_row(
        self, table: str, row_id: str, req: UpdateRequest
    ) -> RowResponse:
        """PUT /tables/{table}/{id} — partial update of a single row."""
        try:
            model = resolve_model(table)
            row = await self._get_required(model, row_id)
            validated = self._validate_data(table, req.data, is_update=True)
            self._apply_data(row, validated)
            self.db.add(row)
            await self.db.commit()
            await self.db.refresh(row)
            return self._to_row_response(row, table)
        except Exception as exc:
            await self.db.rollback()
            raise self._translate_error(exc) from exc

    async def upsert_row(
        self, table: str, req: UpsertRequest
    ) -> tuple[RowResponse, bool]:
        """POST /tables/{table}/upsert — PostgreSQL ON CONFLICT DO UPDATE.

        Returns (RowResponse, was_created) where was_created drives 201 vs 200.
        """
        try:
            model = resolve_model(table)
            data = self._validate_data(table, req.data)
            row_id = self._coerce_primary_key(model, req.id)

            existing = await self.db.get(model, row_id)
            was_created = existing is None

            stmt = pg_insert(model.__table__).values(id=row_id, **data)
            stmt = stmt.on_conflict_do_update(
                index_elements=["id"],
                set_={k: stmt.excluded[k] for k in data},
            )
            await self.db.execute(stmt)
            await self.db.commit()

            # Re-fetch bypassing identity map to get DB-current state
            result = await self.db.execute(
                select(model)
                .where(model.id == row_id)
                .execution_options(populate_existing=True)
            )
            row = result.scalars().first()
            return self._to_row_response(row, table), was_created
        except Exception as exc:
            await self.db.rollback()
            raise self._translate_error(exc) from exc

    async def delete_row(self, table: str, row_id: str) -> None:
        """DELETE /tables/{table}/{id} — ORM delete (triggers cascade)."""
        try:
            model = resolve_model(table)
            row = await self._get_required(model, row_id)
            await self.db.delete(row)
            await self.db.commit()
        except Exception as exc:
            await self.db.rollback()
            raise self._translate_error(exc) from exc

    async def bulk_create(
        self, table: str, req: BulkCreateRequest
    ) -> BulkOperationResponse:
        """POST /tables/{table}/bulk — batch insert rows."""
        try:
            model = resolve_model(table)
            rows = [
                model(**self._validate_data(table, row_data)) for row_data in req.rows
            ]
            self.db.add_all(rows)
            await self.db.flush()
            await self.db.commit()
            return BulkOperationResponse(
                rows_created=len(rows),
                ids=[row.id for row in rows],
            )
        except Exception as exc:
            await self.db.rollback()
            raise self._translate_error(exc) from exc

    async def bulk_update(
        self, table: str, req: BulkUpdateRequest
    ) -> BulkOperationResponse:
        """PUT /tables/{table}/bulk — batch partial updates."""
        try:
            model = resolve_model(table)
            updated = 0
            for row_update in req.rows:
                row = await self._get_required(model, row_update.id)
                validated = self._validate_data(table, row_update.data, is_update=True)
                self._apply_data(row, validated)
                self.db.add(row)
                updated += 1
            await self.db.commit()
            return BulkOperationResponse(rows_updated=updated)
        except Exception as exc:
            await self.db.rollback()
            raise self._translate_error(exc) from exc

    async def bulk_delete(
        self, table: str, req: BulkDeleteRequest
    ) -> BulkOperationResponse:
        """DELETE /tables/{table}/bulk — direct SQL delete, no ORM cascade."""
        try:
            model = resolve_model(table)
            stmt = delete(model).where(model.id.in_(req.ids))
            result = await self.db.execute(stmt)
            await self.db.commit()
            return BulkOperationResponse(rows_deleted=result.rowcount)
        except Exception as exc:
            await self.db.rollback()
            raise self._translate_error(exc) from exc

    # ─────────────────────────────────────────────────────────────
    # Transaction engine
    # ─────────────────────────────────────────────────────────────

    def _inject_fk(
        self,
        parent_model: type[Base],
        parent_id: Any,
        rel_name: str,
    ) -> dict[str, Any]:
        """Derive FK column→value mapping from SQLAlchemy relationship metadata."""
        mapper = inspect(parent_model)
        if rel_name not in mapper.relationships:
            raise HTTPException(
                status_code=400,
                detail=(
                    f"Unknown relationship '{rel_name}'"
                    f" on table '{parent_model.__tablename__}'"
                ),
            )
        rel = mapper.relationships[rel_name]
        pairs = list(rel.synchronize_pairs)
        return {remote.key: parent_id for _, remote in pairs}

    async def _process_node(
        self,
        node: NodeOperation,
        parent_model: type[Base] | None,
        parent_id: Any | None,
    ) -> list[RowResponse]:
        """Recursively process a transaction node and its children.

        Parent operations are persisted and flushed before children are processed
        so that the generated parent ID is available for FK injection.
        """
        model = resolve_model(node.table)
        data: dict[str, Any] = dict(node.data or {})

        # Inject parent FK when operating as an owned child
        if node.relationship and parent_model is not None and parent_id is not None:
            fk_update = self._inject_fk(parent_model, parent_id, node.relationship)
            data.update(fk_update)

        if node.operation == "delete":
            row = await self._get_required(model, node.id)
            child_rows: list[RowResponse] = []
            for child in node.children:
                child_rows.extend(await self._process_node(child, model, node.id))
            await self.db.delete(row)
            return [RowResponse(id=node.id, table=node.table, data={})] + child_rows

        if node.operation == "create":
            row = model(**self._validate_data(node.table, data))
            self.db.add(row)
            await self.db.flush()
            child_rows = []
            for child in node.children:
                child_rows.extend(await self._process_node(child, model, row.id))
            return [self._to_row_response(row, node.table)] + child_rows

        if node.operation == "upsert":
            # Uses get-or-create within the transaction rather than the PostgreSQL
            # dialect INSERT ON CONFLICT, because we rely on flush() to propagate
            # the generated ID to child FK injection in the same transaction.
            upsert_id = node.id
            if upsert_id and (existing := await self.db.get(model, upsert_id)):
                validated = self._validate_data(node.table, data, is_update=True)
                self._apply_data(existing, validated)
                row = existing
            else:
                init = self._validate_data(node.table, data)
                if upsert_id:
                    init["id"] = upsert_id
                row = model(**init)
                self.db.add(row)
            await self.db.flush()
            child_rows = []
            for child in node.children:
                child_rows.extend(await self._process_node(child, model, row.id))
            return [self._to_row_response(row, node.table)] + child_rows

        if node.operation == "update":
            row = await self._get_required(model, node.id)
            validated = self._validate_data(node.table, data, is_update=True)
            self._apply_data(row, validated)
            self.db.add(row)
            await self.db.flush()
            child_rows = []
            for child in node.children:
                child_rows.extend(await self._process_node(child, model, row.id))
            return [self._to_row_response(row, node.table)] + child_rows

        raise HTTPException(
            status_code=400, detail=f"Unsupported operation: {node.operation}"
        )

    async def execute_transaction(self, req: TransactionRequest) -> TransactionResult:
        """POST /transactions — execute recursive object graph atomically.

        Root operations are sorted create → upsert → update → delete.
        commit() is called once at the end; any failure triggers full rollback.
        """
        try:
            ordered = sorted(
                req.operations,
                key=lambda op: _ROOT_ORDER.get(op.operation, 99),
            )
            rows: list[RowResponse] = []
            for op in ordered:
                rows.extend(await self._process_node(op, None, None))
            await self.db.commit()
            return TransactionResult(operations_applied=len(rows), rows=rows)
        except Exception as exc:
            await self.db.rollback()
            raise self._translate_error(exc) from exc

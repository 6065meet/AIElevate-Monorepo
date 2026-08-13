"""Base CRUD service with generic database operations."""

from typing import Any, Generic, TypeVar
from uuid import UUID

from pydantic import BaseModel
from sqlalchemy import asc, desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import Base
from app.utils.filtering import build_filter_clause

ModelType = TypeVar("ModelType", bound=Base)
CreateSchemaType = TypeVar("CreateSchemaType", bound=BaseModel)
UpdateSchemaType = TypeVar("UpdateSchemaType", bound=BaseModel)


class BaseCRUDService(Generic[ModelType, CreateSchemaType, UpdateSchemaType]):
    """Base class for CRUD operations on database models."""

    def __init__(self, model: type[ModelType]):
        """Initialize with SQLAlchemy model class.

        Args:
            model: SQLAlchemy model class

        """
        self.model = model

    async def get(self, db: AsyncSession, id: UUID) -> ModelType | None:
        """Get a single record by ID.

        Args:
            db: Database session
            id: Record UUID

        Returns:
            Model instance or None if not found

        """
        result = await db.execute(select(self.model).where(self.model.id == id))
        return result.scalar_one_or_none()

    async def get_multi(
        self,
        db: AsyncSession,
        *,
        skip: int = 0,
        limit: int = 100,
        filters: dict[str, Any] | None = None,
        sort_by: str | None = None,
        sort_order: str = "asc",
    ) -> list[ModelType]:
        """Get multiple records with pagination, filtering, and sorting.

        Args:
            db: Database session
            skip: Number of records to skip
            limit: Maximum number of records to return
            filters: Optional dictionary of field:value filters (supports operators)
            sort_by: Optional field name(s) to sort by (comma-separated for multiple)
            sort_order: Sort order(s) 'asc' or 'desc' (comma-separated to match fields)

        Returns:
            List of model instances

        """
        query = select(self.model)

        # Apply filters if provided
        if filters:
            for field, value in filters.items():
                # Build filter clause using the filtering utility
                filter_clause = build_filter_clause(self.model, field, str(value))
                if filter_clause is not None:
                    query = query.where(filter_clause)

        # Apply sorting if specified
        if sort_by:
            # Support multiple sort fields via comma-separated values
            sort_fields = [f.strip() for f in sort_by.split(",")]
            sort_orders = [o.strip() for o in sort_order.split(",")]
            
            # If only one order is specified, apply it to all fields
            if len(sort_orders) == 1:
                sort_orders = sort_orders * len(sort_fields)
            
            # Apply sorting for each field
            for field, order in zip(sort_fields, sort_orders, strict=True):
                if hasattr(self.model, field):
                    sort_column = getattr(self.model, field)
                    if order.lower() == "desc":
                        query = query.order_by(desc(sort_column))
                    else:
                        query = query.order_by(asc(sort_column))
        else:
            # Default sorting by created_at descending if available
            if hasattr(self.model, "created_at"):
                query = query.order_by(desc(self.model.created_at))

        query = query.offset(skip).limit(limit)
        result = await db.execute(query)
        return list(result.scalars().all())

    async def create(
        self, db: AsyncSession, *, obj_in: CreateSchemaType
    ) -> ModelType:
        """Create a new record.

        Args:
            db: Database session
            obj_in: Pydantic schema with creation data

        Returns:
            Created model instance

        """
        obj_data = obj_in.model_dump(exclude_unset=True)
        db_obj = self.model(**obj_data)
        db.add(db_obj)
        await db.commit()
        await db.refresh(db_obj)
        return db_obj

    async def update(
        self,
        db: AsyncSession,
        *,
        db_obj: ModelType,
        obj_in: UpdateSchemaType | dict[str, Any],
    ) -> ModelType:
        """Update an existing record.

        Args:
            db: Database session
            db_obj: Existing model instance
            obj_in: Pydantic schema or dict with update data

        Returns:
            Updated model instance

        """
        if isinstance(obj_in, dict):
            update_data = obj_in
        else:
            update_data = obj_in.model_dump(exclude_unset=True)

        for field, value in update_data.items():
            if hasattr(db_obj, field):
                setattr(db_obj, field, value)

        db.add(db_obj)
        await db.commit()
        await db.refresh(db_obj)
        return db_obj

    async def delete(self, db: AsyncSession, *, id: UUID) -> ModelType | None:
        """Delete a record by ID (hard delete).

        Args:
            db: Database session
            id: Record UUID

        Returns:
            Deleted model instance or None if not found

        """
        obj = await self.get(db, id)
        if obj:
            await db.delete(obj)
            await db.commit()
        return obj

    async def count(
        self, db: AsyncSession, *, filters: dict[str, Any] | None = None
    ) -> int:
        """Count records with optional filtering.

        Args:
            db: Database session
            filters: Optional dictionary of field:value filters (supports operators)

        Returns:
            Total count of matching records

        """
        from sqlalchemy import func

        query = select(func.count()).select_from(self.model)

        # Apply filters if provided
        if filters:
            for field, value in filters.items():
                # Build filter clause using the filtering utility
                filter_clause = build_filter_clause(self.model, field, str(value))
                if filter_clause is not None:
                    query = query.where(filter_clause)

        result = await db.execute(query)
        return result.scalar_one()

"""Dynamic API router factory.

Automatically generates REST API endpoints for all entities by discovering
models and creating standard CRUD routes dynamically.
"""

import logging
from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, create_model
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.services.dynamic_service_factory import service_factory
from app.utils.pagination import PaginatedResponse, PaginationParams

logger = logging.getLogger(__name__)

# Entities that are append-only: GET (list), GET (by id), and POST (create) only.
# PUT, PATCH, and DELETE are skipped for these entities.
APPEND_ONLY_ENTITIES: set[str] = {"BtgAuditLog"}


def _create_input_schema(
    base_model: type[BaseModel], schema_name: str, exclude_fields: set[str]
) -> type[BaseModel]:
    """Create a Pydantic schema for input (Create/Update) by excluding fields.

    Args:
        base_model: The base Pydantic model
        schema_name: Name for the new schema (e.g., "UserCreate")
        exclude_fields: Set of field names to exclude

    Returns:
        New Pydantic model class for input

    """
    # Get all fields from the base model
    field_definitions = {}
    for field_name, field_info in base_model.model_fields.items():
        if field_name not in exclude_fields:
            # Preserve the field type and optionality
            field_definitions[field_name] = (field_info.annotation, field_info)

    # Create the new model dynamically
    return create_model(
        schema_name,
        __base__=BaseModel,
        __module__=base_model.__module__,
        **field_definitions,
    )


def _create_entity_router(
    entity_name: str,
    pydantic_model: type[BaseModel],
    service: Any,
    append_only: bool = False,
) -> APIRouter:
    """Create a router with CRUD endpoints for a specific entity.

    Args:
        entity_name: Name of the entity (e.g., "User", "Role")
        pydantic_model: Pydantic model class for request/response
        service: CRUD service instance
        append_only: When True, PUT, PATCH, and DELETE routes are not registered.
            Use for audit log tables and other insert-only entities.

    Returns:
        FastAPI router with all CRUD endpoints (or read/create-only if append_only)

    """
    # Convert entity name to URL path (User -> users, Role -> roles)
    # Handle special cases for pluralization
    path_name = entity_name.lower()
    if path_name.endswith("y"):
        # Company -> companies, Category -> categories
        path_plural = path_name[:-1] + "ies"
    elif path_name.endswith("s"):
        # Status -> statuses
        path_plural = path_name + "es"
    else:
        # User -> users, Role -> roles
        path_plural = path_name + "s"

    # Create input schemas for Create and Update operations
    # Exclude auto-generated fields (id, timestamps)
    create_schema = _create_input_schema(
        pydantic_model,
        f"{entity_name}Create",
        exclude_fields={"id", "short_id", "created_at", "updated_at"},
    )

    # For update, make all fields optional (partial update)
    update_fields = {}
    for field_name, field_info in pydantic_model.model_fields.items():
        if field_name not in {"id", "created_at", "updated_at"}:
            # Make field optional by using Optional type
            update_fields[field_name] = (
                field_info.annotation | None,
                None,
            )

    update_schema = create_model(
        f"{entity_name}Update",
        __base__=BaseModel,
        __module__=pydantic_model.__module__,
        **update_fields,
    )

    router = APIRouter(
        prefix=f"/{path_plural}",
        tags=[entity_name + "s"],
    )

    # List endpoint
    @router.get(
        "",
        response_model=PaginatedResponse[pydantic_model],
        summary=f"List {entity_name}s",
        description=f"""
List {entity_name}s with pagination, filtering, and sorting.

**Pagination:**
- `page`: Page number (default: 1, min: 1)
- `page_size`: Items per page (default: 50, min: 1, max: 1000)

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
  (sort by status ascending, then name ascending)
- `?sort_by=status,created_at&sort_order=asc,desc`
  (status asc, created_at desc)
- `?sort_by=name,email&sort_order=asc` (both fields ascending)
- `?status=eq:Active`
- `?name=contains:John`
- `?created_at=gte:2024-01-01`
- `?status=in:Active,Pending&sort_by=name&page=1`

**Available filter fields:** {
    ', '.join(field_name for field_name in pydantic_model.model_fields)
}
        """,
    )
    async def list_entities(
        request: Request,
        pagination: PaginationParams = Depends(),
        db: AsyncSession = Depends(get_db),
    ):
        try:
            # Extract filter parameters from query string
            # Any parameter that's not pagination-related is treated as a filter
            filter_dict = {}
            excluded_params = {"page", "page_size", "sort_by", "sort_order"}
            for key, value in request.query_params.items():
                if key not in excluded_params:
                    filter_dict[key] = value

            # Get total count with filters
            filters_to_apply = filter_dict if filter_dict else None
            total = await service.count(db, filters=filters_to_apply)

            # Get paginated results with filters and sorting
            entities = await service.get_multi(
                db,
                skip=pagination.skip,
                limit=pagination.limit,
                filters=filters_to_apply,
                sort_by=pagination.sort_by,
                sort_order=pagination.sort_order,
            )

            return PaginatedResponse.create(
                items=[pydantic_model.model_validate(e) for e in entities],
                total=total,
                page=pagination.page,
                page_size=pagination.page_size,
            )
        except Exception as e:
            logger.error(
                f"Error listing {entity_name}s: {type(e).__name__}: {str(e)}",
                exc_info=True,
                extra={
                    "entity": entity_name,
                    "page": pagination.page,
                    "page_size": pagination.page_size,
                    "sort_by": pagination.sort_by,
                    "error_type": type(e).__name__,
                },
            )
            raise

    # Create endpoint
    # Need to use a factory function to properly capture the schema in the closure
    def make_create_endpoint():
        async def create_entity(
            entity_in: create_schema,  # type: ignore[valid-type]
            db: AsyncSession = Depends(get_db),
        ):
            """Create a new entity."""
            try:
                entity = await service.create(db, obj_in=entity_in)
                return pydantic_model.model_validate(entity)
            except Exception as e:
                logger.error(
                    f"Error creating {entity_name}: {type(e).__name__}: {str(e)}",
                    exc_info=True,
                    extra={
                        "entity": entity_name,
                        "error_type": type(e).__name__,
                    },
                )
                raise

        # Set the proper annotation for FastAPI to recognize the schema
        create_entity.__annotations__["entity_in"] = create_schema
        return create_entity

    router.add_api_route(
        "",
        make_create_endpoint(),
        methods=["POST"],
        response_model=pydantic_model,
        status_code=status.HTTP_201_CREATED,
    )

    # Get by ID endpoint
    @router.get("/{entity_id}", response_model=pydantic_model)
    async def get_entity(
        entity_id: UUID,
        db: AsyncSession = Depends(get_db),
    ):
        """Get a specific entity by ID."""
        try:
            entity = await service.get(db, entity_id)
            if not entity:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"{entity_name} not found",
                )
            return pydantic_model.model_validate(entity)
        except HTTPException:
            # Re-raise HTTP exceptions without logging (expected behavior)
            raise
        except Exception as e:
            logger.error(
                f"Error getting {entity_name} by ID: {type(e).__name__}: {str(e)}",
                exc_info=True,
                extra={
                    "entity": entity_name,
                    "entity_id": str(entity_id),
                    "error_type": type(e).__name__,
                },
            )
            raise

    if not append_only:
        # Update endpoint
        # Need to use a factory function to properly capture the schema in the closure
        def make_update_endpoint():
            async def update_entity(
                entity_id: UUID,
                entity_in: update_schema,  # type: ignore[valid-type]
                db: AsyncSession = Depends(get_db),
            ):
                """Update an existing entity."""
                try:
                    entity = await service.get(db, entity_id)
                    if not entity:
                        raise HTTPException(
                            status_code=status.HTTP_404_NOT_FOUND,
                            detail=f"{entity_name} not found",
                        )

                    updated_entity = await service.update(
                        db, db_obj=entity, obj_in=entity_in
                    )
                    return pydantic_model.model_validate(updated_entity)
                except HTTPException:
                    # Re-raise HTTP exceptions without logging (expected behavior)
                    raise
                except Exception as e:
                    logger.error(
                        f"Error updating {entity_name}: {type(e).__name__}: {str(e)}",
                        exc_info=True,
                        extra={
                            "entity": entity_name,
                            "entity_id": str(entity_id),
                            "error_type": type(e).__name__,
                        },
                    )
                    raise

            # Set the proper annotations for FastAPI to recognize the schemas
            update_entity.__annotations__["entity_in"] = update_schema
            return update_entity

        router.add_api_route(
            "/{entity_id}",
            make_update_endpoint(),
            methods=["PUT"],
            response_model=pydantic_model,
        )

        # PATCH endpoint (partial update using the same logic as PUT)
        # Need to use a factory function to properly capture the schema in the closure
        def make_patch_endpoint():
            async def patch_entity(
                entity_id: UUID,
                entity_in: update_schema,  # type: ignore[valid-type]
                db: AsyncSession = Depends(get_db),
            ):
                """Update entity with partial data.

                Only provided fields are updated.
                """
                try:
                    entity = await service.get(db, entity_id)
                    if not entity:
                        raise HTTPException(
                            status_code=status.HTTP_404_NOT_FOUND,
                            detail=f"{entity_name} not found",
                        )

                    # Validate that at least one field is provided
                    update_data = entity_in.model_dump(exclude_unset=True)
                    if not update_data:
                        raise HTTPException(
                            status_code=status.HTTP_400_BAD_REQUEST,
                            detail="No fields provided for update",
                        )

                    updated_entity = await service.update(
                        db, db_obj=entity, obj_in=entity_in
                    )
                    return pydantic_model.model_validate(updated_entity)
                except HTTPException:
                    # Re-raise HTTP exceptions without logging (expected behavior)
                    raise
                except Exception as e:
                    logger.error(
                        f"Error patching {entity_name}: {type(e).__name__}: {str(e)}",
                        exc_info=True,
                        extra={
                            "entity": entity_name,
                            "entity_id": str(entity_id),
                            "error_type": type(e).__name__,
                        },
                    )
                    raise

            # Set the proper annotations for FastAPI to recognize the schemas
            patch_entity.__annotations__["entity_in"] = update_schema
            return patch_entity

        router.add_api_route(
            "/{entity_id}",
            make_patch_endpoint(),
            methods=["PATCH"],
            response_model=pydantic_model,
        )

        # Delete endpoint
        @router.delete("/{entity_id}", status_code=status.HTTP_204_NO_CONTENT)
        async def delete_entity(
            entity_id: UUID,
            db: AsyncSession = Depends(get_db),
        ):
            """Delete an entity (hard delete)."""
            try:
                entity = await service.delete(db, id=entity_id)
                if not entity:
                    raise HTTPException(
                        status_code=status.HTTP_404_NOT_FOUND,
                        detail=f"{entity_name} not found",
                    )
            except HTTPException:
                # Re-raise HTTP exceptions without logging (expected behavior)
                raise
            except Exception as e:
                logger.error(
                    f"Error deleting {entity_name}: {type(e).__name__}: {str(e)}",
                    exc_info=True,
                    extra={
                        "entity": entity_name,
                        "entity_id": str(entity_id),
                        "error_type": type(e).__name__,
                    },
                )
                raise

    return router


def create_dynamic_routers() -> list[APIRouter]:
    """Create routers for all discovered entities.

    Returns:
        List of APIRouter instances, one for each entity

    """
    routers = []

    try:
        for entity_name, service in service_factory.get_all_services().items():
            try:
                pydantic_model = service_factory.get_pydantic_model(entity_name)

                if pydantic_model:
                    router = _create_entity_router(
                        entity_name,
                        pydantic_model,
                        service,
                        append_only=(entity_name in APPEND_ONLY_ENTITIES),
                    )
                    routers.append(router)
                    logger.info(f"Created dynamic router for entity: {entity_name}")
                else:
                    logger.warning(f"No Pydantic model found for entity: {entity_name}")
            except Exception as e:
                logger.error(
                    f"Failed to create router for {entity_name}: {e}", exc_info=True
                )
                # Continue with other entities instead of failing completely
                continue

        logger.info(f"Successfully created {len(routers)} dynamic routers")
    except Exception as e:
        logger.error(f"Failed to create dynamic routers: {e}", exc_info=True)
        # Return empty list to allow app to start without dynamic routes

    return routers

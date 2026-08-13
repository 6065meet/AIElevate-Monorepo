"""Dynamic API router factory.

Automatically generates REST API endpoints for all entities by discovering
models and creating standard CRUD routes dynamically.
"""

import logging
from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, create_model
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.services.dynamic_service_factory import service_factory
from app.utils.pagination import PaginatedResponse, PaginationParams

logger = logging.getLogger(__name__)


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
) -> APIRouter:
    """Create a router with CRUD endpoints for a specific entity.

    Args:
        entity_name: Name of the entity (e.g., "User", "Role")
        pydantic_model: Pydantic model class for request/response
        service: CRUD service instance

    Returns:
        FastAPI router with all CRUD endpoints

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
        exclude_fields={"id", "created_at", "updated_at"},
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
    @router.get("", response_model=PaginatedResponse[pydantic_model])
    async def list_entities(
        pagination: PaginationParams = Depends(),
        db: AsyncSession = Depends(get_db),
    ):
        """List entities with pagination."""
        try:
            # Get total count
            total = await service.count(db)

            # Get paginated results
            entities = await service.get_multi(
                db, skip=pagination.skip, limit=pagination.limit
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
                    router = _create_entity_router(entity_name, pydantic_model, service)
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

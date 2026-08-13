"""Dynamic schema factory for creating input schemas from Pydantic models.

This module provides utilities to dynamically create Create/Update schemas
by excluding auto-generated fields from base Pydantic models.
"""

from pydantic import BaseModel, create_model


def create_input_schema(
    base_model: type[BaseModel], schema_name: str, exclude_fields: set[str]
) -> type[BaseModel]:
    """Create a Pydantic schema for input (Create/Update) by excluding fields.

    Args:
        base_model: The base Pydantic model
        schema_name: Name for the new schema (e.g., "UserCreate")
        exclude_fields: Set of field names to exclude

    Returns:
        New Pydantic model class for input

    Example:
        >>> from app.models import User
        >>> UserCreate = create_input_schema(
        ...     User, "UserCreate", {"id", "created_at", "updated_at"}
        ... )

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


def create_patch_schema(
    base_model: type[BaseModel], schema_name: str, exclude_fields: set[str]
) -> type[BaseModel]:
    """Create a Pydantic schema for PATCH operations with all fields optional.

    Args:
        base_model: The base Pydantic model
        schema_name: Name for the new schema (e.g., "UserPatch")
        exclude_fields: Set of field names to exclude

    Returns:
        New Pydantic model class with all fields optional

    Example:
        >>> from app.models import User
        >>> UserPatch = create_patch_schema(
        ...     User, "UserPatch", {"id", "created_at", "updated_at"}
        ... )

    """
    # Get all fields from the base model and make them optional
    field_definitions = {}
    for field_name, field_info in base_model.model_fields.items():
        if field_name not in exclude_fields:
            # Make field optional by wrapping in X | None and setting default to None
            field_definitions[field_name] = (field_info.annotation | None, None)

    # Create the new model dynamically
    return create_model(
        schema_name,
        __base__=BaseModel,
        __module__=base_model.__module__,
        **field_definitions,
    )


__all__ = ["create_input_schema", "create_patch_schema"]

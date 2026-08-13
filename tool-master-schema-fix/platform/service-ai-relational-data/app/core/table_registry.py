"""Table registry — maps table names to their ORM model classes.

To expose a new table via the API, just add its model to app/models/domain/.
That's it — no changes needed here.
"""

import importlib
from pathlib import Path
from typing import Any

from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict, create_model
from sqlalchemy import inspect

from app.core.database import Base

# Import every model file in app/models/domain/ — this is what makes them
# discoverable. New files are picked up automatically with no changes here.
_DOMAIN_DIR = Path(__file__).parent.parent / "models" / "domain"
for _py in sorted(_DOMAIN_DIR.glob("*.py")):
    if not _py.name.startswith("_"):
        importlib.import_module(f"app.models.domain.{_py.stem}")


def _collect_models(cls: type) -> dict[str, type[Base]]:
    """Walk all declarative subclasses and return {table_name: ModelClass}."""
    registry: dict[str, type[Base]] = {}
    for sub in cls.__subclasses__():
        # Use __dict__ so we don't inherit __abstract__ = True from BaseModel
        if not sub.__dict__.get("__abstract__", False) and hasattr(
            sub, "__tablename__"
        ):
            registry[sub.__tablename__] = sub
        registry.update(_collect_models(sub))
    return registry


TABLE_REGISTRY: dict[str, type[Base]] = _collect_models(Base)


def _generate_pydantic_schemas(
    model: type[Base],
) -> tuple[type[BaseModel], type[BaseModel]]:
    mapper = inspect(model)
    create_fields = {}
    update_fields = {}
    for column_attr in mapper.column_attrs:
        column = column_attr.columns[0]
        name = column_attr.key
        try:
            if column.type.__class__.__name__ in ("JSON", "JSONB"):
                python_type = Any
            else:
                python_type = column.type.python_type
        except NotImplementedError:
            python_type = Any

        is_optional = (
            column.nullable
            or column.default is not None
            or column.server_default is not None
            or column.autoincrement is True
        )

        if is_optional:
            create_fields[name] = (python_type | None, None)
        else:
            create_fields[name] = (python_type, ...)

        update_fields[name] = (python_type | None, None)

    create_model_cls = create_model(
        f"{model.__name__}CreateSchema",
        __config__=ConfigDict(extra="ignore"),
        **create_fields,
    )
    update_model_cls = create_model(
        f"{model.__name__}UpdateSchema",
        __config__=ConfigDict(extra="ignore"),
        **update_fields,
    )
    return create_model_cls, update_model_cls


PYDANTIC_CREATE_REGISTRY: dict[str, type[BaseModel]] = {}
PYDANTIC_UPDATE_REGISTRY: dict[str, type[BaseModel]] = {}

for _table, _model in TABLE_REGISTRY.items():
    _c, _u = _generate_pydantic_schemas(_model)
    PYDANTIC_CREATE_REGISTRY[_table] = _c
    PYDANTIC_UPDATE_REGISTRY[_table] = _u


def resolve_model(table: str) -> type[Base]:
    """Resolve a table name to its ORM model class.

    Raises HTTP 400 for any table not in the registry.
    """
    model = TABLE_REGISTRY.get(table)
    if model is None:
        raise HTTPException(status_code=400, detail=f"Unknown table: '{table}'")
    return model


def resolve_create_schema(table: str) -> type[BaseModel]:
    """Resolve a table name to its Pydantic create schema."""
    schema = PYDANTIC_CREATE_REGISTRY.get(table)
    if schema is None:
        raise HTTPException(status_code=400, detail=f"Unknown table: '{table}'")
    return schema


def resolve_update_schema(table: str) -> type[BaseModel]:
    """Resolve a table name to its Pydantic update schema."""
    schema = PYDANTIC_UPDATE_REGISTRY.get(table)
    if schema is None:
        raise HTTPException(status_code=400, detail=f"Unknown table: '{table}'")
    return schema

"""Filtering utilities for API query parameters."""

from datetime import date, datetime
from enum import Enum
from typing import Any

from sqlalchemy import types as sa_types


class FilterOperator(str, Enum):
    """Supported filter operators."""

    EQ = "eq"  # Equal
    NE = "ne"  # Not equal
    GT = "gt"  # Greater than
    GTE = "gte"  # Greater than or equal
    LT = "lt"  # Less than
    LTE = "lte"  # Less than or equal
    CONTAINS = "contains"  # String contains (case-insensitive)
    IN = "in"  # Value in list


def parse_filter_param(value: str) -> tuple[FilterOperator, Any]:
    """Parse filter parameter value with operator prefix.

    Format: operator:value
    Examples:
        - "eq:active" -> (FilterOperator.EQ, "active")
        - "gt:100" -> (FilterOperator.GT, "100")
        - "in:val1,val2,val3" -> (FilterOperator.IN, ["val1", "val2", "val3"])

    Args:
        value: Filter parameter string

    Returns:
        Tuple of (operator, parsed_value)

    """
    if ":" not in value:
        # Default to equality if no operator specified
        return FilterOperator.EQ, value

    operator_str, filter_value = value.split(":", 1)

    try:
        operator = FilterOperator(operator_str.lower())
    except ValueError:
        # Invalid operator, default to equality
        return FilterOperator.EQ, value

    # Parse 'in' operator values as list, filtering out empty strings
    if operator == FilterOperator.IN:
        filter_value = [v.strip() for v in filter_value.split(",") if v.strip()]

    return operator, filter_value


def _coerce_value(column: Any, value: str) -> Any:
    """Coerce a string filter value to match the column's Python/SQLAlchemy type.

    asyncpg requires typed parameters — passing a plain string to a DateTime or
    Integer column causes a ``ProgrammingError`` (no operator exists).  This
    function converts the value so SQLAlchemy emits the correct postgres type.
    """
    try:
        col_type = column.type
    except AttributeError:
        return value

    if isinstance(col_type, sa_types.DateTime):
        try:
            return datetime.fromisoformat(value)
        except (ValueError, TypeError):
            return value
    elif isinstance(col_type, sa_types.Date):
        try:
            return date.fromisoformat(value)
        except (ValueError, TypeError):
            return value
    elif isinstance(
        col_type,
        (sa_types.Integer, sa_types.BigInteger, sa_types.SmallInteger),
    ):
        try:
            return int(value)
        except (ValueError, TypeError):
            return value
    elif isinstance(col_type, (sa_types.Float, sa_types.Numeric)):
        try:
            return float(value)
        except (ValueError, TypeError):
            return value
    elif isinstance(col_type, sa_types.Boolean):
        if isinstance(value, bool):
            return value
        return value.lower() in ("true", "1", "yes")

    return value


def build_filter_clause(model_class: type, field: str, value: str) -> Any:
    """Build SQLAlchemy filter clause from field and value.

    Args:
        model_class: SQLAlchemy model class
        field: Field name to filter on
        value: Filter value with optional operator prefix

    Returns:
        SQLAlchemy filter expression or None if invalid

    """
    if not hasattr(model_class, field):
        return None

    operator, filter_value = parse_filter_param(value)
    column = getattr(model_class, field)

    # Coerce to the Python type that matches the column so asyncpg emits the
    # correct Postgres type rather than defaulting to VARCHAR.
    if isinstance(filter_value, list):
        filter_value = [_coerce_value(column, v) for v in filter_value]
    else:
        filter_value = _coerce_value(column, filter_value)

    # Build filter based on operator
    if operator == FilterOperator.EQ:
        return column == filter_value
    elif operator == FilterOperator.NE:
        return column != filter_value
    elif operator == FilterOperator.GT:
        return column > filter_value
    elif operator == FilterOperator.GTE:
        return column >= filter_value
    elif operator == FilterOperator.LT:
        return column < filter_value
    elif operator == FilterOperator.LTE:
        return column <= filter_value
    elif operator == FilterOperator.CONTAINS:
        return column.ilike(f"%{filter_value}%")
    elif operator == FilterOperator.IN:
        return column.in_(filter_value)

    return None

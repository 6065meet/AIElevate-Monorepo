"""Shared scalar formatting helpers for master schema formatting."""

from typing import Any


def safe_float(value: Any) -> float:
    """Convert value to float, treating '', None as 0.0.

    Args:
        value: Any value to convert to float

    Returns:
        Float value, defaulting to 0.0 for empty/None/invalid inputs

    """
    try:
        if value == "" or value is None:
            return 0.0
        return float(value)
    except (ValueError, TypeError):
        return 0.0


def safe_str(value: Any) -> str | None:
    """Safely convert value to stripped string or None.

    Args:
        value: Any value to convert

    Returns:
        Stripped string or None if empty/None

    """
    if value is None:
        return None
    result = str(value).strip()
    return result if result else None


def safe_int_str(value: Any) -> str | None:
    """Convert numeric value to integer string, removing decimal points.

    Handles floats from database columns

    Args:
        value: Numeric or string value to convert

    Returns:
        Integer string representation or None if empty/None/invalid

    """
    if value is None or value == "":
        return None
    try:
        # Convert to float first (handles both int and float from DB),
        # then to int to strip decimals, then to string
        return str(int(float(value)))
    except (ValueError, TypeError):
        # If conversion fails, try returning as-is if it's already a string
        result = str(value).strip()
        return result if result else None


def safe_str_or_empty(value: Any) -> str:
    """Safely convert value to stripped string, defaulting to empty string."""
    return safe_str(value) or ""

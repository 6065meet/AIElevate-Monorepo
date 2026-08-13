"""Shared helpers for X12 parsing/generation."""

from typing import Any


def safe_float(value: Any) -> float:
    """Convert a value to float, treating "", None, and invalid input as 0.0.

    Args:
        value: Any value to convert to float.

    Returns:
        The float value, defaulting to 0.0 for empty/None/invalid inputs.

    """
    try:
        if value == "" or value is None:
            return 0.0
        return float(value)
    except (ValueError, TypeError):
        return 0.0

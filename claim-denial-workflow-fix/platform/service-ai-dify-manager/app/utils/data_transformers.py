"""Data transformation utilities for converting and formatting data."""

import json
from datetime import datetime, timezone
from typing import Any


class DataTransformer:
    """Utility class for common data transformations."""

    @staticmethod
    def to_iso_utc(ts: Any) -> str | None:
        """Convert epoch seconds -> ISO8601 UTC string with 'Z' suffix."""
        if ts is None:
            return None
        try:
            return (
                datetime.fromtimestamp(float(ts), tz=timezone.utc)
                .isoformat()
                .replace("+00:00", "Z")
            )
        except Exception:
            return None

    @staticmethod
    def as_text(val: Any) -> str | None:
        """Return val as a string if mapping expects text."""
        if val is None or isinstance(val, str):
            return val
        return json.dumps(val, ensure_ascii=False)

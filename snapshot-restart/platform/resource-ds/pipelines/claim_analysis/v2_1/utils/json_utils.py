"""JSON serialization utilities."""

import json
from typing import Any


def to_json(obj: Any) -> str:
    """Convert object to formatted JSON string.
    
    Args:
        obj: Object to serialize
        
    Returns:
        Formatted JSON string
    """
    return json.dumps(obj, indent=2, ensure_ascii=False)

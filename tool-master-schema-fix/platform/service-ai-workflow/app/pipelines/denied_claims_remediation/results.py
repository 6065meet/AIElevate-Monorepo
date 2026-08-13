"""Response builders for denied claims remediation pipeline outcomes."""

from __future__ import annotations

import time
from typing import Any


def build_timed_response(
    *,
    status: str,
    message: str,
    execution_id: str | None,
    start_time: float,
    **extra: Any,
) -> dict[str, Any]:
    """Build the standard pipeline response shape with elapsed time."""
    response = {
        "status": status,
        "message": message,
        "execution_id": execution_id,
        "execution_time_seconds": round(time.time() - start_time, 2),
    }
    response.update(extra)
    return response

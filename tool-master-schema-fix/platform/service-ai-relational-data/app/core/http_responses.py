"""Shared HTTP response helpers."""

from typing import Literal

from fastapi.responses import JSONResponse


def service_unavailable_response(
    *,
    detail: str,
    status: Literal["setup", "bootstrapping"],
    extra: dict | None = None,
) -> JSONResponse:
    """Build a standardized 503 payload for setup/bootstrap gate responses."""
    payload = {"detail": detail, "status": status}
    if extra:
        payload.update(extra)
    return JSONResponse(status_code=503, content=payload)

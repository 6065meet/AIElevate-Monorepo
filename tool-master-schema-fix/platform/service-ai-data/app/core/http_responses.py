"""Shared HTTP response helpers."""

from typing import Literal

from fastapi import HTTPException
from fastapi.responses import JSONResponse


def service_unavailable_response(
    *,
    detail: str,
    status: Literal["setup", "bootstrapping"],
) -> JSONResponse:
    """Build a standardized 503 payload for setup/bootstrap gate responses."""
    return JSONResponse(
        status_code=503,
        content={"detail": detail, "status": status},
    )


def bad_request_error(*, detail: str) -> HTTPException:
    """Build a standardized 400 HTTPException."""
    return HTTPException(status_code=400, detail=detail)


def not_found_error(*, detail: str) -> HTTPException:
    """Build a standardized 404 HTTPException."""
    return HTTPException(status_code=404, detail=detail)


def internal_server_error(*, detail: str = "Internal server error") -> HTTPException:
    """Build a standardized 500 HTTPException."""
    return HTTPException(status_code=500, detail=detail)

"""FastAPI application configuration helpers."""

from __future__ import annotations

import os

from fastapi import FastAPI
from library_ai_logging.error_handler import GlobalErrorHandler
from library_ai_logging.logging_config import (
    configure_fastapi_json_logging,
    setup_logging,
)
from library_ai_tracing import setup_tracing


def configure_app(
    app: FastAPI,
    *,
    service_name: str | None = None,
    enable_tracing: bool = True,
    register_error_handlers: bool = True,
):
    """Apply shared app-level setup and return a service logger.

    This intentionally configures common plumbing only. Service-specific routers,
    middleware, and resource ownership remain in each service.
    """
    resolved_service_name = service_name or os.getenv("SERVICE_NAME")

    configure_fastapi_json_logging(resolved_service_name)
    logger = setup_logging(resolved_service_name)

    if enable_tracing:
        setup_tracing(app, service_name=resolved_service_name)

    if register_error_handlers:
        # GlobalErrorHandler expects a logger name string, not a logger object.
        GlobalErrorHandler(
            resolved_service_name or "unknown-service"
        ).register_error_handlers(app)

    return logger

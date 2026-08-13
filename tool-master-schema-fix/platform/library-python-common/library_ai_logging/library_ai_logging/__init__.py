"""Ailevate Logging Utilities.

This library provides structured logging with OpenTelemetry tracing integration.
"""

from .logging_config import (
    HealthCheckFilter,
    add_custom_fields,
    configure_fastapi_json_logging,
    setup_logging,
)

try:
    from .error_handler import GlobalErrorHandler
except ImportError:
    # FastAPI dependencies are optional
    GlobalErrorHandler = None

__all__ = [
    "add_custom_fields",
    "setup_logging",
    "configure_fastapi_json_logging",
    "HealthCheckFilter",
    "GlobalErrorHandler",
]

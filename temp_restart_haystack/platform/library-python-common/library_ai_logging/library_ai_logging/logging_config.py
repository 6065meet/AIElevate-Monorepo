"""Ailevate logging configuration with OpenTelemetry integration."""

import json
import logging
import os
import uuid
from datetime import datetime, timezone
from typing import Any

import structlog
from opentelemetry.trace import get_current_span

# =========================
# Sensitive metadata handling
# =========================

_SENSITIVE_KEYS = {
    "password",
    "passwd",
    "secret",
    "token",
    "key",
    "auth",
    "bearer",
    "credential",
    "connection_string",
}

def sanitize_settings(settings: dict[str, Any]) -> dict[str, Any]:
    """Recursively sanitize a dictionary by redacting sensitive values."""
    def should_redact(key: str) -> bool:
        key_lower = key.lower()
        return any(sub in key_lower for sub in _SENSITIVE_KEYS)

    def sanitize(value: Any) -> Any:
        if isinstance(value, dict):
            return {
                k: "***REDACTED***" if should_redact(k) else sanitize(v)
                for k, v in value.items()
            }
        if isinstance(value, list):
            return [sanitize(v) for v in value]
        return value

    return sanitize(settings)


def add_custom_fields(logger, method_name, event_dict):
    """Inject required fields into every log entry, including OTEL trace/span IDs."""
    event_dict["timestamp"] = datetime.now(timezone.utc).isoformat()
    event_dict["level"] = method_name.upper()
    event_dict["message"] = event_dict.get("event", "")

    # Enforce service name - must always be provided
    if "service" not in event_dict:
        raise ValueError("Logging requires a 'service' field")

    # Ensure service is a string and not a logger object
    service_value = event_dict.get("service")
    if hasattr(service_value, "__class__") and "BoundLogger" in str(
        service_value.__class__
    ):
        # Extract service name from the logger's initial_values if it's a BoundLogger
        if hasattr(service_value, "_context") and "service" in service_value._context:
            event_dict["service"] = service_value._context["service"]
        elif (
            hasattr(service_value, "initial_values")
            and "service" in service_value.initial_values
        ):
            event_dict["service"] = service_value.initial_values["service"]
        else:
            raise ValueError(
                "Cannot extract service name from BoundLogger object. "
                f"Object type: {type(service_value).__name__}. "
                "BoundLogger missing 'service' field in both '_context' and "
                "'initial_values' attributes."
            )
    elif not isinstance(service_value, str):
        # Convert non-string service values to string, but warn about it
        event_dict["service"] = str(service_value)

    # Generate requestId only if missing
    event_dict.setdefault("requestId", str(uuid.uuid4()))

    # User ID can be None instead of "Unknown User"
    event_dict.setdefault("userId", None)

    # Ensure metadata is always a dict
    event_dict.setdefault("metadata", {})

    # Sanitize metadata to prevent secret leakage
    metadata = event_dict.get("metadata", {})
    if not isinstance(metadata, dict):
        metadata = {}
    event_dict["metadata"] = sanitize_settings(metadata)

    # Add OpenTelemetry trace/span IDs if available
    span = get_current_span()
    ctx = span.get_span_context()
    if ctx.trace_id != 0:
        # trace_id is a 128-bit int; format as 32-hex chars
        event_dict["trace_id"] = format(ctx.trace_id, "032x")
    if ctx.span_id != 0:
        # span_id is a 64-bit int; format as 16-hex chars
        event_dict["span_id"] = format(ctx.span_id, "016x")

    return event_dict


def _get_log_level_from_env() -> int:
    """Get logging level from environment variables.

    Checks environment variables in order of precedence:
    1. LOG_LEVEL - Direct logging level (DEBUG, INFO, WARNING, ERROR, CRITICAL)
    2. DEBUG - Boolean flag for debug mode

    Returns:
        int: Logging level constant

    """
    # Check LOG_LEVEL environment variable first
    log_level_str = os.getenv("LOG_LEVEL", "").upper()
    if log_level_str:
        level_mapping = {
            "DEBUG": logging.DEBUG,
            "INFO": logging.INFO,
            "WARNING": logging.WARNING,
            "WARN": logging.WARNING,  # Common alias
            "ERROR": logging.ERROR,
            "CRITICAL": logging.CRITICAL,
            "FATAL": logging.CRITICAL,  # Common alias
        }
        if log_level_str in level_mapping:
            return level_mapping[log_level_str]

    # Check DEBUG environment variable
    debug_env = os.getenv("DEBUG", "").lower()
    if debug_env in ("true", "1", "yes", "on"):
        return logging.DEBUG

    # Default to INFO level
    return logging.INFO


def setup_logging(service_name: str | None = None):
    """Configure structlog for JSON-based logging with structured fields.

    Args:
        service_name: Name of the service for logging context

    """
    # Determine logging level
    log_level = _get_log_level_from_env()

    # Ensure basic logging is set up for compatibility with other libraries
    logging.basicConfig(
        level=log_level,
        format="%(message)s",
        handlers=[logging.StreamHandler()],
    )

    structlog.configure(
        processors=[
            structlog.processors.TimeStamper(fmt="iso", utc=True),
            add_custom_fields,  # Add required fields to every log entry
            structlog.processors.JSONRenderer(),
        ],
        context_class=dict,
        wrapper_class=structlog.make_filtering_bound_logger(log_level),
        logger_factory=structlog.stdlib.LoggerFactory(),
        cache_logger_on_first_use=True,
    )

    # Return logger bound to the service
    return structlog.get_logger(service=os.getenv("SERVICE_NAME", service_name))


# Paths that should not appear in access logs (health checks, observability endpoints)
_SILENT_PATHS = frozenset({
    "/health",
    "/metrics",
    "/docs",
    "/redoc",
    "/openapi.json",
    "/favicon.ico",
})


class HealthCheckFilter(logging.Filter):
    """Suppress uvicorn access log entries for health-check and observability paths."""

    def filter(self, record: logging.LogRecord) -> bool:
        """Return False (suppress) when the request path is a silent path."""
        message = record.getMessage()
        try:
            # Uvicorn access log format: 'addr - "METHOD /path HTTP/x.x" STATUS'
            quote_start = message.index('"') + 1
            quote_end = message.index('"', quote_start)
            parts = message[quote_start:quote_end].split()
            if len(parts) >= 2:
                path = parts[1].split("?")[0]  # strip query string
                return path not in _SILENT_PATHS
        except (ValueError, IndexError):
            pass
        return True


class FastAPIJSONFormatter(logging.Formatter):
    """Custom JSON formatter for FastAPI/Uvicorn logs to match library format."""

    def __init__(self, service_name: str | None = None):
        """Initialize formatter with service name."""
        super().__init__()
        self.service_name = os.getenv("SERVICE_NAME", service_name)

    def format(self, record: logging.LogRecord) -> str:
        """Format log record as JSON matching library_ai_logging format."""
        # Extract OpenTelemetry trace information if available
        span = get_current_span()
        ctx = span.get_span_context()

        log_entry = {
            "service": self.service_name,
            "event": record.getMessage(),
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "level": record.levelname,
            "message": record.getMessage(),
            "requestId": getattr(record, "requestId", str(uuid.uuid4())),
            "userId": None,
            "metadata": {},
        }

        # Add OpenTelemetry trace/span IDs if available
        if ctx.trace_id != 0:
            log_entry["trace_id"] = format(ctx.trace_id, "032x")
        if ctx.span_id != 0:
            log_entry["span_id"] = format(ctx.span_id, "016x")

        # Add extra metadata from log record
        if hasattr(record, "extra_metadata"):
            log_entry["metadata"].update(record.extra_metadata)

        return json.dumps(log_entry)


def configure_fastapi_json_logging(service_name: str | None = None) -> None:
    """Configure FastAPI/Uvicorn to use JSON logging format matching library_ai_logging.

    This function configures both uvicorn and uvicorn.access loggers to output
    JSON formatted logs that match the structure used by library_ai_logging.

    Args:
        service_name: The name of the service to include in log entries

    Example:
        from library_ai_logging import configure_fastapi_json_logging

        # Call this before starting your FastAPI app
        configure_fastapi_json_logging("service-ai-gateway")

    """
    # Create JSON formatter
    json_formatter = FastAPIJSONFormatter(service_name)

    # Configure console handler with JSON formatter
    console_handler = logging.StreamHandler()
    console_handler.setFormatter(json_formatter)
    console_handler.setLevel(logging.INFO)

    # Configure uvicorn main logger
    uvicorn_logger = logging.getLogger("uvicorn")
    uvicorn_logger.handlers.clear()
    uvicorn_logger.addHandler(console_handler)
    uvicorn_logger.setLevel(logging.INFO)
    uvicorn_logger.propagate = False

    # Configure uvicorn access logger (with health-check path filter)
    uvicorn_access_logger = logging.getLogger("uvicorn.access")
    uvicorn_access_logger.handlers.clear()
    # Ensure we don't accumulate multiple HealthCheckFilter instances
    for existing_filter in list(uvicorn_access_logger.filters):
        if isinstance(existing_filter, HealthCheckFilter):
            uvicorn_access_logger.removeFilter(existing_filter)
    uvicorn_access_logger.addFilter(HealthCheckFilter())
    uvicorn_access_logger.addHandler(console_handler)
    uvicorn_access_logger.setLevel(logging.INFO)
    uvicorn_access_logger.propagate = False

    # Configure uvicorn error logger
    uvicorn_error_logger = logging.getLogger("uvicorn.error")
    uvicorn_error_logger.handlers.clear()
    uvicorn_error_logger.addHandler(console_handler)
    uvicorn_error_logger.setLevel(logging.INFO)
    uvicorn_error_logger.propagate = False

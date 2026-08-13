"""
Minimal OpenTelemetry setup for FastAPI applications.
"""

import os
import contextlib
from fastapi import FastAPI
from opentelemetry import trace
from opentelemetry.sdk.resources import Resource
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.exporter.otlp.proto.grpc.trace_exporter import OTLPSpanExporter
from opentelemetry.sdk.trace.export import BatchSpanProcessor
from opentelemetry.instrumentation.fastapi import FastAPIInstrumentor

from library_ai_logging.logging_config import setup_logging


_TRACING_CONFIGURED = False


def _extract_service_name_from_hostname() -> str:
    """
    Extract service name from HOSTNAME environment variable.

    Expected format: 'service-XXXX-YYYY-7b75555c55-9ndj4'
    Where the service name is 'service-XXXX-YYYY' (everything before the deployment hash)

    Returns:
        str: Extracted service name or 'unknown-service' if not found or invalid format
    """
    hostname = os.getenv("HOSTNAME")
    if hostname:
        # Split by '-' and look for the pattern where we have at least 3 parts
        # The last two parts are typically the deployment hash and pod suffix
        parts = hostname.split("-")
        if len(parts) > 3:
            return "-".join(parts[:-2])
    return "unknown-service"


def setup_tracing(
    app: FastAPI,
    service_name: str = None,
    service_namespace: str = None,
    otel_endpoint: str = None,
    insecure: bool = True,
) -> None:
    """
    Setup OpenTelemetry tracing for a FastAPI application.

    Args:
        app: FastAPI application instance
        service_name: Service name (default: from OTEL_SERVICE_NAME env var)
        service_namespace: Service namespace (default: from OTEL_SERVICE_NAMESPACE env var)
        otel_endpoint: OTLP endpoint (default: from OTEL_EXPORTER_OTLP_ENDPOINT env var)
        insecure: Use insecure connection (default: True)
    """

    # Get values from environment variables if not provided
    service_name = (
        service_name
        or os.getenv("OTEL_SERVICE_NAME")
        or _extract_service_name_from_hostname()
    )
    service_namespace = service_namespace or os.getenv("OTEL_SERVICE_NAMESPACE", "ai")

    # Check if otel_endpoint is provided, if not, skip tracing setup
    final_otel_endpoint = otel_endpoint or os.getenv("OTEL_EXPORTER_OTLP_ENDPOINT")

    global _TRACING_CONFIGURED

    if not final_otel_endpoint:
        # Setup logger for error reporting
        logger = setup_logging("library-ai-tracing")
        logger.warning(
            "OpenTelemetry tracing setup skipped: OTEL endpoint not configured",
            metadata={
                "reason": "missing_otel_endpoint",
                "service_name": service_name,
                "checked_env_var": "OTEL_EXPORTER_OTLP_ENDPOINT",
                "provided_parameter": otel_endpoint is not None,
            },
        )
        return

    # Create resource with service attributes
    resource = Resource(
        attributes={
            "service.name": service_name,
            "service.namespace": service_namespace,
        }
    )

    # Setup tracer provider
    provider = TracerProvider(resource=resource)
    trace.set_tracer_provider(provider)

    # Setup OTLP exporter
    otlp_exporter = OTLPSpanExporter(endpoint=final_otel_endpoint, insecure=insecure)

    # Add span processor
    provider.add_span_processor(BatchSpanProcessor(otlp_exporter))

    # Instrument FastAPI app
    try:
        FastAPIInstrumentor().instrument_app(app)
        _TRACING_CONFIGURED = True
    except Exception as e:
        # Setup logger for error reporting
        logger = setup_logging("library-ai-tracing")
        logger.warning(
            "Failed to instrument FastAPI application",
            metadata={
                "error": str(e),
                "service_name": service_name,
                "otel_endpoint": final_otel_endpoint,
            },
        )


def teardown_tracing(timeout_millis: int = 5000) -> None:
    """Best-effort flush/shutdown for tracing provider on service termination.

    Safe to call even when tracing has not been configured.
    """
    if not _TRACING_CONFIGURED:
        return

    provider = trace.get_tracer_provider()

    with contextlib.suppress(Exception):
        force_flush = getattr(provider, "force_flush", None)
        if callable(force_flush):
            force_flush(timeout_millis=timeout_millis)

    with contextlib.suppress(Exception):
        shutdown = getattr(provider, "shutdown", None)
        if callable(shutdown):
            shutdown()

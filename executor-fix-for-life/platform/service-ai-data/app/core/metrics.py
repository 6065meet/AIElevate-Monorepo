"""Centralized Prometheus metrics for service-ai-data."""

from prometheus_client import CollectorRegistry, Histogram

# Use a module-level registry that will be registered in main.py
metrics_registry = CollectorRegistry()

# Query duration histogram
QUERY_DURATION = Histogram(
    "data_service_query_duration_seconds",
    "Duration of database queries",
    ["query_type", "status"],
    registry=metrics_registry,
)

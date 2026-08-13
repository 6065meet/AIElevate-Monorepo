"""Centralized Prometheus metrics for service-ai-data."""

from prometheus_client import Histogram

# Query duration histogram — registered on the default REGISTRY.
# Actively observed in elastic_service.py and sql_service.py;
# retained as a domain-specific SLO metric for storage access latency.
QUERY_DURATION = Histogram(
    "data_service_query_duration_seconds",
    "Duration of database queries",
    ["query_type", "status"],
)

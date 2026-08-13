"""Shared Prometheus registry for the TOOLS Service."""

from prometheus_client import CollectorRegistry, Counter, Histogram

custom_registry = CollectorRegistry()

REQUEST_COUNT = Counter(
    "http_requests_total",
    "Total number of requests",
    ["method", "endpoint", "status"],
    registry=custom_registry,
)

REQUEST_LATENCY = Histogram(
    "http_request_duration_seconds",
    "Request processing time",
    ["method", "endpoint"],
    buckets=[0.25, 0.5, 0.75, 1.0, 2.5, 5.0],
    registry=custom_registry,
)

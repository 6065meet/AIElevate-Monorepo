"""Module for handling metrics definitions."""

from prometheus_client import CollectorRegistry, Counter, Histogram

# Create a custom registry to avoid conflicts
METRICS_REGISTRY = CollectorRegistry()

# Define metrics with the custom registry
REQUEST_COUNT = Counter(
    "http_requests_total",
    "Total number of requests",
    ["method", "endpoint", "status"],
    registry=METRICS_REGISTRY,
)
REQUEST_LATENCY = Histogram(
    "http_request_duration_seconds",
    "Request processing time",
    ["method", "endpoint"],
    buckets=[0.25, 0.5, 0.75, 1.0, 2.5, 5.0],
    registry=METRICS_REGISTRY,
)

# VLLM-specific metrics
VLLM_REQUEST_DURATION = Histogram(
    "vllm_request_duration_seconds",
    "Time taken for VLLM API requests",
    ["model_name", "mcp_enabled", "request_type", "stream_mode"],
    registry=METRICS_REGISTRY,
)

VLLM_REQUEST_FAILURES = Counter(
    "vllm_request_failures_total",
    "Total number of failed VLLM API requests",
    ["model_name", "mcp_enabled", "request_type", "stream_mode", "error_type"],
    registry=METRICS_REGISTRY,
)

VLLM_STREAM_FIRST_TOKEN_DURATION = Histogram(
    "vllm_stream_first_token_duration_seconds",
    "Time to receive first token in streaming requests",
    ["model_name", "mcp_enabled"],
    registry=METRICS_REGISTRY,
)

VLLM_STREAM_TOTAL_DURATION = Histogram(
    "vllm_stream_total_duration_seconds",
    "Total time for streaming request completion",
    ["model_name", "mcp_enabled"],
    registry=METRICS_REGISTRY,
)

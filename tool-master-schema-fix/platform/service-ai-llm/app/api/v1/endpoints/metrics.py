"""Module for handling metrics definitions."""

import os

from prometheus_client import Counter, Gauge, Histogram

# Suppress _created timestamp series before prometheus_client initialises.
os.environ.setdefault("PROMETHEUS_DISABLE_CREATED_SERIES", "true")


# HTTP request metrics — registered on the default REGISTRY.
# endpoint label omitted: this service has a single catch-all route
# (/{full_path:path}) so the label carries zero diagnostic value.
REQUEST_COUNT = Counter(
    "http_requests_total",
    "Total number of requests",
    ["method", "status"],
)

# VLLM-specific metrics — domain-specific histograms for LLM latency SLOs.
# Actively observed in app/utils/metrics.py; retained for time-to-first-token
# and end-to-end request duration alerting.  Label cardinality is bounded:
# model_name (~2), mcp_enabled (bool), request_type (~3), stream_mode (~2).
VLLM_REQUEST_DURATION = Histogram(
    "vllm_request_duration_seconds",
    "Time taken for VLLM API requests",
    ["model_name", "mcp_enabled", "request_type", "stream_mode"],
)

VLLM_REQUEST_FAILURES = Counter(
    "vllm_request_failures_total",
    "Total number of failed VLLM API requests",
    ["model_name", "mcp_enabled", "request_type", "stream_mode", "error_type"],
)

VLLM_STREAM_FIRST_TOKEN_DURATION = Histogram(
    "vllm_stream_first_token_duration_seconds",
    "Time to receive first token in streaming requests",
    ["model_name", "mcp_enabled"],
)

VLLM_STREAM_TOTAL_DURATION = Histogram(
    "vllm_stream_total_duration_seconds",
    "Total time for streaming request completion",
    ["model_name", "mcp_enabled"],
)

# Throttle metrics
LLM_THROTTLE_INBOUND_ALLOWED_TOTAL = Counter(
    "llm_throttle_inbound_allowed_total",
    "Total inbound requests allowed by local throttle",
)

LLM_THROTTLE_INBOUND_REJECTED_TOTAL = Counter(
    "llm_throttle_inbound_rejected_total",
    "Total inbound requests rejected by local throttle",
)

LLM_THROTTLE_UPSTREAM_429_TOTAL = Counter(
    "llm_throttle_upstream_429_total", "Total upstream 429 responses seen by proxy"
)

LLM_THROTTLE_ADAPTIVE_CAP = Gauge(
    "llm_throttle_adaptive_cap", "Current adaptive throttle cap"
)

LLM_THROTTLE_WINDOW_COUNT = Gauge(
    "llm_throttle_window_count", "Current request count in sliding window"
)

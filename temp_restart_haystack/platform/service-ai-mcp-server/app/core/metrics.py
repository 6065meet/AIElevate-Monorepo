"""Centralized Prometheus metrics for service-ai-mcp-server.

Defining metrics in a dedicated module ensures they are registered on the
default REGISTRY exactly once, even when app.main is re-executed (e.g. by
importlib.reload in tests), because Python caches imported modules in
sys.modules and does not re-execute them on subsequent imports.
"""

import os

# Suppress _created timestamp series before prometheus_client initialises.
os.environ.setdefault("PROMETHEUS_DISABLE_CREATED_SERIES", "true")

from prometheus_client import Counter

# HTTP request counter.
# Applied via server.add_middleware(PrometheusMiddleware) so it captures all
# traffic routed through FastMCP's ASGI layer — both MCP protocol requests
# and the static custom routes (/health, /tools, /metrics, /refresh-tools).
# The FastAPI app middleware was the wrong instrumentation point: FastMCP runs
# its own internal Starlette ASGI app when using streamable-http transport,
# bypassing any middleware registered on the FastAPI app entirely.
REQUEST_COUNT = Counter(
    "http_requests_total",
    "Total number of HTTP requests",
    ["method", "endpoint", "status"],
)

# Tool invocation counter.
# Incremented inside a thin wrapper applied to every dynamically registered
# tool_fn before it is handed to FunctionTool.  This is the primary
# observability signal for an MCP server: which tools are being called and
# whether they are succeeding or failing.
MCP_TOOL_CALLS_TOTAL = Counter(
    "mcp_tool_calls_total",
    "Total number of MCP tool invocations",
    ["tool_name", "status"],
)

"""Centralized Prometheus metrics and request instrumentation."""

import time

from fastapi import Request
from prometheus_client import Counter, Histogram, generate_latest
from starlette.responses import Response

# Query duration histogram — registered on the default REGISTRY.
# Actively observed in elastic_service.py and sql_service.py;
# retained as a domain-specific SLO metric for storage access latency.
QUERY_DURATION = Histogram(
    "data_service_query_duration_seconds",
    "Duration of database queries",
    ["query_type", "status"],
)

REQUEST_COUNT = Counter(
    "http_requests_total",
    "Total number of HTTP requests",
    ["method", "endpoint", "status"],
)

_EXCLUDED_PATHS = {"/health", "/metrics"}


def _normalized_endpoint(request: Request) -> str:
    raw_endpoint = request.url.path
    normalized = raw_endpoint

    for route in request.app.routes:
        if hasattr(route, "path_regex") and route.path_regex.match(raw_endpoint):
            if hasattr(route, "path"):
                normalized = route.path
                break
        elif hasattr(route, "path") and route.path == raw_endpoint:
            normalized = route.path
            break

    return normalized


async def request_metrics_middleware(request: Request, call_next, *, logger):
    """Track request metrics and log activity."""
    method = request.method
    raw_endpoint = request.url.path

    if raw_endpoint in _EXCLUDED_PATHS:
        return await call_next(request)

    client_ip = request.client.host if request.client else "unknown"
    logger.debug("Incoming request: %s %s from %s", method, raw_endpoint, client_ip)
    start_time = time.time()
    status_code = 500

    try:
        response = await call_next(request)
        status_code = response.status_code
    except Exception as exc:
        logger.error("Request failed: %s %s - %s", method, raw_endpoint, exc)
        raise
    finally:
        duration = time.time() - start_time
        REQUEST_COUNT.labels(
            method=method,
            endpoint=_normalized_endpoint(request),
            status=status_code,
        ).inc()

        log_message = (
            f"Completed: {method} {raw_endpoint} {status_code} ({duration:.2f}s)"
        )
        if status_code >= 500:
            logger.error(log_message)
        elif status_code >= 400:
            logger.warning(log_message)
        else:
            logger.info(log_message)

    return response


def prometheus_metrics_response() -> Response:
    """Return Prometheus exposition payload for all registered metrics."""
    return Response(content=generate_latest(), media_type="text/plain")

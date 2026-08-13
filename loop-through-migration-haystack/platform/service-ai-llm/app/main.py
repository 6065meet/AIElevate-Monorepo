"""Main entry point for the LLM Service API."""

import json
import time

import httpx
from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from library_ai_logging.error_handler import GlobalErrorHandler
from library_ai_logging.logging_config import (
    configure_fastapi_json_logging,
    setup_logging,
)
from library_ai_tracing import setup_tracing
from prometheus_client import CONTENT_TYPE_LATEST, generate_latest

from app.api.v1.endpoints.metrics import (
    METRICS_REGISTRY,
    REQUEST_COUNT,
    REQUEST_LATENCY,
)
from app.core.config import settings

app = FastAPI(title="LLM Service", version="1.0.0")

# Setup tracing using library_ai_tracing
setup_tracing(app)

# Configure FastAPI/Uvicorn JSON logging BEFORE setting up application logging
configure_fastapi_json_logging()

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allow only specific origin
    allow_credentials=True,
    allow_methods=["*"],  # Allow all methods (GET, POST, etc.)
    allow_headers=["*"],  # Allow all headers
)

# Setup logging
logger = setup_logging()
# Log all settings at startup using structured log
logger.info("Service configuration settings loaded", metadata=settings.model_dump())

# Register error handlers
GlobalErrorHandler("service-ai-llm").register_error_handlers(app)

# Use the metrics registry from the metrics module
custom_registry = METRICS_REGISTRY

MODEL_PATHS = {
    "/chat/completions",
    "/completions",
    "/embeddings",
    "/responses",
}


def _should_rewrite_model(path: str, headers: dict) -> bool:
    # Only rewrite on known endpoints and JSON bodies
    if path not in MODEL_PATHS:
        return False
    ct = headers.get("content-type") or headers.get("Content-Type") or ""
    return "application/json" in ct.lower()


def _rewrite_model_in_body(body: bytes, forced_model: str) -> tuple[bytes, bool]:
    """Return (new_body, changed). If body isn't valid JSON or isn't a dict, keep."""
    if not body:
        return body, False
    try:
        payload = json.loads(body)
    except json.JSONDecodeError:
        logger.debug("Body is not valid JSON")
        return body, False

    if not isinstance(payload, dict):
        logger.debug("Body is not a dict")
        return body, False

    # Replace or set model
    if payload.get("model") != forced_model:
        payload["model"] = forced_model
        return json.dumps(payload, separators=(",", ":")).encode("utf-8"), True

    return body, False


# -----------------------------------------------------------------------------
# Upstream LLM configuration and client
# -----------------------------------------------------------------------------


client = httpx.AsyncClient(
    base_url=settings.VLLM_API_URL,
    timeout=settings.UPSTREAM_TIMEOUT,
)


@app.on_event("shutdown")
async def shutdown_http_client():
    """Close the HTTP client on application shutdown."""
    await client.aclose()


def _strip_hop_by_hop(headers: dict) -> dict:
    """Remove hop-by-hop headers that should not be forwarded."""
    excluded = {
        "host",
        "connection",
        "keep-alive",
        "proxy-authenticate",
        "proxy-authorization",
        "te",
        "trailers",
        "transfer-encoding",
        "upgrade",
        "content-length",
    }
    return {k: v for k, v in headers.items() if k.lower() not in excluded}


# -----------------------------------------------------------------------------
# Middleware
# -----------------------------------------------------------------------------


@app.middleware("http")
async def upstream_response_logging_middleware(request: Request, call_next):
    """Middleware to log responses coming back from the upstream LLM API.

    The proxy handler populates request.state.upstream_* fields,
    which we log here after the request has been processed.
    """
    response = await call_next(request)

    upstream_status = getattr(request.state, "upstream_status_code", None)
    upstream_path = getattr(request.state, "upstream_path", None)
    upstream_error = getattr(request.state, "upstream_error", None)

    if upstream_status is not None or upstream_error is not None:
        # This was a proxied call to the upstream LLM
        if upstream_error:
            logger.error(
                "Upstream LLM error for %s %s: %s",
                request.method,
                upstream_path or request.url.path,
                upstream_error,
            )
        else:
            logger.info(
                "Upstream LLM response: %s %s -> %s",
                request.method,
                upstream_path or request.url.path,
                upstream_status,
            )

    return response


@app.middleware("http")
async def log_and_metrics_middleware(request, call_next):
    """Track request metrics and log activity."""
    method = request.method
    raw_endpoint = request.url.path
    client_ip = request.client.host if request.client else "unknown"

    # Get the route template for metrics (generic endpoint without dynamic params)
    normalized_endpoint = raw_endpoint
    for route in request.app.routes:
        # Check if this route matches the current request
        if hasattr(route, "path_regex") and route.path_regex.match(raw_endpoint):
            if hasattr(route, "path") and "{" in route.path:
                # Use the route template as the normalized endpoint
                normalized_endpoint = route.path
                break
        elif hasattr(route, "path") and route.path == raw_endpoint:
            normalized_endpoint = route.path
            break

    logger.debug(f"Incoming request: {method} {raw_endpoint} from {client_ip}")
    start_time = time.time()
    status_code = 500  # Default to server error

    try:
        response = await call_next(request)
        status_code = response.status_code
    except Exception as e:
        logger.error(f"Request failed: {method} {raw_endpoint} - {str(e)}")
        raise
    finally:
        # Always record metrics even if request fails
        duration = time.time() - start_time
        # Use normalized endpoint (route template) for metrics to prevent
        # cardinality explosion
        REQUEST_LATENCY.labels(method=method, endpoint=normalized_endpoint).observe(
            duration
        )
        REQUEST_COUNT.labels(
            method=method, endpoint=normalized_endpoint, status_code=status_code
        ).inc()

        # Log with appropriate level based on status code (use raw endpoint for logs)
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


# -----------------------------------------------------------------------------
# Health & metrics
# -----------------------------------------------------------------------------


@app.get("/health")
def health_check():
    """Health check endpoint to verify service availability."""
    return {"status": "Healthy"}


@app.get("/metrics", tags=["Metrics"])
async def metrics():
    """Endpoint for Prometheus metrics."""
    return Response(
        generate_latest(custom_registry),
        media_type=CONTENT_TYPE_LATEST,
    )


# -----------------------------------------------------------------------------
# Catch-all proxy to upstream LLM
# -----------------------------------------------------------------------------


@app.api_route(
    "/{full_path:path}", methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]
)
async def proxy(full_path: str, request: Request):
    """Minimal proxy: forward all requests to the upstream LLM service.

    - Copies method, path, query params, headers, and body
    - Optionally overrides Authorization via OPENAI_API_KEY
    - Returns 503 if the upstream is unavailable
    """
    # Read request body
    body = await request.body()

    # Prepare headers for upstream
    req_headers = _strip_hop_by_hop(dict(request.headers))

    # drop any inbound auth explicitly
    req_headers.pop("authorization", None)
    req_headers.pop("Authorization", None)

    if settings.CHAT_OPENAI_API_KEY:
        req_headers["authorization"] = f"Bearer {settings.CHAT_OPENAI_API_KEY}"

    # Store path on request.state so middleware can log it
    upstream_path = f"/{full_path}"
    request.state.upstream_path = upstream_path

    # Force model only for certain endpoints + JSON
    if settings.GPT_MODEL_NAME and _should_rewrite_model(upstream_path, req_headers):
        new_body, changed = _rewrite_model_in_body(body, settings.GPT_MODEL_NAME)
        if changed:
            body = new_body
            # Ensure content-type is correct if caller omitted it
            req_headers.setdefault("content-type", "application/json")

    logger.debug(
        "Forwarding to upstream LLM: %s %s?%s (body=%d bytes)",
        request.method,
        full_path,
        request.url.query,
        len(body),
    )

    try:
        upstream_response = await client.request(
            request.method,
            f"/{full_path}",
            params=request.query_params,
            headers=req_headers,
            content=body,
        )
    except httpx.RequestError as exc:
        # Mark error for middleware logging
        request.state.upstream_error = str(exc)
        logger.error("Upstream LLM unavailable: %s", exc)

        # 503 when upstream is not reachable / DNS / timeout / etc.
        return Response(
            content=(
                '{"error":"llm_unavailable",'
                '"message":"Upstream LLM service not reachable"}'
            ),
            status_code=503,
            media_type="application/json",
        )

    # Store status for middleware logging
    request.state.upstream_status_code = upstream_response.status_code

    # Build response back to caller
    resp_headers = _strip_hop_by_hop(dict(upstream_response.headers))

    return Response(
        content=upstream_response.content,
        status_code=upstream_response.status_code,
        headers=resp_headers,
        media_type=upstream_response.headers.get("content-type"),
    )

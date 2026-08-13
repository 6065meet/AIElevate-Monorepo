"""Main entry point for the LLM Service API."""

import json
import os
import time
from contextlib import asynccontextmanager
from datetime import timezone
from email.utils import parsedate_to_datetime

# Must be set before prometheus_client is imported — the library reads this env
# var once at module load time into a module-level `_use_created` bool.  Any
# import of prometheus_client that happens first (including transitive ones)
# will bake in the wrong value and _created series will be emitted regardless
# of what metrics.py does later.
os.environ.setdefault("PROMETHEUS_DISABLE_CREATED_SERIES", "true")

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
    LLM_THROTTLE_WINDOW_COUNT,
    REQUEST_COUNT,
)
from app.api.v1.endpoints.throttle import router as throttle_router
from app.core.config import settings
from app.middleware.throttle_middleware import create_throttle_middleware
from app.throttling.controller import AdaptiveCapController
from app.throttling.limiter import SlidingWindowLimiter
from app.utils.metrics import metrics_collector


@asynccontextmanager
async def lifespan(app_instance: FastAPI):
    """Application lifecycle for long-lived dependencies."""
    app_instance.state.http_client = httpx.AsyncClient(
        base_url=settings.VLLM_API_URL,
        timeout=settings.UPSTREAM_TIMEOUT,
    )
    app_instance.state.throttle_limiter = SlidingWindowLimiter(window_sec=60.0)
    app_instance.state.throttle_controller = AdaptiveCapController(
        cap=settings.LLM_THROTTLE_CAP,
        floor=settings.LLM_THROTTLE_FLOOR,
        decrease_factor=settings.LLM_THROTTLE_DECREASE_FACTOR,
        increase_step=settings.LLM_THROTTLE_INCREASE_STEP,
        recovery_interval_sec=settings.LLM_THROTTLE_RECOVERY_INTERVAL_SEC,
        cooldown_sec=settings.LLM_THROTTLE_COOLDOWN_SEC,
    )
    app_instance.state.throttle_controller.set_window_count(0)
    LLM_THROTTLE_WINDOW_COUNT.set(0)
    await app_instance.state.throttle_controller.start()

    try:
        yield
    finally:
        await app_instance.state.throttle_controller.stop()
        await app_instance.state.http_client.aclose()


app = FastAPI(title="LLM Service", version="1.0.0", lifespan=lifespan)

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

MODEL_PATHS = {
    "/chat/completions",
    "/completions",
    "/embeddings",
    "/responses",
}


def _extract_proxy_labels(upstream_path: str, body: bytes, headers: dict) -> dict:
    """Extract Prometheus label values from the incoming proxy request."""
    model_name = "unknown"
    stream_mode = False
    if body:
        try:
            payload = json.loads(body)
            if isinstance(payload, dict):
                model_name = payload.get("model") or "unknown"
                stream_mode = bool(payload.get("stream", False))
        except (json.JSONDecodeError, Exception):  # noqa: BLE001
            pass

    if "/chat/completions" in upstream_path:
        request_type = "chat_completion"
    elif "/completions" in upstream_path:
        request_type = "completion"
    elif "/embeddings" in upstream_path:
        request_type = "embedding"
    else:
        request_type = "other"

    mcp_enabled = headers.get("x-mcp-enabled", "").lower() in ("true", "1", "yes")

    return {
        "model_name": model_name,
        "stream_mode": stream_mode,
        "request_type": request_type,
        "mcp_enabled": mcp_enabled,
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


def _parse_retry_after_seconds(raw_retry_after: str | None) -> int | None:
    """Parse Retry-After header value into integer seconds when possible."""
    if raw_retry_after is None:
        return None

    value = raw_retry_after.strip()
    if not value:
        return None

    try:
        return max(0, int(value))
    except ValueError:
        pass

    try:
        retry_dt = parsedate_to_datetime(value)
    except (TypeError, ValueError):
        return None

    if retry_dt.tzinfo is None:
        retry_dt = retry_dt.replace(tzinfo=timezone.utc)

    now_utc = time.time()
    retry_ts = retry_dt.timestamp()
    return max(0, int(retry_ts - now_utc))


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

    # Skip infrastructure paths — they're not application traffic and would
    # inflate request counts / logs with polling noise.
    _EXCLUDED_PATHS = {"/health", "/metrics"}
    if raw_endpoint in _EXCLUDED_PATHS:
        return await call_next(request)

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
        REQUEST_COUNT.labels(method=method, status=status_code).inc()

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


# Register after existing middlewares so it executes first on request path (LIFO).
app.middleware("http")(create_throttle_middleware(MODEL_PATHS))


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
        generate_latest(),
        media_type=CONTENT_TYPE_LATEST,
    )


app.include_router(throttle_router)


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

    labels = _extract_proxy_labels(upstream_path, body, req_headers)

    logger.debug(
        "Forwarding to upstream LLM: %s %s?%s (body=%d bytes)",
        request.method,
        full_path,
        request.url.query,
        len(body),
    )

    try:
        async with metrics_collector.time_vllm_request(
            model_name=labels["model_name"],
            mcp_enabled=labels["mcp_enabled"],
            request_type=labels["request_type"],
            stream_mode=labels["stream_mode"],
        ):
            upstream_response = await request.app.state.http_client.request(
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

    if upstream_response.status_code == 429:
        retry_after = _parse_retry_after_seconds(
            upstream_response.headers.get("Retry-After")
        )
        await request.app.state.throttle_controller.on_upstream_429(retry_after)

    # Build response back to caller
    resp_headers = _strip_hop_by_hop(dict(upstream_response.headers))

    return Response(
        content=upstream_response.content,
        status_code=upstream_response.status_code,
        headers=resp_headers,
        media_type=upstream_response.headers.get("content-type"),
    )

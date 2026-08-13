"""HTTP middleware for request throttling."""

import math
from collections.abc import Callable

from fastapi import Request
from fastapi.responses import JSONResponse, Response
from library_ai_logging.logging_config import (
    setup_logging,
)

from app.api.v1.endpoints.metrics import (
    LLM_THROTTLE_INBOUND_ALLOWED_TOTAL,
    LLM_THROTTLE_INBOUND_REJECTED_TOTAL,
    LLM_THROTTLE_WINDOW_COUNT,
)

logger = setup_logging()


def _retry_after_header(seconds: float) -> str:
    """Return positive integer retry-after header value."""
    return str(max(1, math.ceil(seconds)))


def create_throttle_middleware(model_paths: set[str]) -> Callable:
    """Build middleware function bound to target model paths."""

    async def throttle_middleware(request: Request, call_next: Callable) -> Response:
        if request.url.path not in model_paths:
            return await call_next(request)

        limiter = getattr(request.app.state, "throttle_limiter", None)
        controller = getattr(request.app.state, "throttle_controller", None)
        if limiter is None or controller is None:
            logger.warning(
                "Throttle middleware bypassed for %s %s due to missing state objects",
                request.method,
                request.url.path,
            )
            return await call_next(request)

        current_cap = controller.current_cap
        allowed, window_count, retry_after = await limiter.try_acquire(current_cap)
        controller.set_window_count(window_count)
        LLM_THROTTLE_WINDOW_COUNT.set(window_count)

        if not allowed:
            LLM_THROTTLE_INBOUND_REJECTED_TOTAL.inc()
            retry_after_int = _retry_after_header(retry_after)
            logger.warning(
                (
                    "Throttle rejected request: %s %s cap=%d window_count=%d "
                    "retry_after=%.3f"
                ),
                request.method,
                request.url.path,
                current_cap,
                window_count,
                retry_after,
            )
            return JSONResponse(
                status_code=429,
                content={"error": "rate_limited", "message": "Too many requests"},
                headers={
                    "Retry-After": retry_after_int,
                    "X-RateLimit-Limit": str(current_cap),
                    "X-RateLimit-Remaining": "0",
                    "X-RateLimit-Reset": retry_after_int,
                },
            )

        LLM_THROTTLE_INBOUND_ALLOWED_TOTAL.inc()
        response = await call_next(request)
        remaining = max(0, current_cap - window_count)
        logger.info(
            "Throttle allowed request: %s %s cap=%d window_count=%d remaining=%d",
            request.method,
            request.url.path,
            current_cap,
            window_count,
            remaining,
        )
        response.headers["X-RateLimit-Remaining"] = str(remaining)
        return response

    return throttle_middleware

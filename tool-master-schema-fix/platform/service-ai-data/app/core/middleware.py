"""Reusable FastAPI middleware implementations."""

from collections.abc import Awaitable, Callable
from logging import Logger

from fastapi import Request

from app.core.allowlist import is_allowlisted
from app.core.http_responses import service_unavailable_response


async def setup_readiness_gate(
    request: Request,
    call_next,
    *,
    is_elastic_ready: Callable[[], Awaitable[bool]],
    get_elastic_status: Callable[[], Awaitable[str]],
    get_elastic_error: Callable[[], Awaitable[str | None]],
    is_worker_elastic_ready: Callable[[], bool],
    resolve_and_apply_connection: Callable[[], Awaitable[bool]],
    is_bootstrap_ready: Callable[[], Awaitable[bool]],
    get_bootstrap_status: Callable[[], Awaitable[str]],
    get_bootstrap_error: Callable[[], Awaitable[str | None]],
    logger: Logger,
):
    """Gate non-allowlisted traffic until ES and bootstrap are ready."""
    path = request.url.path

    if is_allowlisted(path):
        return await call_next(request)

    if not await is_elastic_ready():
        es_status = await get_elastic_status()
        es_error = await get_elastic_error()

        if es_status == "in_progress":
            detail = "Service is in setup mode; Elasticsearch configuration in progress"
        elif es_status == "error":
            suffix = f": {es_error}" if es_error else ""
            detail = (
                "Service is in setup mode; Elasticsearch configuration error" + suffix
            )
        else:
            detail = "Service is in setup mode; Elasticsearch not configured"

        return service_unavailable_response(detail=detail, status="setup")

    if not is_worker_elastic_ready():
        try:
            await resolve_and_apply_connection()
        except Exception as exc:
            logger.error(
                "Failed to resolve/apply ES connection in worker during request: %s",
                exc,
                exc_info=True,
            )

        if not is_worker_elastic_ready():
            return service_unavailable_response(
                detail="Service is in setup mode; Elasticsearch not configured",
                status="setup",
            )

    if not await is_bootstrap_ready():
        bootstrap_status = await get_bootstrap_status()
        bootstrap_error = await get_bootstrap_error()
        detail = "Service is bootstrapping data; please try again later"
        if bootstrap_status == "error" and bootstrap_error:
            detail = f"Service bootstrap failed: {bootstrap_error}"
        return service_unavailable_response(detail=detail, status="bootstrapping")

    return await call_next(request)

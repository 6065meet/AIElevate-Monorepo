"""Infrastructure endpoints for executor service."""

from fastapi import APIRouter, Response
from prometheus_client import CONTENT_TYPE_LATEST, generate_latest

router = APIRouter(tags=["Metrics"])


@router.get("/health")
async def health() -> dict[str, str]:
    """Return a simple process health response."""
    return {"status": "ok"}


@router.get("/metrics")
async def metrics() -> Response:
    """Expose Prometheus metrics from the default registry."""
    return Response(content=generate_latest(), media_type=CONTENT_TYPE_LATEST)

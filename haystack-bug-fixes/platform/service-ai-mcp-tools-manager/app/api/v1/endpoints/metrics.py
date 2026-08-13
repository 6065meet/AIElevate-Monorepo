"""Module for handling metrics API endpoints."""

from fastapi import APIRouter, Response
from prometheus_client import CONTENT_TYPE_LATEST, generate_latest

from app.metrics_registry import custom_registry

router = APIRouter()


@router.get("/metrics", include_in_schema=False)
async def metrics():
    """Endpoint for Prometheus metrics."""
    return Response(generate_latest(custom_registry), media_type=CONTENT_TYPE_LATEST)

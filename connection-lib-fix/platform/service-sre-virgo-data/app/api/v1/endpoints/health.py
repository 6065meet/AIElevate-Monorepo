"""Health check endpoints."""

from fastapi import APIRouter

from app.core.bootstrap_state import get_bootstrap_status, is_bootstrap_ready

router = APIRouter()


@router.get("/status")
async def detailed_status():
    """Detailed service status endpoint."""
    bootstrap_status = get_bootstrap_status()

    return {
        "service": "service-sre-virgo-data",
        "version": "0.1.0",
        "status": "ready" if is_bootstrap_ready() else "initializing",
        "bootstrap": {
            "completed": is_bootstrap_ready(),
            "status": bootstrap_status.get("status"),
            "error": bootstrap_status.get("error"),
        },
        "database": {
            "connected": is_bootstrap_ready(),  # If bootstrap done, DB is connected
        },
    }

"""Status endpoints."""

from fastapi import APIRouter

from app.core.bootstrap_state import get_bootstrap_status, is_bootstrap_ready

router = APIRouter()


@router.get("/status")
async def detailed_status():
    """Detailed service status endpoint."""
    bootstrap_status = await get_bootstrap_status()
    is_ready = await is_bootstrap_ready()

    return {
        "service": "service-ai-relational-data",
        "status": "ready" if is_ready else "initializing",
        "bootstrap": {
            "completed": is_ready,
            "status": bootstrap_status.get("status"),
            "error": bootstrap_status.get("error"),
        },
        "database": {
            "connected": is_ready,  # If bootstrap done, DB is connected
        },
    }

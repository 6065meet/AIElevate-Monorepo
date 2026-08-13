"""Health check endpoints."""

from fastapi import APIRouter

router = APIRouter()


@router.get("/status")
async def detailed_status():
    """Detailed service status endpoint."""
    return {
        "service": "service-sre-virgo-api",
        "version": "0.1.0",
        "status": "ready",
        "features": {
            "authentication": ["OpenID Connect", "API Keys"],
            "apis": ["User Management", "Team Management", "Role Management", 
                    "Customer Management", "Tenant Management"],
        },
    }

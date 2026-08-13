"""API v1 router."""

import logging

from fastapi import APIRouter

from app.api.v1.endpoints import health, locks, team_membership, team_role_assignment

logger = logging.getLogger(__name__)

api_router = APIRouter()

# Include health endpoint (not dynamically generated)
api_router.include_router(health.router, tags=["health"])

# Include advisory lock endpoints (for distributed job coordination)
api_router.include_router(locks.router)

# Include custom team membership endpoint (handles composite PK operations)
api_router.include_router(team_membership.router)

# Include custom team role assignment endpoint (handles composite PK operations)
api_router.include_router(team_role_assignment.router)

# Include all dynamically generated entity routers
try:
    from app.api.v1.endpoints.dynamic_router_factory import create_dynamic_routers

    for router in create_dynamic_routers():
        api_router.include_router(router)
    logger.info("Dynamic routers loaded successfully")
except Exception as e:
    logger.warning(
        f"Dynamic routers not available: {e}. "
        "Models not generated. Run: poetry run generate-sqlalchemy-models && "
        "poetry run generate-pydantic-models"
    )
    import sys

    sys.exit(1)

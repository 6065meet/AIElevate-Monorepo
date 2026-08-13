"""API endpoints for organization-level operations."""

from typing import Any

from fastapi import APIRouter, HTTPException, status
from library_ai_logging.logging_config import setup_logging

from app.core.container import get_container

router = APIRouter()
logger = setup_logging()
organizations_manager = get_container().organizations_manager()


@router.delete(
    "/organizations/{org_id}",
    status_code=status.HTTP_200_OK,
    summary="Delete all system artifacts for an organization",
    description=(
        "Remove the organization from denied-claims executor queues and clean "
        "up all records in organizations, claim_processing, master_schema, claims, "
        "executions, execution_steps, and execution_snapshots indices for a given "
        "org_id."
    ),
)
async def delete_organization_data(org_id: str) -> dict[str, Any]:
    """Clean up all artifacts related to an organization."""
    try:
        logger.info(f"Received request to delete data for organization: {org_id}")
        results = await organizations_manager.delete_organization_data(org_id)

        return {
            "status": "success",
            "org_id": org_id,
            "results": results,
            "message": (
                "Successfully cleaned up all system artifacts for the organization."
            ),
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(
            "Unexpected error during organization cleanup.",
            exc_info=True,
        )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="An unexpected error occurred during cleanup.",
        ) from e

"""Custom endpoints for team role assignment (team_has_role) management.

Provides composite PK operations that the dynamic router cannot handle —
specifically deletion by (team_id, role_id) rather than by a single UUID.
"""

import logging
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import delete
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/team_has_roles", tags=["team_role_assignments"])


@router.delete(
    "/assignment",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a team role assignment by composite key",
    description=(
        "Removes a role from a team using the composite primary key "
        "(team_id, role_id). Returns 204 on success, 404 if not found."
    ),
)
async def delete_team_role_assignment(
    team_id: UUID,
    role_id: UUID,
    db: AsyncSession = Depends(get_db),
) -> None:
    """Delete a team_has_role record by composite primary key.

    Args:
        team_id: UUID of the team.
        role_id: UUID of the role.
        db: Database session.

    Raises:
        HTTPException: 404 if the assignment record does not exist.

    """
    try:
        from app.models.models import TeamHasRole  # noqa: PLC0415
    except ImportError as e:
        logger.error("Failed to import TeamHasRole model", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Models not available",
        ) from e

    stmt = delete(TeamHasRole).where(
        TeamHasRole.team_id == team_id,
        TeamHasRole.role_id == role_id,
    )
    result = await db.execute(stmt)
    await db.commit()

    if result.rowcount == 0:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=(
                f"Team role assignment not found for team {team_id} and role {role_id}"
            ),
        )

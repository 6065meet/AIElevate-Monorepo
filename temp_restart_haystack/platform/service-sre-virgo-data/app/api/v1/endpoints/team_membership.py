"""Custom endpoints for team membership (team_has_user) management.

Provides composite PK operations that the dynamic router cannot handle —
specifically deletion by (team_id, user_id) rather than by a single UUID.
"""

import logging
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import delete
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/team_has_users", tags=["team_memberships"])


@router.delete(
    "/membership",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a team membership by composite key",
    description=(
        "Removes a user from a team using the composite primary key "
        "(team_id, user_id). Returns 204 on success, 404 if not found."
    ),
)
async def delete_team_membership(
    team_id: UUID,
    user_id: UUID,
    db: AsyncSession = Depends(get_db),
) -> None:
    """Delete a team_has_user record by composite primary key.

    Args:
        team_id: UUID of the team.
        user_id: UUID of the user.
        db: Database session.

    Raises:
        HTTPException: 404 if the membership record does not exist.

    """
    try:
        from app.models.models import TeamHasUser  # noqa: PLC0415
    except ImportError as e:
        logger.error("Failed to import TeamHasUser model", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Models not available",
        ) from e

    stmt = delete(TeamHasUser).where(
        TeamHasUser.team_id == team_id,
        TeamHasUser.user_id == user_id,
    )
    result = await db.execute(stmt)
    await db.commit()

    if result.rowcount == 0:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=(f"Team membership not found for team {team_id} and user {user_id}"),
        )

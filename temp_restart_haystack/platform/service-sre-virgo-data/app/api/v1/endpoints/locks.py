"""Advisory lock endpoints for distributed job coordination.

Exposes PostgreSQL session-level advisory locks over HTTP so that callers
(e.g. service-sre-virgo-api background jobs) can coordinate without
connecting directly to the database.
"""

import logging

from fastapi import APIRouter, status
from pydantic import BaseModel

from app.core.lock_manager import lock_manager

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/locks", tags=["locks"])


class LockAcquireResponse(BaseModel):
    """Response body for advisory lock acquire attempts."""

    lock_id: int
    acquired: bool


class LockReleaseResponse(BaseModel):
    """Response body for advisory lock release operations."""

    lock_id: int
    released: bool


@router.post(
    "/{lock_id}/acquire",
    response_model=LockAcquireResponse,
    status_code=status.HTTP_200_OK,
    summary="Acquire an advisory lock",
    description=(
        "Attempts to acquire a PostgreSQL session-level advisory lock "
        "non-blocking. Returns acquired=true if the lock was obtained, "
        "acquired=false if it is already held by another session."
    ),
)
async def acquire_lock(lock_id: int) -> LockAcquireResponse:
    """Acquire advisory lock ``lock_id``."""
    acquired = await lock_manager.try_acquire(lock_id)
    return LockAcquireResponse(lock_id=lock_id, acquired=acquired)


@router.delete(
    "/{lock_id}/release",
    response_model=LockReleaseResponse,
    status_code=status.HTTP_200_OK,
    summary="Release an advisory lock",
    description=(
        "Releases a previously acquired advisory lock held by this "
        "service instance. Returns released=false if the lock was not held."
    ),
)
async def release_lock(lock_id: int) -> LockReleaseResponse:
    """Release advisory lock ``lock_id``."""
    released = await lock_manager.release(lock_id)
    return LockReleaseResponse(lock_id=lock_id, released=released)

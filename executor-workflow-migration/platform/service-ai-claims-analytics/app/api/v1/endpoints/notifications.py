"""Module for handling notification-related API endpoints."""

from fastapi import APIRouter, HTTPException

from app.models.daily_digest import DailyDigestResponse
from app.services.digest_manager import DigestManager

router = APIRouter()
digest_manager = DigestManager()


@router.get("/daily-digest", response_model=DailyDigestResponse)
async def get_digest():
    """Get digest of revenue KPIs, claim statistics, and platform performance."""
    try:
        return await digest_manager.get_digest()
    except Exception as err:
        raise HTTPException(status_code=500, detail=str(err)) from err

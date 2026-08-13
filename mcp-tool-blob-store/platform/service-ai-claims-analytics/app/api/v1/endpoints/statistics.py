"""Module for handling statistics API endpoints."""

from fastapi import APIRouter, HTTPException

from app.models.statistics import StatisticsResponse
from app.services.statistics_manager import StatisticsManager

router = APIRouter()
stats_manager = StatisticsManager()


@router.get("", response_model=StatisticsResponse)
async def get_statistics():
    """Get report of claims processing statistics for the last 24 hours."""
    try:
        return await stats_manager.get_statistics()
    except Exception as err:
        raise HTTPException(status_code=500, detail=str(err)) from err

"""Module for handling denied claims API endpoints."""

from fastapi import APIRouter, HTTPException

from app.models.denied_claims import DeniedClaimsResponse
from app.services.denied_claims_manager import DeniedClaimsManager

router = APIRouter()
denied_claims_manager = DeniedClaimsManager()


@router.get("", response_model=DeniedClaimsResponse)
async def get_denied_claims():
    """Get report of denied claims statsistics for the last 24 hours."""
    try:
        return await denied_claims_manager.get_denied_claims()
    except Exception as err:
        raise HTTPException(status_code=500, detail=str(err)) from err

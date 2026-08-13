"""API endpoints for fetching common mistakes."""

from fastapi import APIRouter, HTTPException, Query

from app.models.common_mistakes import CommonMistakesParams, CommonMistakesResponse
from app.services.common_mistake_manager import CommonMistakeManager

router = APIRouter()
cm_manager = CommonMistakeManager()


@router.get("", response_model=CommonMistakesResponse)
async def get_common_mistakes(
    limit: int | None = Query(
        None, ge=1, le=100, description="Number of results to return (1-100)"
    ),
    offset: int | None = Query(None, ge=0, description="Number of results to skip"),
    order_by: str | None = Query(None, description="Field to sort by"),
    order: str | None = Query(None, description="Sort order (asc or desc)"),
    mistake_category: str | None = Query(
        None, description="Filter by mistake category"
    ),
    mistake_description: str | None = Query(
        None, description="Filter by mistake description"
    ),
    occurrence_count: int | None = Query(
        None, description="Filter by exact occurrence count"
    ),
    example_claim_id: str | None = Query(
        None, description="Filter by example claim ID"
    ),
):
    """Retrieve common mistakes based on provided filters."""
    try:
        params = CommonMistakesParams(
            limit=limit,
            offset=offset,
            order_by=order_by,
            order=order,
            mistake_category=mistake_category,
            mistake_description=mistake_description,
            occurrence_count=occurrence_count,
            example_claim_id=example_claim_id,
        )
        return await cm_manager.get_common_mistakes(params)
    except Exception as err:
        raise HTTPException(
            status_code=500, detail="Error fetching common mistakes"
        ) from err

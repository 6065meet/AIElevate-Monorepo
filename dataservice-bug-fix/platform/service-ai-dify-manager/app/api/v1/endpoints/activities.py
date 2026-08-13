"""Activity endpoints."""

from fastapi import APIRouter, HTTPException, Path
from fastapi.responses import JSONResponse
from library_ai_logging.logging_config import setup_logging

from app.managers.activities import ActivityManager
from app.models.activities import CreateActivityRequest

logger = setup_logging("service-ai-dify-manager")
activity_manager = ActivityManager()

router = APIRouter()

try:
    from pydantic_generated_models.claim_log_event import ClaimLogEvent
except ImportError as e:
    raise ImportError(
        "Generated models not found. "
        "Please run 'poetry run generate-pydantic-models' first."
    ) from e


@router.get("/activities/claims/{claim_id}", response_model=list[ClaimLogEvent])
async def get_activity_details_by_claim_id(claim_id: str = Path(...)):
    """Return all trace details for a specific claim ID."""
    logger.info(f"Fetching detailed traces for claim_id: {claim_id}")
    try:
        activities = await activity_manager.get_trace_details_by_claim_id(claim_id)
        # Serialize with exclude_none and json mode to handle datetime objects
        response_data = [
            activity.model_dump(mode="json", exclude_none=True)
            for activity in activities
        ]
        return JSONResponse(content=response_data)
    except ValueError as e:
        logger.warning(f"Traces not found for claim_id={claim_id}: {e}")
        raise HTTPException(status_code=404, detail=str(e)) from e
    except Exception as e:
        logger.error(f"Unexpected error retrieving trace details: {e}")
        raise HTTPException(
            status_code=500, detail="Failed to fetch trace details"
        ) from e


@router.post("/activities/claims", response_model=dict, status_code=201)
async def create_activity_by_claim_id(request: CreateActivityRequest):
    """Insert an activity claim log for a specific claim ID."""
    try:
        result = await activity_manager.create_activity_logs(
            request.claim_id, request.workflow_id, request.run_id
        )

        return result

    except ValueError as e:
        logger.warning(f"Resource not found for request: {e}")
        raise HTTPException(status_code=404, detail=str(e)) from e
    except Exception as e:
        logger.exception(f"Failed to create activity log: {str(e)}")
        raise HTTPException(
            status_code=500, detail=f"Failed to create activity log: {str(e)}"
        ) from e

"""Claims endpoints."""

from fastapi import APIRouter, Body, HTTPException, Path, Response, status
from library_ai_logging.logging_config import setup_logging

from app.core.container import get_container
from app.models.claim_notes import CreateNoteRequest, CreateNoteResponse

try:
    from pydantic_generated_models.claims import Claim
except ImportError as e:
    raise ImportError(
        "Generated models not found. "
        "Please run 'poetry run generate-pydantic-models' first."
    ) from e

logger = setup_logging()

router = APIRouter()
claims_manager = get_container().claims_manager()
NOTE_REQUEST_BODY = Body(...)


@router.put("/claims", response_model=dict)
async def upsert_claim(claim: Claim, response: Response):
    """Upsert a healthcare claim."""
    if claim.organization_id == "":
        raise HTTPException(status_code=422, detail="organization_id cannot be empty")
    if claim.encounter and claim.encounter.id == "":
        raise HTTPException(status_code=422, detail="encounter.id cannot be empty")
    if claim.patient and claim.patient.id == "":
        raise HTTPException(status_code=422, detail="patient.id cannot be empty")

    try:
        result = await claims_manager.upsert_claim(claim)
        is_created = result.pop("created", False)
        if is_created:
            response.status_code = status.HTTP_201_CREATED
        else:
            response.status_code = status.HTTP_200_OK
        return result
    except Exception as e:
        logger.exception(f"Failed to upsert claim: {str(e)}")
        raise HTTPException(status_code=400, detail="Claim upsert failed") from e


@router.post(
    "/claims/{claim_id}/notes", response_model=CreateNoteResponse, status_code=201
)
async def create_claim_note(
    claim_id: str = Path(..., description="The identifier of the claim"),
    note_request: CreateNoteRequest = NOTE_REQUEST_BODY,
) -> CreateNoteResponse:
    """Create a note associated with a claim for AI-generated recommendations.

    Args:
        claim_id: The identifier of the claim.
        note_request: The request body containing note details.

    Returns:
        CreateNoteResponse: The response indicating success or failure.

    """
    try:
        logger.info(f"Received request to create note for claim: {claim_id}")
        logger.debug(f"Request details: {note_request.model_dump()}")

        result = await claims_manager.create_claim_note(claim_id, note_request)
        logger.info(f"Successfully processed note creation for claim: {claim_id}")
        return result

    except HTTPException as he:
        # Log the specific HTTP error with appropriate level
        if he.status_code == 503:
            logger.error(
                f"Service unavailable creating note for claim {claim_id}: {he.detail}"
            )
        elif he.status_code == 404:
            logger.warning(f"Claim not found: {claim_id} - {he.detail}")
        elif he.status_code == 400:
            logger.warning(f"Bad request for claim {claim_id}: {he.detail}")
        else:
            logger.error(
                f"HTTP error {he.status_code} creating note for "
                f"claim {claim_id}: {he.detail}"
            )
        raise
    except Exception as e:
        logger.exception(
            f"Unexpected error creating note for claim {claim_id}: {str(e)}"
        )
        raise HTTPException(status_code=500, detail="Internal server error") from e

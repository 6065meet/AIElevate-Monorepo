"""Workflow endpoints."""

from fastapi import APIRouter, HTTPException, Path, Query
from library_ai_logging.logging_config import setup_logging

from app.managers.workflows import WorkflowManager
from app.models.workflows import (
    WorkflowCreateRequest,
    WorkflowListResponse,
    WorkflowResponse,
    WorkflowRunningResponse,
)

# Initialize logger and manager
logger = setup_logging("service-ai-dify-manager")
workflow_manager = WorkflowManager()

router = APIRouter()


@router.post("/workflow-config", response_model=WorkflowResponse)
async def import_workflow(workflow: WorkflowCreateRequest):
    """Create a new workflow."""
    logger.info("Received request to create workflow")

    try:
        response = await workflow_manager.import_workflow(workflow.model_dump())
        full_workflow = await workflow_manager.get_workflow(response.doc_id)
        return full_workflow
    except Exception as e:
        logger.error(f"Failed to import workflow: {e}")
        raise HTTPException(status_code=400, detail=str(e)) from e


@router.put(
    "/workflow-config/{document_id}/status/{is_active}", response_model=WorkflowResponse
)
async def toggle_workflow_status(
    document_id: str,
    is_active: bool = Path(
        ..., description="Set to true to activate, false to deactivate"
    ),
):
    """Toggle the active status of a workflow."""
    logger.info(f"Toggling workflow {document_id} to active={is_active}")
    try:
        updated_workflow = await workflow_manager.toggle_workflow_status(
            document_id, is_active
        )
        return updated_workflow
    except ValueError as ve:
        logger.warning(f"Invalid workflow ID: {document_id} - {ve}")
        raise HTTPException(status_code=404, detail="Workflow not found") from ve
    except Exception as e:
        logger.error(f"Failed to update workflow status: {e}")
        raise HTTPException(
            status_code=500, detail="Failed to update workflow status"
        ) from e


@router.get("/workflow-config/{doc_id}", response_model=WorkflowResponse)
async def get_workflow(doc_id: str):
    """Get a workflow by ID."""
    logger.info(f"Received request to fetch workflow: {doc_id}")

    try:
        workflow = await workflow_manager.get_workflow(doc_id)
        return workflow
    except Exception as e:
        logger.error(f"Workflow {doc_id} not found: {e}")
        raise HTTPException(status_code=404, detail="Workflow not found") from e


@router.get("/workflow-config", response_model=WorkflowListResponse)
async def get_all_workflows(size: int = Query(10, gt=0, le=10000)):
    """Get all workflows."""
    logger.info("Received request to list workflows")

    try:
        return await workflow_manager.get_all_workflows(size)
    except Exception as e:
        logger.exception(f"Failed to fetch workflows: {str(e)}")
        raise HTTPException(status_code=500, detail="Internal server error") from e


@router.get(
    "/workflow-config/{doc_id}/run/{workflow_run_id}",
    response_model=WorkflowRunningResponse,
)
async def is_workflow_running(doc_id: str, workflow_run_id: str):
    """Check if a workflow is currently running."""
    logger.info(f"Received request to check if workflow is running: {doc_id}")

    try:
        is_running = await workflow_manager.is_workflow_running(doc_id, workflow_run_id)
        return {"is_running": is_running}
    except Exception as e:
        logger.error(f"Failed to check workflow status: {e}")
        raise HTTPException(status_code=500, detail="Internal server error") from e

"""API endpoints for execution control operations.

Read-only execution inspection routes now live in service-ai-executor.
This module intentionally keeps only the mutation/control endpoints that still
belong to workflow for the time being.
"""

from fastapi import APIRouter, Depends, status
from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_redis_client import RedisManager

from app.core.dependencies import get_data_client, get_redis_client
from app.managers.execution_manager import ExecutionManager
from app.models.executions import (
    RestartRequest,
    RestartResponse,
    ResumeRequest,
    ResumeResponse,
)

router = APIRouter()


@router.post(
    "/executions/resume",
    response_model=ResumeResponse,
    status_code=status.HTTP_200_OK,
    summary="Resume execution from snapshot",
    description=(
        "Resume a previously interrupted pipeline execution from a saved snapshot. "
        "Validates snapshot compatibility and reconstructs pipeline state to continue "
        "from where it was interrupted."
    ),
)
async def resume_execution(
    request: ResumeRequest,
    redis_client: RedisManager = Depends(get_redis_client),
    data_client: DataServiceClient = Depends(get_data_client),
) -> ResumeResponse:
    """Resume a pipeline execution from snapshot.

    This endpoint retrieves the execution snapshot, validates compatibility,
    and initiates a new pipeline run that skips completed components and
    resumes from the interruption point.

    Args:
        request: Resume request containing execution_id and options
        redis_client: Redis client provided via dependency injection
        data_client: Data service client for snapshot retrieval

    Returns:
        ResumeResponse with new execution ID and resume details

    Raises:
        HTTPException: If feature flag is disabled, snapshot not found,
                      incompatible, or operation fails

    """
    if not request.executor_handoff_token or not request.org_id:
        from fastapi import HTTPException
        raise HTTPException(
            status_code=409,
            detail="Resume must be started by executor handoff.",
        )

    manager = ExecutionManager(redis_client=redis_client, data_client=data_client)
    return await manager.resume_execution(
        execution_id=request.execution_id,
        force=request.force,
        requester=request.requester,
        org_id=request.org_id,
        executor_handoff_token=request.executor_handoff_token,
    )


@router.post(
    "/executions/{execution_id}/restart",
    response_model=RestartResponse,
    status_code=status.HTTP_200_OK,
    summary="Restart a pipeline execution",
    description=(
        "Restart a pipeline execution from the beginning using captured pipeline "
        "inputs. Validates that inputs exist before restarting. Creates a new "
        "execution ID for the restarted run. Original execution remains unchanged."
    ),
)
async def restart_execution(
    execution_id: str,
    request: RestartRequest,
    redis_client: RedisManager = Depends(get_redis_client),
    data_client: DataServiceClient = Depends(get_data_client),
) -> RestartResponse:
    """Restart a pipeline execution from the beginning.

    This endpoint retrieves the original execution's inputs, validates them,
    and initiates a fresh pipeline run. A new execution ID is generated
    for the restarted run.

    Args:
        execution_id: ID of the original execution to restart
        request: Restart request body containing handoff token
        redis_client: Redis client provided via dependency injection
        data_client: Data service client for execution retrieval

    Returns:
        RestartResponse with new execution ID and restart details

    Raises:
        HTTPException: If original execution not found or operation fails

    """
    if not request.executor_handoff_token or not request.org_id:
        from fastapi import HTTPException
        raise HTTPException(
            status_code=409,
            detail="Restart must be started by executor handoff.",
        )

    manager = ExecutionManager(
        redis_client=redis_client,
        data_client=data_client,
    )
    return await manager.restart_execution(
        execution_id=execution_id,
        org_id=request.org_id,
        executor_handoff_token=request.executor_handoff_token,
    )

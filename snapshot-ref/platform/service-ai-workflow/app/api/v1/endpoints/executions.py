"""API endpoints for execution management."""

from fastapi import APIRouter, Depends, status
from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_redis_client import RedisManager

from app.core.dependencies import get_data_client, get_redis_client
from app.managers.execution_manager import ExecutionManager
from app.models.executions import (
    InterruptRequest,
    InterruptResponse,
    ResumeRequest,
    ResumeResponse,
    RestartRequest,
    RestartResponse,
)

router = APIRouter()


@router.post(
    "/executions/interrupt",
    response_model=InterruptResponse,
    status_code=status.HTTP_200_OK,
    summary="Interrupt a running execution",
    description=(
        "Request that a running pipeline execution be interrupted. "
        "Sets an interrupt signal that will be consumed by the execution's "
        "interrupt controller, causing it to stop gracefully at the next "
        "component boundary."
    ),
)
async def interrupt_execution(
    request: InterruptRequest,
    redis_client: RedisManager = Depends(get_redis_client),
) -> InterruptResponse:
    """Interrupt a running pipeline execution.

    This endpoint delegates to ExecutionManager to set an interrupt signal
    in Redis that will be consumed by the running execution's tracer,
    causing it to stop at the next safe checkpoint.

    Args:
        request: Interrupt request containing execution_id and metadata
        redis_client: Redis client provided via dependency injection

    Returns:
        InterruptResponse indicating success or failure

    Raises:
        HTTPException: If feature flag is disabled, Redis is unavailable,
                      or operation fails

    """
    manager = ExecutionManager(redis_client=redis_client)
    return await manager.interrupt_execution(
        execution_id=request.execution_id,
        requester=request.requester,
        reason=request.reason,
    )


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
    manager = ExecutionManager(redis_client=redis_client, data_client=data_client)
    return await manager.resume_execution(
        execution_id=request.execution_id,
        force=request.force,
        requester=request.requester,
    )


@router.post(
    "/executions/{execution_id}/restart",
    response_model=RestartResponse,
    status_code=status.HTTP_200_OK,
    summary="Restart a pipeline execution",
    description=(
        "Restart a pipeline execution from the beginning with fresh inputs. "
        "Does not depend on snapshot state. Creates a new execution ID for tracking "
        "the restarted run. Original execution remains unchanged."
    ),
)
async def restart_execution(
    execution_id: str,
    request: RestartRequest,
    redis_client: RedisManager = Depends(get_redis_client),
    data_client: DataServiceClient = Depends(get_data_client),
) -> RestartResponse:
    """Restart a pipeline execution from the beginning.

    This endpoint retrieves the original execution's inputs, optionally applies
    input overrides, and initiates a fresh pipeline run independent of any
    snapshot state. A new execution ID is generated for the restarted run.

    Args:
        execution_id: ID of the original execution to restart
        request: Restart request containing optional input overrides
        redis_client: Redis client provided via dependency injection
        data_client: Data service client for execution retrieval

    Returns:
        RestartResponse with new execution ID and restart details

    Raises:
        HTTPException: If feature flag is disabled, original execution not found,
                      or operation fails

    """
    manager = ExecutionManager(redis_client=redis_client, data_client=data_client)
    return await manager.restart_execution(
        execution_id=execution_id,
        input_overrides=request.input_overrides,
        requester=request.requester,
    )


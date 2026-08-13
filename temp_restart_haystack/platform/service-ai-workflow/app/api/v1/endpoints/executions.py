"""API endpoints for execution management."""

from fastapi import APIRouter, Depends, status
from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_redis_client import RedisManager
from pydantic_generated_models.execution import Execution
from pydantic_generated_models.execution_step import ExecutionStep

from app.core.dependencies import get_data_client, get_redis_client
from app.managers.execution_manager import ExecutionManager
from app.models.executions import (
    InterruptRequest,
    InterruptResponse,
    RestartResponse,
    ResumeRequest,
    ResumeResponse,
)

router = APIRouter()


@router.get(
    "/executions",
    response_model=list[Execution],
    status_code=status.HTTP_200_OK,
    summary="List all executions",
    description=(
        "Retrieve all pipeline executions. Records that fail to parse are dropped."
    ),
)
async def list_executions(
    data_client: DataServiceClient = Depends(get_data_client),
) -> list[Execution]:
    """List all pipeline executions.

    Returns:
        List of Execution records.

    Raises:
        HTTPException: If the data service is unavailable.

    """
    manager = ExecutionManager(data_client=data_client)
    return await manager.list_executions()


@router.get(
    "/executions/steps/{claim_id}",
    response_model=list[ExecutionStep],
    status_code=status.HTTP_200_OK,
    summary="List execution steps by claim",
    description=(
        "Retrieve all execution steps associated with a given claim, "
        "sorted by timestamp descending. Records that fail to parse are dropped."
    ),
)
async def list_execution_steps_by_claim(
    claim_id: str,
    data_client: DataServiceClient = Depends(get_data_client),
) -> list[ExecutionStep]:
    """List all execution steps for a given claim ID.

    Args:
        claim_id: The claim identifier to filter steps by.
        data_client: DataServiceClient injected via FastAPI dependency.

    Returns:
        List of ExecutionStep records sorted by timestamp descending.

    Raises:
        HTTPException: If the data service is unavailable.

    """
    manager = ExecutionManager(data_client=data_client)
    return await manager.list_execution_steps_by_claim(claim_id=claim_id)


@router.get(
    "/executions/{execution_id}",
    response_model=Execution,
    status_code=status.HTTP_200_OK,
    summary="Get a single execution",
    description="Retrieve a pipeline execution by its ID.",
)
async def get_execution(
    execution_id: str,
    data_client: DataServiceClient = Depends(get_data_client),
) -> Execution:
    """Retrieve a single pipeline execution by ID.

    Args:
        execution_id: The unique identifier of the execution.
        data_client: DataServiceClient injected via FastAPI dependency.

    Returns:
        The Execution record.

    Raises:
        HTTPException: 404 if not found, 500 if response parsing fails.

    """
    manager = ExecutionManager(data_client=data_client)
    return await manager.get_execution(execution_id=execution_id)


@router.get(
    "/executions/{execution_id}/steps",
    response_model=list[ExecutionStep],
    status_code=status.HTTP_200_OK,
    summary="List steps for an execution",
    description=(
        "Retrieve all steps for a given execution. "
        "Records that fail to parse are dropped."
    ),
)
async def list_execution_steps(
    execution_id: str,
    data_client: DataServiceClient = Depends(get_data_client),
) -> list[ExecutionStep]:
    """List all steps for a given pipeline execution.

    Args:
        execution_id: The unique identifier of the parent execution.
        data_client: DataServiceClient injected via FastAPI dependency.

    Returns:
        List of ExecutionStep records.

    Raises:
        HTTPException: If the data service is unavailable.

    """
    manager = ExecutionManager(data_client=data_client)
    return await manager.list_execution_steps(execution_id=execution_id)


@router.get(
    "/executions/{execution_id}/steps/{step_id}",
    response_model=ExecutionStep,
    status_code=status.HTTP_200_OK,
    summary="Get a single execution step",
    description="Retrieve a specific step within a pipeline execution by its ID.",
)
async def get_execution_step(
    execution_id: str,
    step_id: str,
    data_client: DataServiceClient = Depends(get_data_client),
) -> ExecutionStep:
    """Retrieve a single execution step by ID.

    Args:
        execution_id: The unique identifier of the parent execution.
        step_id: The document ID of the execution step.
        data_client: DataServiceClient injected via FastAPI dependency.

    Returns:
        The ExecutionStep record.

    Raises:
        HTTPException: 404 if not found, 500 if response parsing fails.

    """
    manager = ExecutionManager(data_client=data_client)
    return await manager.get_execution_step(
        execution_id=execution_id,
        step_id=step_id,
    )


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
    data_client: DataServiceClient = Depends(get_data_client),
) -> InterruptResponse:
    """Interrupt a running pipeline execution.

    This endpoint delegates to ExecutionManager to set an interrupt signal
    in Redis that will be consumed by the running execution's tracer,
    causing it to stop at the next safe checkpoint.

    Args:
        request: Interrupt request containing execution_id and metadata
        redis_client: Redis client provided via dependency injection
        data_client: Data client used to verify the execution is running

    Returns:
        InterruptResponse indicating success or failure

    Raises:
        HTTPException: If feature flag is disabled, Redis is unavailable,
                      or operation fails

    """
    manager = ExecutionManager(redis_client=redis_client, data_client=data_client)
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
        "Restart a pipeline execution from the beginning using captured pipeline "
        "inputs. Validates that inputs exist before restarting. Creates a new "
        "execution ID for the restarted run. Original execution remains unchanged."
    ),
)
async def restart_execution(
    execution_id: str,
    redis_client: RedisManager = Depends(get_redis_client),
    data_client: DataServiceClient = Depends(get_data_client),
) -> RestartResponse:
    """Restart a pipeline execution from the beginning.

    This endpoint retrieves the original execution's inputs, validates them,
    and initiates a fresh pipeline run. A new execution ID is generated
    for the restarted run.

    Args:
        execution_id: ID of the original execution to restart
        redis_client: Redis client provided via dependency injection
        data_client: Data service client for execution retrieval

    Returns:
        RestartResponse with new execution ID and restart details

    Raises:
        HTTPException: If original execution not found or operation fails

    """
    manager = ExecutionManager(
        redis_client=redis_client,
        data_client=data_client,
    )
    return await manager.restart_execution(
        execution_id=execution_id,
    )

"""API endpoints for execution management."""

from fastapi import APIRouter, Depends, status
from library_ai_redis_client import RedisManager

from app.core.dependencies import get_redis_client
from app.managers.execution_manager import ExecutionManager
from app.models.executions import InterruptRequest, InterruptResponse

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

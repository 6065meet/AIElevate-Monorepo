"""Read-only execution inspection endpoints."""

from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query, status
from pydantic_generated_models.execution import Execution
from pydantic_generated_models.execution_step import ExecutionStep

from app.core.dependencies import (
    get_execution_manager,
    require_data_service_ready,
)
from app.managers.execution_manager import ExecutionManager
from app.models.executions import (
    InterruptRequest,
    InterruptResponse,
    RestartRequest,
    RestartResponse,
    ResumeRequest,
    ResumeResponse,
)

router = APIRouter(
    prefix="/api/v1",
    tags=["Executions"],
    dependencies=[Depends(require_data_service_ready)],
)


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
    manager: Annotated[ExecutionManager, Depends(get_execution_manager)],
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=1000)] = 100,
    sort_by: str = "start_time",
    sort_direction: Literal["asc", "desc"] = "desc",
    size: Annotated[int, Query(ge=1, le=1000)] = 100,
) -> list[Execution]:
    """List all pipeline executions."""
    return await manager.list_executions(
        page=page,
        page_size=page_size,
        sort_by=sort_by,
        sort_direction=sort_direction,
        size=size,
    )


@router.get(
    "/executions/orgs/{org_id}/latest",
    response_model=Execution,
    status_code=status.HTTP_200_OK,
    summary="Get latest execution for an organization",
    description="Retrieve the most recent pipeline execution for one organization.",
)
async def get_latest_execution_for_org(
    org_id: str,
    manager: Annotated[ExecutionManager, Depends(get_execution_manager)],
) -> Execution:
    """Retrieve the most recent execution for one organization."""
    return await manager.get_latest_execution_for_org(org_id=org_id)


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
    manager: Annotated[ExecutionManager, Depends(get_execution_manager)],
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=1000)] = 100,
    sort_by: str = "timestamp",
    sort_direction: Literal["asc", "desc"] = "desc",
    size: Annotated[int, Query(ge=1, le=1000)] = 100,
) -> list[ExecutionStep]:
    """List execution steps for a given claim ID."""
    return await manager.list_execution_steps_by_claim(
        claim_id=claim_id,
        page=page,
        page_size=page_size,
        sort_by=sort_by,
        sort_direction=sort_direction,
        size=size,
    )


@router.get(
    "/executions/{execution_id}",
    response_model=Execution,
    status_code=status.HTTP_200_OK,
    summary="Get a single execution",
    description="Retrieve a pipeline execution by its ID.",
)
async def get_execution(
    execution_id: str,
    manager: Annotated[ExecutionManager, Depends(get_execution_manager)],
) -> Execution:
    """Retrieve a single execution by ID."""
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
    manager: Annotated[ExecutionManager, Depends(get_execution_manager)],
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=1000)] = 100,
    sort_by: str = "timestamp",
    sort_direction: Literal["asc", "desc"] = "desc",
    size: Annotated[int, Query(ge=1, le=1000)] = 100,
) -> list[ExecutionStep]:
    """List all steps for a given pipeline execution."""
    return await manager.list_execution_steps(
        execution_id=execution_id,
        page=page,
        page_size=page_size,
        sort_by=sort_by,
        sort_direction=sort_direction,
        size=size,
    )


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
    manager: Annotated[ExecutionManager, Depends(get_execution_manager)],
) -> ExecutionStep:
    """Retrieve a single execution step by ID."""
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
        "Sets a Redis interrupt signal that workflow service consumes at the next "
        "safe checkpoint."
    ),
)
async def interrupt_execution(
    request: InterruptRequest,
    manager: Annotated[ExecutionManager, Depends(get_execution_manager)],
) -> InterruptResponse:
    """Interrupt a running execution."""
    return await manager.interrupt_execution(
        execution_id=request.execution_id,
        requester=request.requester,
        reason=request.reason,
        force=request.force,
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
    manager: Annotated[ExecutionManager, Depends(get_execution_manager)],
) -> ResumeResponse:
    """Resume a pipeline execution from snapshot."""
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
    request: RestartRequest,
    manager: Annotated[ExecutionManager, Depends(get_execution_manager)],
) -> RestartResponse:
    """Restart a pipeline execution from the beginning."""
    return await manager.restart_execution(
        execution_id=execution_id,
    )

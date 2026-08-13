# app/api/v1/endpoints/sql_runner.py
"""Internal read-only SQL runner endpoints."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from library_ai_logging.logging_config import setup_logging

from app.api.dependencies import get_sql_runner_manager
from app.managers.sql_manager import SQLRunnerManager, SQLValidationError
from app.models.sql import SQLRunRequest, SQLRunResponse

logger = setup_logging()
router = APIRouter()

SQLRunnerManagerDependency = Annotated[
    SQLRunnerManager, Depends(get_sql_runner_manager)
]


@router.post("/run", response_model=SQLRunResponse)
async def run_sql(
    payload: SQLRunRequest, manager: SQLRunnerManagerDependency
) -> SQLRunResponse:
    """Execute a single read-only SQL query with safety guardrails."""
    try:
        return await manager.run(payload)
    except SQLValidationError as e:
        logger.warning(f"SQL rejected by policy: {e}")
        raise HTTPException(status_code=400, detail=str(e)) from e
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Unexpected SQL runner error: {e}")
        raise HTTPException(
            status_code=500, detail="Internal error executing SQL."
        ) from e

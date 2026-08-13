"""Helpers for selecting execution recording storage."""

from __future__ import annotations

from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_executions import ExecutionContext, ExecutionRecorder
from library_ai_relational_data_client import RelationalDataServiceClient

from app.runtime.data_client_runtime import get_relational_data_client_instance
from app.services.feature_flag_service import use_relational_db


async def create_execution_recorder(
    context: ExecutionContext,
    *,
    data_client: DataServiceClient | None = None,
    relational_client: RelationalDataServiceClient | None = None,
) -> ExecutionRecorder:
    """Create an execution recorder using the active persistence backend."""
    if await use_relational_db():
        resolved_relational_client = (
            relational_client or get_relational_data_client_instance()
        )
        return ExecutionRecorder(
            context,
            data_client=data_client,
            relational_client=resolved_relational_client,
        )
    return ExecutionRecorder(context, data_client=data_client)

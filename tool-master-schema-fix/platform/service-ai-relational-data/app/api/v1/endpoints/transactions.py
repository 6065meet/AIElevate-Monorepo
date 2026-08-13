"""Transaction endpoint — POST /api/v1/transactions."""

import logging

from fastapi import APIRouter, Depends

from app.core.dependencies import get_relational_manager
from app.managers.relational_data_manager import RelationalDataManager
from app.models.requests import TransactionRequest
from app.models.responses import TransactionResult

logger = logging.getLogger(__name__)

router = APIRouter(tags=["transactions"])


@router.post("/transactions", response_model=TransactionResult, status_code=200)
async def execute_transaction(
    req: TransactionRequest,
    manager: RelationalDataManager = Depends(get_relational_manager),
) -> TransactionResult:
    """Execute a recursive object graph operation atomically.

    Root operations are processed in order: create → upsert → update → delete.
    Parent nodes are flushed before children so generated IDs are available for
    FK injection. The entire request commits once at the end; any failure rolls
    back the full transaction.
    """
    return await manager.execute_transaction(req)

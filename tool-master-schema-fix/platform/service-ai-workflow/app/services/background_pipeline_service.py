"""Background pipeline service for launching distributed long-running jobs."""

import asyncio
import contextlib
import json
from collections.abc import Awaitable, Callable
from typing import Any

from fastapi import HTTPException
from haystack import tracing
from library_ai_logging.logging_config import setup_logging
from library_ai_redis_client import RedisLockError

from app.models.pipelines import PipelineResponse
from app.observability import ExecutionContext, execution_context
from app.runtime.background_tasks import register_background_task
from app.runtime.redis_runtime import get_lock_manager, get_redis_client
from app.utils.memory import release_native_memory

logger = setup_logging()

# This script must run atomically because the heartbeat is validating ownership
# and extending the TTL on a live lock. A Python GET followed by EXPIRE would
# race with lock release/reacquisition and could extend a lock that no longer
# belongs to this owner.
_RENEW_LOCK_SCRIPT = """
-- Renew the lock TTL only when the stored owner token still matches the
-- heartbeat caller. This prevents a stale heartbeat from extending someone
-- else's lock after ownership has changed.
if redis.call('GET', KEYS[1]) == ARGV[1] then
  return redis.call('EXPIRE', KEYS[1], ARGV[2])
else
  return 0
end
"""


async def _lock_heartbeat(lock, interval_s: int = 60) -> None:
    """Renew the corpus-build lock TTL every interval_s until cancelled."""
    client = get_redis_client()
    while True:
        await asyncio.sleep(interval_s)
        with contextlib.suppress(Exception):
            await client.eval(
                _RENEW_LOCK_SCRIPT, 1, lock.key, lock.token, str(lock.ttl_s)
            )


async def launch_background_pipeline(
    pipeline_name: str,
    lock_key: str,
    lock_ttl_s: int,
    organization_id: str,
    context_inputs: dict[str, Any],
    run_fn: Callable[[], Awaitable[None]],
    response_payload: dict[str, Any],
    already_in_progress_msg: str,
) -> PipelineResponse:
    """Launch a pipeline in the background with distributed locking."""
    lock_manager = get_lock_manager()
    try:
        lock = await lock_manager.acquire(lock_key, ttl_s=lock_ttl_s)
    except RedisLockError as exc:
        raise HTTPException(
            status_code=503,
            detail=(
                f"{pipeline_name.replace('_', ' ').capitalize()} lock is "
                "unavailable. Check Redis connectivity."
            ),
        ) from exc
    if lock is None:
        raise HTTPException(
            status_code=409,
            detail=already_in_progress_msg,
        )

    try:
        context = ExecutionContext(
            organization_id=organization_id,
            pipeline_name=pipeline_name,
        )
        await tracing.tracer.actual_tracer.initialize_execution(context)

        async def _run_pipeline() -> None:
            heartbeat = asyncio.create_task(_lock_heartbeat(lock))
            try:
                async with execution_context(context, inputs=context_inputs):
                    await run_fn()
            finally:
                heartbeat.cancel()
                await lock.release()
                release_native_memory()

        task = asyncio.create_task(_run_pipeline())
        register_background_task(
            task,
            pipeline_name=pipeline_name,
            execution_id=context.execution_id,
        )
        task.add_done_callback(
            lambda t: (
                logger.error(
                    f"{pipeline_name} pipeline task failed", error=str(t.exception())
                )
                if t.exception()
                else None
            )
        )

        response_payload["execution_id"] = context.execution_id
        return PipelineResponse(
            pipeline=pipeline_name,
            answer=json.dumps(response_payload),
        )

    except Exception as exc:
        await lock.release()
        logger.error(f"Failed to start {pipeline_name} pipeline: {exc}")
        raise HTTPException(
            status_code=500,
            detail=f"Failed to start pipeline: {exc}",
        ) from exc

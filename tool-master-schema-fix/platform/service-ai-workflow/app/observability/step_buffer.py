"""Buffered execution-step persistence helpers for Haystack tracing."""

from __future__ import annotations

import asyncio
import json
import time
from typing import Any

from library_ai_executions import (
    ExecutionContext,
    ExecutionRecorder,
    ExecutionStatus,
)
from library_ai_logging.logging_config import setup_logging
from library_ai_redis_client import KeyNamespace, RedisManager

from app.core.config import settings

logger = setup_logging()


class ExecutionStepBuffer:
    """Manage Redis-backed step buffering and related per-execution state."""

    def __init__(
        self,
        *,
        redis_client: RedisManager | None,
        pipeline_running_namespace: KeyNamespace,
        step_buffer_namespace: KeyNamespace,
        max_errored_steps_entries: int,
    ) -> None:
        """Initialize step buffering state and Redis namespaces."""
        self._redis_client = redis_client
        self._pipeline_running_namespace = pipeline_running_namespace
        self._step_buffer_namespace = step_buffer_namespace
        self._max_errored_steps_entries = max_errored_steps_entries
        self.step_counters: dict[str, int] = {}
        self.last_step_flush: dict[str, float] = {}
        self.errored_steps_by_execution: dict[str, list[str]] = {}
        self.pending_record_tasks_by_execution: dict[str, set[asyncio.Task]] = {}

    def clear_execution(self, execution_id: str | None) -> None:
        """Clear cached tracking state for a finished execution."""
        if not execution_id:
            return
        self.errored_steps_by_execution.pop(execution_id, None)
        self.step_counters.pop(execution_id, None)
        self.last_step_flush.pop(execution_id, None)
        self.pending_record_tasks_by_execution.pop(execution_id, None)

    def track_recording_task(self, execution_id: str, task: asyncio.Task) -> None:
        """Track an in-flight async recording task."""
        task_set = self.pending_record_tasks_by_execution.setdefault(
            execution_id, set()
        )
        task_set.add(task)

        def _cleanup(_done: asyncio.Task) -> None:
            pending = self.pending_record_tasks_by_execution.get(execution_id)
            if pending is None:
                return
            pending.discard(task)
            if not pending:
                self.pending_record_tasks_by_execution.pop(execution_id, None)

        task.add_done_callback(_cleanup)

    async def drain_pending_recording_tasks(
        self, execution_id: str, timeout_seconds: float = 5.0
    ) -> None:
        """Wait for in-flight recording tasks to settle before a final flush."""
        pending = self.pending_record_tasks_by_execution.get(execution_id)
        if not pending:
            return
        try:
            _, unfinished = await asyncio.wait(
                pending.copy(),
                timeout=timeout_seconds,
            )
            if not unfinished:
                return
            logger.warning(
                "Cancelling execution recording tasks that did not drain",
                extra={
                    "execution_id": execution_id,
                    "pending_task_count": len(unfinished),
                },
            )
            for task in unfinished:
                task.cancel()
            await asyncio.gather(*unfinished, return_exceptions=True)
        except Exception as exc:
            logger.warning(
                "Failed waiting for pending recording tasks",
                extra={"execution_id": execution_id, "error": str(exc)},
            )

    def running_key(self, organization_id: str) -> str:
        """Build the per-organization running-state Redis key."""
        return self._pipeline_running_namespace.key(organization_id)

    def step_buffer_key(self, execution_id: str) -> str:
        """Build the buffered-step Redis key for an execution."""
        return self._step_buffer_namespace.key(execution_id)

    async def set_running_state(self, context: ExecutionContext) -> None:
        """Write the current execution ID into the running-state key."""
        if not self._redis_client or not context.execution_id:
            return
        await self._redis_client.client.set(
            self.running_key(context.organization_id),
            context.execution_id,
            ex=settings.EXECUTION_RUNNING_TTL_SECONDS,
        )

    async def clear_running_state(self, context: ExecutionContext) -> None:
        """Clear the organization running-state key after execution completion."""
        if not self._redis_client:
            return
        await self._redis_client.client.delete(
            self.running_key(context.organization_id)
        )

    async def buffer_step(
        self, execution_id: str, step_payload: dict[str, Any]
    ) -> None:
        """Append a step payload to Redis for later bulk persistence."""
        if not self._redis_client:
            return
        key = self.step_buffer_key(execution_id)
        await self._redis_client.client.rpush(key, json.dumps(step_payload))
        await self._redis_client.client.expire(
            key, settings.EXECUTION_STEP_BUFFER_TTL_SECONDS
        )

    async def flush_step_buffer(
        self, execution_recorder: ExecutionRecorder, execution_id: str
    ) -> None:
        """Flush buffered steps to Elasticsearch and advance execution metadata."""
        if not self._redis_client:
            return
        key = self.step_buffer_key(execution_id)
        serialized_steps = await self._redis_client.client.lrange(key, 0, -1)
        if not serialized_steps:
            return

        steps: list[dict[str, Any]] = []
        for step_json in serialized_steps:
            try:
                step = json.loads(step_json)
            except Exception as exc:
                logger.warning(
                    "Dropping malformed buffered execution step payload",
                    extra={"execution_id": execution_id, "error": str(exc)},
                )
                continue

            if step.get("execution_id") != execution_id:
                logger.warning(
                    "Dropping buffered step with mismatched execution_id",
                    extra={
                        "execution_id": execution_id,
                        "step_execution_id": step.get("execution_id"),
                        "step_uuid": step.get("step_uuid"),
                    },
                )
                continue

            if step.get("status") == "started":
                logger.warning(
                    "Dropping non-terminal buffered step status",
                    extra={
                        "execution_id": execution_id,
                        "step_uuid": step.get("step_uuid"),
                        "status": step.get("status"),
                    },
                )
                continue

            steps.append(step)

        if not steps:
            await self._redis_client.client.delete(key)
            return

        await execution_recorder.record_steps(steps)
        await self._redis_client.client.delete(key)
        self.last_step_flush[execution_id] = time.monotonic()
        last_step = steps[-1]
        await execution_recorder.update_execution(
            last_step_id=str(last_step.get("step_uuid", "")),
            last_step_name=str(last_step.get("step_name", "")),
            nodes_passed=self.step_counters.get(execution_id, 0),
            status=ExecutionStatus.RUNNING,
            last_component_name=last_step.get("component_name"),
        )

        while len(self.errored_steps_by_execution) > self._max_errored_steps_entries:
            oldest_key = next(iter(self.errored_steps_by_execution))
            self.errored_steps_by_execution.pop(oldest_key, None)

    def append_errored_step(self, execution_id: str, step_id: str) -> dict[str, Any]:
        """Track errored steps for execution-document failure metadata."""
        errored_steps = self.errored_steps_by_execution.setdefault(execution_id, [])
        if step_id not in errored_steps:
            errored_steps.append(step_id)

        return {
            "count": len(errored_steps),
            "errored_steps": errored_steps.copy(),
        }

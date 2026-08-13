"""Buffered persistence helpers for timing-bearing execution-step records."""

from __future__ import annotations

import asyncio
import json
import time
from typing import Any

from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_executions import ExecutionContext, ExecutionRecorder
from library_ai_executions.core.config import EXECUTION_STEPS_INDEX
from library_ai_logging.logging_config import setup_logging
from library_ai_redis_client import KeyNamespace, RedisManager

from app.core.config import settings
from app.runtime.execution_recording import create_execution_recorder
from app.services.feature_flag_service import use_relational_db

logger = setup_logging()


class ComponentTimingBuffer:
    """Manage Redis-backed buffering for nested timing step records."""

    def __init__(
        self,
        *,
        redis_client: RedisManager | None,
        data_client: DataServiceClient,
        timing_buffer_namespace: KeyNamespace,
        execution_recorder_factory=create_execution_recorder,
    ) -> None:
        """Initialize timing buffering state and the Redis namespace."""
        self._redis_client = redis_client
        self._data_client = data_client
        self._timing_buffer_namespace = timing_buffer_namespace
        self._execution_recorder_factory = execution_recorder_factory
        self.last_timing_flush: dict[str, float] = {}
        self.timing_counts: dict[str, int] = {}
        self.flush_locks: dict[str, asyncio.Lock] = {}

    def clear_execution(self, execution_id: str | None) -> None:
        """Clear cached timing state for a finished execution."""
        if not execution_id:
            return
        self.last_timing_flush.pop(execution_id, None)
        self.timing_counts.pop(execution_id, None)
        self.flush_locks.pop(execution_id, None)

    def timing_buffer_key(self, execution_id: str) -> str:
        """Build the buffered-timing Redis key for an execution."""
        return self._timing_buffer_namespace.key(execution_id)

    async def buffer_timing(
        self, execution_id: str, timing_payload: dict[str, Any]
    ) -> None:
        """Append a timing-step payload to Redis for later bulk persistence."""
        self.timing_counts[execution_id] = self.timing_counts.get(execution_id, 0) + 1
        if not self._redis_client:
            await self._write_documents([timing_payload])
            return

        key = self.timing_buffer_key(execution_id)
        await self._redis_client.client.rpush(key, json.dumps(timing_payload))
        await self._redis_client.client.expire(
            key, settings.COMPONENT_TIMING_BUFFER_TTL_SECONDS
        )

    async def flush_timing_buffer(self, execution_id: str) -> None:
        """Flush buffered timing docs into the execution-steps index."""
        if not execution_id:
            return

        if not self._redis_client:
            self.last_timing_flush[execution_id] = time.monotonic()
            return

        async with self.flush_locks.setdefault(execution_id, asyncio.Lock()):
            key = self.timing_buffer_key(execution_id)
            serialized_timings = await self._redis_client.client.lrange(key, 0, -1)
            if not serialized_timings:
                return

            timings: list[dict[str, Any]] = []
            for timing_json in serialized_timings:
                try:
                    payload = json.loads(timing_json)
                except Exception as exc:  # noqa: BLE001
                    logger.warning(
                        "Dropping malformed buffered timing-step payload",
                        extra={"execution_id": execution_id, "error": str(exc)},
                    )
                    continue

                if payload.get("execution_id") != execution_id:
                    logger.warning(
                        ("Dropping timing-step payload with mismatched execution_id"),
                        extra={
                            "execution_id": execution_id,
                            "payload_execution_id": payload.get("execution_id"),
                        },
                    )
                    continue

                timings.append(payload)

            if not timings:
                await self._redis_client.client.delete(key)
                return

            await self._write_documents(timings)
            await self._redis_client.client.delete(key)
            self.last_timing_flush[execution_id] = time.monotonic()

    async def maybe_flush_timing_buffer(self, execution_id: str) -> None:
        """Flush when the timing batch size or time threshold is reached."""
        if not execution_id:
            return

        count = self.timing_counts.get(execution_id, 0)
        now = time.monotonic()
        last_flush = self.last_timing_flush.get(execution_id, now)
        should_flush = (
            count % settings.COMPONENT_TIMING_BATCH_SIZE == 0
            or now - last_flush >= settings.COMPONENT_TIMING_FLUSH_INTERVAL_SECONDS
        )
        if should_flush:
            await self.flush_timing_buffer(execution_id)

    async def _write_documents(self, timings: list[dict[str, Any]]) -> None:
        """Bulk-write timing docs into the shared execution-steps index."""
        if not timings:
            return

        if await use_relational_db():
            recorder = await self._create_recorder_from_timing(timings[0])
            await recorder.record_steps(timings)
            return

        documents = [
            {"_id": payload["step_uuid"], "body": payload} for payload in timings
        ]
        response = await self._data_client.bulk_update_documents(
            index=EXECUTION_STEPS_INDEX,
            documents=documents,
        )
        if isinstance(response, dict) and int(response.get("failed") or 0):
            raise RuntimeError(
                f"Bulk write reported {response['failed']} failed timing document(s)"
            )

    async def _create_recorder_from_timing(
        self, timing_payload: dict[str, Any]
    ) -> ExecutionRecorder:
        """Build a recorder from a timing payload's execution context fields."""
        context = ExecutionContext(
            execution_id=str(timing_payload["execution_id"]),
            organization_id=str(timing_payload["organization_id"]),
            pipeline_name=str(timing_payload["pipeline_name"]),
            claim_id=timing_payload.get("claim_id"),
        )
        return await self._execution_recorder_factory(
            context, data_client=self._data_client
        )

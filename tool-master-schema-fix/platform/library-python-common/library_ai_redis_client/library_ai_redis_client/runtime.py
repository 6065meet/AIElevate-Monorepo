"""Redis-backed runtime coordination for live pipeline execution ownership."""

from __future__ import annotations

import contextlib
from dataclasses import asdict, replace
from typing import Any
from uuid import uuid4

from redis.exceptions import RedisError

from library_ai_redis_client.client import RedisManager
from library_ai_redis_client.codec import JsonCodec
from library_ai_redis_client.keys import KeyBuilder
from library_ai_redis_client.models.runtime import (
    ExecutionRuntimeRecord,
    ExecutionRuntimeTransitionResult,
)

# This script must run atomically because a plain Python read-then-set would race
# between concurrent executor workers or concurrent services. We need "claim if
# absent and index the subject" to happen as one indivisible Redis operation.
_CLAIM_RUNTIME_SCRIPT = """
-- Claim a live runtime record only when no record already exists.
-- We also add the subject to an active-index set in the same atomic step so
-- status endpoints never observe "record exists but index missing".
if redis.call('EXISTS', KEYS[1]) == 0 then
  redis.call('SET', KEYS[1], ARGV[1], 'EX', ARGV[3])
  redis.call('SADD', KEYS[2], ARGV[2])
  return 1
else
  return 0
end
"""

# This script must run atomically because the coordinator uses optimistic
# compare-and-swap semantics on the full serialized record. If we fetched the
# current value in Python and then issued separate SET/SADD calls, a competing
# service could transition the record in between and both transitions would
# appear successful.
_TRANSITION_RUNTIME_SCRIPT = """
-- Replace the current runtime record only if it still matches the caller's
-- expected serialized payload. This prevents lost updates across executor and
-- workflow transitions such as queued -> dispatched -> running.
local current = redis.call('GET', KEYS[1])
if not current then
  return 0
end
if current ~= ARGV[1] then
  return 0
end
redis.call('SET', KEYS[1], ARGV[2], 'EX', ARGV[4])
redis.call('SADD', KEYS[2], ARGV[3])
return 1
"""

# This script must run atomically because release needs a final ownership check
# and cleanup of both the primary record and the active-index set. Doing the GET,
# DEL, and SREM in Python would allow another owner to claim the subject between
# those operations and have its fresh record/index entry removed incorrectly.
_CLEAR_RUNTIME_SCRIPT = """
-- Delete the runtime record only if the stored payload still matches exactly.
-- We remove the subject from the active-index set in the same atomic step so
-- readers do not observe an orphaned index member after a successful release.
local current = redis.call('GET', KEYS[1])
if not current then
  redis.call('SREM', KEYS[2], ARGV[2])
  return 0
end
if current ~= ARGV[1] then
  return 0
end
redis.call('DEL', KEYS[1])
redis.call('SREM', KEYS[2], ARGV[2])
return 1
"""


class RedisRuntimeError(Exception):
    """Runtime coordination failure in fail-closed mode."""


class ExecutionRuntimeCoordinator:
    """Coordinate live execution ownership for one pipeline subject type."""

    def __init__(
        self,
        manager: RedisManager,
        *,
        pipeline: str,
        subject_type: str,
        key_builder: KeyBuilder | None = None,
        key_prefix: str = "execution-runtime",
        version: int = 1,
        ttl_s: int = 21600,
        fail_open: bool = True,
    ) -> None:
        """Initialize the runtime coordinator."""
        self._client = manager.client
        self._codec = JsonCodec()
        self._fail_open = fail_open
        self._ttl_s = ttl_s
        builder = key_builder or KeyBuilder(prefix=key_prefix)
        self._pipeline = pipeline
        self._subject_type = subject_type
        self._record_ns = builder.ns(pipeline, version=version)
        self._index_key = self._record_ns.key("active", subject_type)

    async def claim_queued(
        self,
        subject_id: str,
        *,
        owner_service: str,
        owner_instance_id: str | None = None,
        connection_id: str | None = None,
        trigger_source: str | None = None,
        queued_at: str | None = None,
        metadata: dict[str, Any] | None = None,
    ) -> ExecutionRuntimeTransitionResult:
        """Claim queued ownership when no active runtime record exists."""
        record = ExecutionRuntimeRecord(
            pipeline=self._pipeline,
            subject_type=self._subject_type,
            subject_id=subject_id,
            state="queued",
            owner_service=owner_service,
            owner_token=str(uuid4()),
            owner_instance_id=owner_instance_id,
            connection_id=connection_id,
            trigger_source=trigger_source,
            queued_at=queued_at,
            updated_at=queued_at,
            metadata=metadata,
        )
        claimed = await self._claim_if_absent(subject_id, record)
        if not claimed:
            return ExecutionRuntimeTransitionResult(
                accepted=False,
                reason="already_active",
                record=await self.get(subject_id),
            )
        return ExecutionRuntimeTransitionResult(
            accepted=True,
            reason="queued",
            record=record,
        )

    async def mark_dispatched(
        self,
        subject_id: str,
        *,
        owner_service: str,
        owner_instance_id: str | None = None,
        execution_id: str | None = None,
        connection_id: str | None = None,
        trigger_source: str | None = None,
        dispatched_at: str | None = None,
        metadata: dict[str, Any] | None = None,
    ) -> ExecutionRuntimeTransitionResult:
        """Transition queued executor ownership to dispatched handoff state."""
        current = await self.get(subject_id)
        if current is None:
            return ExecutionRuntimeTransitionResult(
                accepted=False,
                reason="missing_record",
                record=None,
            )
        if current.state != "queued":
            return ExecutionRuntimeTransitionResult(
                accepted=False,
                reason="invalid_state",
                record=current,
            )

        next_record = replace(
            current,
            state="dispatched",
            owner_service=owner_service,
            owner_token=str(uuid4()),
            owner_instance_id=owner_instance_id,
            execution_id=execution_id,
            connection_id=connection_id or current.connection_id,
            trigger_source=trigger_source or current.trigger_source,
            dispatched_at=dispatched_at,
            updated_at=dispatched_at,
            metadata=metadata if metadata is not None else current.metadata,
        )
        transitioned = await self._compare_and_swap(subject_id, current, next_record)
        if not transitioned:
            latest = await self.get(subject_id)
            return ExecutionRuntimeTransitionResult(
                accepted=False,
                reason="transition_conflict",
                record=latest,
            )
        return ExecutionRuntimeTransitionResult(
            accepted=True,
            reason="dispatched",
            record=next_record,
        )

    async def claim_running(
        self,
        subject_id: str,
        *,
        handoff_token: str,
        owner_service: str,
        owner_instance_id: str | None = None,
        execution_id: str | None = None,
        running_at: str | None = None,
    ) -> ExecutionRuntimeTransitionResult:
        """Claim running ownership from a dispatched executor handoff."""
        current = await self.get(subject_id)
        if current is None:
            return ExecutionRuntimeTransitionResult(
                accepted=False,
                reason="missing_record",
                record=None,
            )
        if current.state != "dispatched":
            return ExecutionRuntimeTransitionResult(
                accepted=False,
                reason="invalid_state",
                record=current,
            )
        if current.owner_token != handoff_token:
            return ExecutionRuntimeTransitionResult(
                accepted=False,
                reason="invalid_handoff_token",
                record=current,
            )

        next_record = replace(
            current,
            state="running",
            owner_service=owner_service,
            owner_token=str(uuid4()),
            owner_instance_id=owner_instance_id,
            execution_id=execution_id or current.execution_id,
            running_at=running_at,
            updated_at=running_at,
        )
        transitioned = await self._compare_and_swap(subject_id, current, next_record)
        if not transitioned:
            latest = await self.get(subject_id)
            return ExecutionRuntimeTransitionResult(
                accepted=False,
                reason="transition_conflict",
                record=latest,
            )
        return ExecutionRuntimeTransitionResult(
            accepted=True,
            reason="running",
            record=next_record,
        )

    async def set_execution_id(
        self,
        subject_id: str,
        *,
        owner_token: str,
        execution_id: str,
        updated_at: str | None = None,
    ) -> ExecutionRuntimeTransitionResult:
        """Attach an execution ID when ownership still matches."""
        current = await self.get(subject_id)
        if current is None:
            return ExecutionRuntimeTransitionResult(
                accepted=False,
                reason="missing_record",
                record=None,
            )
        if current.owner_token != owner_token:
            return ExecutionRuntimeTransitionResult(
                accepted=False,
                reason="ownership_mismatch",
                record=current,
            )

        next_record = replace(
            current,
            execution_id=execution_id,
            updated_at=updated_at or current.updated_at,
        )
        transitioned = await self._compare_and_swap(subject_id, current, next_record)
        if not transitioned:
            latest = await self.get(subject_id)
            return ExecutionRuntimeTransitionResult(
                accepted=False,
                reason="transition_conflict",
                record=latest,
            )
        return ExecutionRuntimeTransitionResult(
            accepted=True,
            reason="execution_id_set",
            record=next_record,
        )

    async def heartbeat(self, subject_id: str, *, owner_token: str) -> bool:
        """Renew the TTL while ownership still matches."""
        current = await self.get(subject_id)
        if current is None or current.owner_token != owner_token:
            return False
        return await self._compare_and_swap(subject_id, current, current)

    async def release(self, subject_id: str, *, owner_token: str) -> bool:
        """Release the live runtime record when ownership still matches."""
        current = await self.get(subject_id)
        if current is None or current.owner_token != owner_token:
            return False
        return await self._clear_if_matches(subject_id, current)

    async def is_active(self, subject_id: str) -> bool:
        """Return whether a live runtime record currently exists."""
        return await self.get(subject_id) is not None

    async def get(self, subject_id: str) -> ExecutionRuntimeRecord | None:
        """Load the current runtime record for one subject."""
        try:
            raw = await self._client.get(self._record_key(subject_id))
        except RedisError as exc:
            if self._fail_open:
                return None
            raise RedisRuntimeError("Redis runtime read failed") from exc

        if raw is None:
            return None
        if isinstance(raw, str):
            raw = raw.encode("utf-8")
        payload = self._codec.loads(raw)
        return ExecutionRuntimeRecord(**payload)

    async def list_active_subject_ids(self) -> list[str]:
        """Return active subject IDs in sorted order.

        Runtime records expire via TTL, but the active-index set does not expire
        with them automatically. We prune stale set members lazily here so status
        calls and administrative views do not accumulate phantom runtime IDs.
        """
        try:
            members = await self._client.smembers(self._index_key)
        except RedisError as exc:
            if self._fail_open:
                return []
            raise RedisRuntimeError("Redis runtime index read failed") from exc

        result: list[str] = []
        for member in members:
            if isinstance(member, bytes):
                subject_id = member.decode("utf-8")
            else:
                subject_id = str(member)

            try:
                exists = bool(await self._client.exists(self._record_key(subject_id)))
            except RedisError as exc:
                if self._fail_open:
                    exists = True
                else:
                    raise RedisRuntimeError("Redis runtime index prune failed") from exc

            if not exists:
                with contextlib.suppress(RedisError):
                    await self._client.srem(self._index_key, subject_id)
                continue
            result.append(subject_id)
        return sorted(result)

    async def list_active_records(self) -> list[ExecutionRuntimeRecord]:
        """Return active runtime records for this pipeline subject type."""
        records: list[ExecutionRuntimeRecord] = []
        for subject_id in await self.list_active_subject_ids():
            record = await self.get(subject_id)
            if record is not None:
                records.append(record)
        return records

    def _record_key(self, subject_id: str) -> str:
        return self._record_ns.key(self._subject_type, subject_id)

    def _encode_record(self, record: ExecutionRuntimeRecord) -> bytes:
        return self._codec.dumps(asdict(record))

    async def _claim_if_absent(
        self,
        subject_id: str,
        record: ExecutionRuntimeRecord,
    ) -> bool:
        try:
            return bool(
                await self._client.eval(
                    _CLAIM_RUNTIME_SCRIPT,
                    2,
                    self._record_key(subject_id),
                    self._index_key,
                    self._encode_record(record),
                    subject_id,
                    self._ttl_s,
                )
            )
        except RedisError as exc:
            if self._fail_open:
                return False
            raise RedisRuntimeError("Redis runtime claim failed") from exc

    async def _compare_and_swap(
        self,
        subject_id: str,
        current: ExecutionRuntimeRecord,
        next_record: ExecutionRuntimeRecord,
    ) -> bool:
        try:
            return bool(
                await self._client.eval(
                    _TRANSITION_RUNTIME_SCRIPT,
                    2,
                    self._record_key(subject_id),
                    self._index_key,
                    self._encode_record(current),
                    self._encode_record(next_record),
                    subject_id,
                    self._ttl_s,
                )
            )
        except RedisError as exc:
            if self._fail_open:
                return False
            raise RedisRuntimeError("Redis runtime transition failed") from exc

    async def _clear_if_matches(
        self,
        subject_id: str,
        current: ExecutionRuntimeRecord,
    ) -> bool:
        try:
            return bool(
                await self._client.eval(
                    _CLEAR_RUNTIME_SCRIPT,
                    2,
                    self._record_key(subject_id),
                    self._index_key,
                    self._encode_record(current),
                    subject_id,
                )
            )
        except RedisError as exc:
            if self._fail_open:
                return False
            raise RedisRuntimeError("Redis runtime clear failed") from exc

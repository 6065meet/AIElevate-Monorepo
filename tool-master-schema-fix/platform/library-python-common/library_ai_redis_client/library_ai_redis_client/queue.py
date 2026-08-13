"""Redis-backed queue and active membership primitives."""

from __future__ import annotations

from typing import Any

from redis.exceptions import RedisError

from library_ai_redis_client.client import RedisManager
from library_ai_redis_client.codec import JsonCodec
from library_ai_redis_client.models.queue import QueueMembershipRecord

# This script must run atomically because queue admission is "mark active if
# idle". A Python GET followed by SET and SADD would race between concurrent
# enqueue attempts and could admit the same org twice.
_MARK_ENQUEUED_SCRIPT = """
-- Create a queued membership record only when no active membership exists.
-- The membership key and active-index set are updated together so readers do
-- not observe an index entry without a record, or vice versa.
if redis.call('EXISTS', KEYS[1]) == 0 then
  redis.call('SET', KEYS[1], ARGV[1])
  redis.call('SADD', KEYS[2], ARGV[2])
  return 1
else
  return 0
end
"""

# This script must run atomically because a worker is claiming a queue item that
# may also be observed or modified by another worker/admin action. We need an
# exact compare-and-swap from queued -> running plus index maintenance in one
# Redis-side step.
_MARK_RUNNING_SCRIPT = """
-- Replace the queued membership record with a running record only when the
-- serialized current payload still matches exactly what the worker observed.
local current = redis.call('GET', KEYS[1])
if not current then
  return 0
end
if current ~= ARGV[1] then
  return 0
end
redis.call('SET', KEYS[1], ARGV[2])
redis.call('SADD', KEYS[2], ARGV[3])
return 1
"""

# This script must run atomically because clearing a running membership needs to
# verify ownership and remove the index entry in the same operation. Otherwise a
# concurrent worker/admin transition could recreate the membership between a
# Python GET and DEL/SREM sequence.
_CLEAR_MEMBERSHIP_SCRIPT = """
-- Delete the membership record only when the caller's expected payload still
-- matches the stored value, then remove the item from the active-index set.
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

# This script must run atomically for the same reason as the clear-running
# script: administrative queue removal must not erase a record that a worker has
# already transitioned to a different state after the admin caller read it.
_CLEAR_MEMBERSHIP_IF_MATCHES_SCRIPT = """
-- Delete the membership only if the exact expected record still exists. Unlike
-- the running-clear path, a missing record is treated as a no-op false result.
local current = redis.call('GET', KEYS[1])
if not current then
  return 0
end
if current ~= ARGV[1] then
  return 0
end
redis.call('DEL', KEYS[1])
redis.call('SREM', KEYS[2], ARGV[2])
return 1
"""


class RedisQueueError(Exception):
    """Queue operation failure in fail-closed mode."""


class PendingQueueManager:
    """Simple FIFO queue wrapper for Redis list operations."""

    def __init__(self, manager: RedisManager, *, fail_open: bool = True) -> None:
        """Initialize the pending queue manager."""
        self._client = manager.client
        self._fail_open = fail_open

    async def push(self, key: str, item: str) -> bool:
        """Append an item to the tail of a pending queue."""
        try:
            await self._client.rpush(key, item)
            return True
        except RedisError as exc:
            if self._fail_open:
                return False
            raise RedisQueueError("Redis queue push failed") from exc

    async def pop(self, key: str) -> str | None:
        """Pop one item from the head of a pending queue."""
        try:
            item = await self._client.lpop(key)
        except RedisError as exc:
            if self._fail_open:
                return None
            raise RedisQueueError("Redis queue pop failed") from exc

        if item is None:
            return None
        if isinstance(item, bytes):
            return item.decode("utf-8")
        return str(item)

    async def peek(self, key: str, limit: int | None = None) -> list[str]:
        """Return queued items without removing them."""
        stop = -1 if limit is None else max(limit - 1, -1)
        try:
            items = await self._client.lrange(key, 0, stop)
        except RedisError as exc:
            if self._fail_open:
                return []
            raise RedisQueueError("Redis queue peek failed") from exc

        result: list[str] = []
        for item in items:
            if isinstance(item, bytes):
                result.append(item.decode("utf-8"))
            else:
                result.append(str(item))
        return result

    async def remove(self, key: str, item: str, *, count: int = 0) -> int:
        """Remove queued items matching the given value."""
        try:
            return int(await self._client.lrem(key, count, item))
        except RedisError as exc:
            if self._fail_open:
                return 0
            raise RedisQueueError("Redis queue remove failed") from exc

    async def depth(self, key: str) -> int:
        """Return the current queue depth."""
        try:
            return int(await self._client.llen(key))
        except RedisError as exc:
            if self._fail_open:
                return 0
            raise RedisQueueError("Redis queue depth failed") from exc


class QueueMembershipManager:
    """Track whether a logical queue item is active, queued, or running."""

    def __init__(self, manager: RedisManager, *, fail_open: bool = True) -> None:
        """Initialize the queue membership manager."""
        self._client = manager.client
        self._codec = JsonCodec()
        self._fail_open = fail_open

    async def mark_enqueued_if_idle(
        self,
        key: str,
        *,
        index_key: str,
        item_id: str,
        queue_name: str,
        owner_id: str | None = None,
        metadata: dict[str, Any] | None = None,
    ) -> bool:
        """Mark an item as queued only when no active membership exists."""
        payload = self._encode_record(
            QueueMembershipRecord(
                item_id=item_id,
                state="queued",
                queue_name=queue_name,
                owner_id=owner_id,
                metadata=metadata,
            )
        )
        try:
            return bool(
                await self._client.eval(
                    _MARK_ENQUEUED_SCRIPT,
                    2,
                    key,
                    index_key,
                    payload,
                    item_id,
                )
            )
        except RedisError as exc:
            if self._fail_open:
                return False
            raise RedisQueueError("Redis membership enqueue failed") from exc

    async def mark_running_if_queued(
        self,
        key: str,
        *,
        index_key: str,
        item_id: str,
        queue_name: str,
        owner_id: str,
        metadata: dict[str, Any] | None = None,
    ) -> bool:
        """Transition queued membership to running when the current state matches."""
        current = await self.get_membership(key)
        if (
            current is None
            or current.state != "queued"
            or current.queue_name != queue_name
        ):
            return False

        current_payload = self._encode_record(current)
        next_payload = self._encode_record(
            QueueMembershipRecord(
                item_id=item_id,
                state="running",
                queue_name=queue_name,
                owner_id=owner_id,
                metadata=metadata,
            )
        )
        try:
            return bool(
                await self._client.eval(
                    _MARK_RUNNING_SCRIPT,
                    2,
                    key,
                    index_key,
                    current_payload,
                    next_payload,
                    item_id,
                )
            )
        except RedisError as exc:
            if self._fail_open:
                return False
            raise RedisQueueError("Redis membership running transition failed") from exc

    async def mark_idle_if_running(
        self,
        key: str,
        *,
        index_key: str,
        item_id: str,
        owner_id: str | None = None,
    ) -> bool:
        """Clear membership only when it currently reflects running ownership."""
        current = await self.get_membership(key)
        if current is None or current.state != "running":
            return False
        if owner_id is not None and current.owner_id != owner_id:
            return False

        current_payload = self._encode_record(current)
        try:
            return bool(
                await self._client.eval(
                    _CLEAR_MEMBERSHIP_SCRIPT,
                    2,
                    key,
                    index_key,
                    current_payload,
                    item_id,
                )
            )
        except RedisError as exc:
            if self._fail_open:
                return False
            raise RedisQueueError("Redis membership clear failed") from exc

    async def clear_membership(self, key: str, *, index_key: str, item_id: str) -> bool:
        """Unconditionally clear active membership for an item."""
        try:
            await self._client.delete(key)
            await self._client.srem(index_key, item_id)
            return True
        except RedisError as exc:
            if self._fail_open:
                return False
            raise RedisQueueError("Redis membership force-clear failed") from exc

    async def clear_membership_if_matches(
        self,
        key: str,
        *,
        index_key: str,
        item_id: str,
        expected: QueueMembershipRecord,
    ) -> bool:
        """Clear membership only when the exact expected record still exists."""
        expected_payload = self._encode_record(expected)
        try:
            return bool(
                await self._client.eval(
                    _CLEAR_MEMBERSHIP_IF_MATCHES_SCRIPT,
                    2,
                    key,
                    index_key,
                    expected_payload,
                    item_id,
                )
            )
        except RedisError as exc:
            if self._fail_open:
                return False
            raise RedisQueueError("Redis membership compare-clear failed") from exc

    async def get_membership(self, key: str) -> QueueMembershipRecord | None:
        """Return the current active membership record for an item."""
        try:
            raw = await self._client.get(key)
        except RedisError as exc:
            if self._fail_open:
                return None
            raise RedisQueueError("Redis membership read failed") from exc

        if raw is None:
            return None
        if isinstance(raw, str):
            raw = raw.encode("utf-8")
        decoded = self._codec.loads(raw)
        return QueueMembershipRecord(
            item_id=str(decoded["item_id"]),
            state=decoded["state"],
            queue_name=decoded.get("queue_name"),
            owner_id=decoded.get("owner_id"),
            metadata=decoded.get("metadata"),
        )

    async def list_active_ids(self, index_key: str) -> list[str]:
        """List item identifiers that currently have active membership."""
        try:
            members = await self._client.smembers(index_key)
        except RedisError as exc:
            if self._fail_open:
                return []
            raise RedisQueueError("Redis membership index read failed") from exc

        result: list[str] = []
        for member in members:
            if isinstance(member, bytes):
                result.append(member.decode("utf-8"))
            else:
                result.append(str(member))
        return sorted(result)

    def _encode_record(self, record: QueueMembershipRecord) -> bytes:
        return self._codec.dumps(
            {
                "item_id": record.item_id,
                "state": record.state,
                "queue_name": record.queue_name,
                "owner_id": record.owner_id,
                "metadata": record.metadata,
            }
        )

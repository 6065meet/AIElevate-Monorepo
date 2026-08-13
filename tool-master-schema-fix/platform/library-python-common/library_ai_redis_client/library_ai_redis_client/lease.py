"""Redis-backed ownership lease primitives for long-running work."""

from __future__ import annotations

from redis.exceptions import RedisError

from library_ai_redis_client.client import RedisManager

# This script must run atomically because a lease heartbeat is validating the
# current owner and extending the TTL. A Python GET followed by EXPIRE would race
# with release/reacquire and could renew a lease that belongs to someone else.
_RENEW_LEASE_SCRIPT = """
-- Extend the lease TTL only when the stored owner still matches the caller.
if redis.call('GET', KEYS[1]) == ARGV[1] then
  return redis.call('EXPIRE', KEYS[1], ARGV[2])
else
  return 0
end
"""

# This script must run atomically because release needs an ownership check and
# the delete in one step. A Python GET followed by DEL would allow a competing
# owner to acquire the same key in between and have its lease removed.
_RELEASE_LEASE_SCRIPT = """
-- Delete the lease only when the stored owner still matches the caller.
if redis.call('GET', KEYS[1]) == ARGV[1] then
  return redis.call('DEL', KEYS[1])
else
  return 0
end
"""


class RedisLeaseError(Exception):
    """Lease operation failure in fail-closed mode."""


class LeaseManager:
    """Acquire, renew, and release ownership leases in Redis."""

    def __init__(self, manager: RedisManager, *, fail_open: bool = True) -> None:
        """Initialize the lease manager."""
        self._manager = manager
        self._client = manager.client
        self._fail_open = fail_open

    async def acquire(self, key: str, owner_id: str, ttl_s: int) -> bool:
        """Acquire a lease when one is not already held."""
        if ttl_s <= 0:
            raise ValueError("ttl_s must be > 0")

        try:
            return bool(await self._client.set(key, owner_id, nx=True, ex=ttl_s))
        except RedisError as exc:
            if self._fail_open:
                return False
            raise RedisLeaseError("Redis lease acquire failed") from exc

    async def renew(self, key: str, owner_id: str, ttl_s: int) -> bool:
        """Renew a lease only when ownership still matches."""
        if ttl_s <= 0:
            raise ValueError("ttl_s must be > 0")

        try:
            return bool(
                await self._client.eval(
                    _RENEW_LEASE_SCRIPT,
                    1,
                    key,
                    owner_id,
                    ttl_s,
                )
            )
        except RedisError as exc:
            if self._fail_open:
                return False
            raise RedisLeaseError("Redis lease renew failed") from exc

    async def release(self, key: str, owner_id: str) -> bool:
        """Release a lease only when ownership still matches."""
        try:
            return bool(
                await self._client.eval(
                    _RELEASE_LEASE_SCRIPT,
                    1,
                    key,
                    owner_id,
                )
            )
        except RedisError as exc:
            if self._fail_open:
                return False
            raise RedisLeaseError("Redis lease release failed") from exc

    async def get_owner(self, key: str) -> str | None:
        """Read the current lease owner if one exists."""
        try:
            owner = await self._client.get(key)
        except RedisError as exc:
            if self._fail_open:
                return None
            raise RedisLeaseError("Redis lease read failed") from exc

        if owner is None:
            return None
        if isinstance(owner, bytes):
            return owner.decode("utf-8")
        return str(owner)

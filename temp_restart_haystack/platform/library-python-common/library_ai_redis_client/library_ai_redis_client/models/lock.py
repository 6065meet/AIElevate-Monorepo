"""Lock model objects and async lock-handle behavior."""

from __future__ import annotations

from dataclasses import dataclass
from typing import TYPE_CHECKING, Any

from redis.exceptions import RedisError

if TYPE_CHECKING:
    from library_ai_redis_client.client import RedisManager


_RELEASE_LOCK_SCRIPT = """
if redis.call('GET', KEYS[1]) == ARGV[1] then
  return redis.call('DEL', KEYS[1])
else
  return 0
end
"""


class RedisLockError(Exception):
    """Lock operation failure in fail-closed mode."""


@dataclass(frozen=True, slots=True)
class LockSettings:
    """Settings for lock acquisition and failure behavior.

    Attributes:
        default_ttl_s: Default lock TTL when not passed to `acquire`.
        fail_open: Whether Redis errors should return graceful failure values.
        key_suffix: Suffix appended to lock keys.

    """

    default_ttl_s: int = 30
    fail_open: bool = True
    key_suffix: str = ":_lock"


@dataclass(slots=True)
class LockHandle:
    """Represents an acquired async Redis lock.

    The handle tracks lock ownership token and provides safe async release using
    a token-check Lua script.

    Attributes:
        key: Fully qualified lock key.
        token: Unique ownership token written at acquire time.
        ttl_s: Lock TTL used at acquire time.
        manager: Redis manager that provides async client access.
        fail_open: Whether Redis errors should return False on release.

    """

    key: str
    token: str
    ttl_s: int
    manager: RedisManager
    fail_open: bool = True

    async def release(self) -> bool:
        """Release the lock only when ownership token matches.

        Returns:
            bool: True when a lock key was deleted, otherwise False.

        Raises:
            RedisLockError: If Redis fails and `fail_open` is False.

        """
        try:
            result = await self.manager.client.eval(
                _RELEASE_LOCK_SCRIPT,
                1,
                self.key,
                self.token,
            )
            return bool(result)
        except RedisError as exc:
            if self.fail_open:
                return False
            raise RedisLockError("Redis lock release failed") from exc

    async def __aenter__(self) -> LockHandle:
        """Return the handle for async context-manager usage.

        Returns:
            LockHandle: This lock handle.

        """
        return self

    async def __aexit__(
        self,
        exc_type: type[BaseException] | None,
        exc: BaseException | None,
        tb: Any,
    ) -> None:
        """Release the lock when leaving an async context-manager block.

        Args:
            exc_type: Raised exception type, if any.
            exc: Raised exception instance, if any.
            tb: Traceback object for raised exception, if any.

        """
        await self.release()

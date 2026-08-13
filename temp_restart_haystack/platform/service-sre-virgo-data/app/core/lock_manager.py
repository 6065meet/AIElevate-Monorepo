"""Advisory lock manager for distributed job coordination via PostgreSQL.

Maintains session-level PostgreSQL advisory locks on behalf of callers
(e.g. service-sre-virgo-api background jobs). Each acquired lock is backed
by a dedicated asyncpg connection; the lock persists until the connection is
explicitly released or the process exits.
"""

import asyncpg
from library_ai_logging.logging_config import setup_logging

from app.core.config import settings

logger = setup_logging(settings.service_name)


class AdvisoryLockManager:
    """Manages session-level PostgreSQL advisory locks.

    Keeps one raw asyncpg connection per acquired lock so the session-level
    lock cannot be released by an unrelated connection closing.
    """

    def __init__(self) -> None:
        """Initialise an empty lock manager with no held connections."""
        self._connections: dict[int, asyncpg.Connection] = {}

    async def try_acquire(self, lock_id: int) -> bool:
        """Attempt to acquire advisory lock *lock_id* non-blocking.

        Opens a dedicated asyncpg connection and calls
        ``pg_try_advisory_lock``.  If the lock is already held by another
        session, the connection is immediately closed and False is returned.

        Args:
            lock_id: Integer advisory lock identifier.

        Returns:
            True if the lock was acquired, False if already held.

        """
        conn: asyncpg.Connection = await asyncpg.connect(settings.sync_database_url)
        acquired: bool = await conn.fetchval("SELECT pg_try_advisory_lock($1)", lock_id)
        if acquired:
            self._connections[lock_id] = conn
            logger.debug("Advisory lock acquired", lock_id=lock_id)
            return True

        await conn.close()
        logger.debug("Advisory lock not acquired — already held", lock_id=lock_id)
        return False

    async def release(self, lock_id: int) -> bool:
        """Release a previously acquired advisory lock.

        Explicitly unlocks before closing so the release is immediate rather
        than deferred to garbage-collection.

        Args:
            lock_id: Integer advisory lock identifier.

        Returns:
            True if the lock was held and released, False if not held.

        """
        conn = self._connections.pop(lock_id, None)
        if conn is None:
            logger.warning(
                "Advisory lock release requested but not held by this manager",
                lock_id=lock_id,
            )
            return False

        try:
            await conn.fetchval("SELECT pg_advisory_unlock($1)", lock_id)
        finally:
            await conn.close()

        logger.debug("Advisory lock released", lock_id=lock_id)
        return True

    async def cleanup(self) -> None:
        """Release all held locks and close connections.

        Called during application shutdown to ensure no orphaned locks remain.
        """
        for lock_id in list(self._connections):
            await self.release(lock_id)
        logger.info("Advisory lock manager cleanup complete")


lock_manager = AdvisoryLockManager()

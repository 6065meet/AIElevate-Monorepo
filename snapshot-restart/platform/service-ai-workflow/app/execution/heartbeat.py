"""Heartbeat mechanism for renewing ownership leases during pipeline execution.

Provides a background task that periodically renews ownership leases to prevent
timeout during long-running pipeline executions.
"""

import asyncio
import contextlib
from typing import Any

import anyio
from library_ai_logging.logging_config import setup_logging
from prometheus_client import Counter

from app.core.config import settings
from app.execution.interrupt_controller import InterruptController

logger = setup_logging()

# Prometheus metrics for heartbeat failures
HEARTBEAT_FAILURES = Counter(
    "workflow_heartbeat_failures_total",
    "Total heartbeat renewal failures",
)


class OwnershipHeartbeat:
    """Background heartbeat for renewing execution ownership leases.

    Runs a periodic task that renews the ownership lease to prevent timeout
    during long-running pipeline executions. Automatically stops when the
    execution completes or an interrupt is detected.

    Usage:
        heartbeat = OwnershipHeartbeat(
            controller=interrupt_controller,
            execution_id="exec-123",
            interval=15,  # Renew every 15 seconds
            lease_ttl=60  # Set 60-second TTL on each renewal
        )
        async with heartbeat:
            # Long-running pipeline execution
            result = await pipeline.run_async(...)

    """

    def __init__(
        self,
        controller: InterruptController,
        execution_id: str,
        owner_id: str | None = None,
        interval: float | None = None,
        lease_ttl: int | None = None,
    ) -> None:
        """Initialize the ownership heartbeat.

        Args:
            controller: InterruptController for renewing ownership.
            execution_id: Execution ID for the ownership lease.
            owner_id: Owner identifier for conflict detection (optional).
            interval: Heartbeat interval in seconds.
                Defaults to settings.INTERRUPT_HEARTBEAT_INTERVAL.
            lease_ttl: TTL in seconds for each lease renewal.
                Uses controller default if not provided.

        """
        self._controller = controller
        self._execution_id = execution_id
        self._owner_id = owner_id
        self._interval = interval or settings.INTERRUPT_HEARTBEAT_INTERVAL
        self._lease_ttl = lease_ttl
        self._task: asyncio.Task[Any] | None = None
        self._stop_event = asyncio.Event()

    async def _heartbeat_loop(self) -> None:
        """Background loop that renews ownership lease periodically."""
        logger.info(
            f"Starting ownership heartbeat for execution {self._execution_id}",
            extra={
                "execution_id": self._execution_id,
                "interval": self._interval,
                "lease_ttl": self._lease_ttl,
            },
        )

        renewal_count = 0
        while not self._stop_event.is_set():
            try:
                # Wait for interval or until stop event
                await asyncio.wait_for(self._stop_event.wait(), timeout=self._interval)
                # Stop event was set, exit loop
                break
            except asyncio.TimeoutError:
                # Timeout reached, time to renew
                pass

            # Renew ownership lease (offload blocking I/O to threadpool)
            try:
                renewed = await anyio.to_thread.run_sync(
                    self._controller.renew_ownership,
                    self._execution_id,
                    self._owner_id,
                    self._lease_ttl,
                )
                renewal_count += 1

                if renewed:
                    logger.debug(
                        f"Renewed ownership lease for execution {self._execution_id}",
                        extra={
                            "execution_id": self._execution_id,
                            "renewal_count": renewal_count,
                        },
                    )
                else:
                    HEARTBEAT_FAILURES.inc()
                    logger.warning(
                        f"Failed to renew ownership lease for execution "
                        f"{self._execution_id} - lease may have expired "
                        f"or been released",
                        extra={
                            "execution_id": self._execution_id,
                            "renewal_count": renewal_count,
                        },
                    )
                    # Continue trying in case lease can be reacquired
            except Exception as e:
                HEARTBEAT_FAILURES.inc()
                logger.error(
                    f"Error renewing ownership lease: {e}",
                    extra={
                        "execution_id": self._execution_id,
                        "renewal_count": renewal_count,
                    },
                )

        logger.info(
            f"Stopped ownership heartbeat for execution {self._execution_id}",
            extra={
                "execution_id": self._execution_id,
                "total_renewals": renewal_count,
            },
        )

    async def start(self) -> None:
        """Start the heartbeat background task."""
        if self._task is not None:
            logger.warning(
                "Heartbeat already started",
                extra={"execution_id": self._execution_id},
            )
            return

        self._stop_event.clear()
        self._task = asyncio.create_task(self._heartbeat_loop())

    async def stop(self) -> None:
        """Stop the heartbeat background task."""
        if self._task is None:
            return

        # Signal the heartbeat loop to stop
        self._stop_event.set()

        # Wait for the task to complete with timeout
        try:
            await asyncio.wait_for(self._task, timeout=5.0)
        except asyncio.TimeoutError:
            logger.warning(
                "Heartbeat task did not stop within timeout, cancelling",
                extra={"execution_id": self._execution_id},
            )
            self._task.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await self._task

        self._task = None

    async def __aenter__(self) -> "OwnershipHeartbeat":
        """Enter async context manager - start heartbeat."""
        await self.start()
        return self

    async def __aexit__(self, *args: Any) -> None:
        """Exit async context manager - stop heartbeat."""
        await self.stop()

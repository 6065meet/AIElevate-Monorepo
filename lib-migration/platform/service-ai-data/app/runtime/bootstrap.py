"""Bootstrap runtime controller.

Coordinates (re)running the StartupManager against an already-configured
Elasticsearch client. This controller only handles the *bootstrap phase* (indices,
mappings, seeding). Connection selection/apply is handled elsewhere (main.py).

Behavior:
- Only one run may be active at a time. Concurrent run() calls are ignored.
- On success: marks complete (gates open).
- On failure: logs the error and leaves 'complete' UNSET (gates stay closed).
"""

import asyncio
from collections.abc import Callable
from typing import TYPE_CHECKING

from library_ai_logging.logging_config import setup_logging

if TYPE_CHECKING:
    # Imported only for type checking to avoid import cycles at runtime
    from app.managers.startup_manager import StartupManager

logger = setup_logging("service-ai-data")


class BootstrapController:
    """Re-runnable controller for data bootstrap lifecycle."""

    def __init__(self) -> None:
        """Initialize controller state."""
        self._complete = asyncio.Event()
        self._running = False
        self._lock = asyncio.Lock()
        self._task: asyncio.Task | None = None

    def is_complete(self) -> bool:
        """Return True if the most recent bootstrap completed successfully."""
        return self._complete.is_set()

    async def wait_complete(self) -> None:
        """Await bootstrap completion."""
        await self._complete.wait()

    async def run(self, factory: Callable[[], "StartupManager"]) -> None:
        """Start a bootstrap run if none is running.

        Args:
            factory: A callable that returns a StartupManager instance
                     (already constructed with ElasticService).

        Notes:
            - If a run is already in progress, this call is a no-op.
            - Success sets 'complete'; failure leaves it unset.

        """
        async with self._lock:
            if self._running:
                logger.info("Bootstrap already running; ignoring run() request")
                return

            # Reset state for a fresh run
            self._running = True
            self._complete.clear()

            async def _do() -> None:
                try:
                    sm = factory()
                    logger.debug("BootstrapController: invoking StartupManager.run()")
                    await sm.run()
                except Exception as exc:  # noqa: BLE001 - we want to log any failure
                    logger.error(f"Bootstrap failed: {exc}", exc_info=True)
                    # Intentionally do NOT set _complete here (gate remains closed)
                else:
                    self._complete.set()
                    logger.info("Bootstrap completed successfully")
                finally:
                    self._running = False
                    self._task = None

            self._task = asyncio.create_task(_do())


bootstrap = BootstrapController()

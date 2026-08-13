"""Continuous capacity-filler runtime for denied-claims ready queue dispatch."""

from __future__ import annotations

import asyncio
import contextlib

from library_ai_logging.logging_config import setup_logging

from app.core.config import settings
from app.queue.background_tasks import BackgroundTaskRegistry
from app.queue.models import QueueExecutionItem

logger = setup_logging(__name__)


class ReadyQueueDispatcherRuntime:
    """Continuously fill newly available denied-claims workflow capacity."""

    def __init__(self, executor_service, *, controls) -> None:
        """Initialize the ready-queue dispatcher around one executor service."""
        self._service = executor_service
        self._controls = controls
        self._registry = BackgroundTaskRegistry()
        self._loop_task: asyncio.Task[None] | None = None
        self._stop_event = asyncio.Event()

    @property
    def registry(self) -> BackgroundTaskRegistry:
        """Return the active background task registry."""
        return self._registry

    @property
    def is_running(self) -> bool:
        """Return whether the dispatcher poll loop is currently active."""
        return self._loop_task is not None and not self._loop_task.done()

    async def start(self) -> None:
        """Start the continuous capacity-filler loop when enabled."""
        if self._loop_task is not None or not settings.EXECUTOR_WORKER_ENABLED:
            logger.info(
                "Ready queue dispatcher start skipped: already_started=%s "
                "worker_enabled=%s",
                self._loop_task is not None,
                settings.EXECUTOR_WORKER_ENABLED,
            )
            return
        self._stop_event.clear()
        self._registry.start()
        self._loop_task = asyncio.create_task(self._poll_loop())
        logger.info("Ready queue dispatcher started")

    async def stop(self) -> None:
        """Stop the dispatcher loop and drain active dispatch tasks."""
        if self._loop_task is None:
            logger.info("Ready queue dispatcher stop skipped: not running")
            return
        self._registry.stop_accepting()
        self._stop_event.set()
        self._loop_task.cancel()
        with contextlib.suppress(asyncio.CancelledError):
            await self._loop_task
        self._loop_task = None
        await self._registry.drain(timeout_s=10.0)
        logger.info("Ready queue dispatcher stopped")

    async def _poll_loop(self) -> None:
        while not self._stop_event.is_set():
            if not await self._controls.dispatch_enabled():
                await asyncio.sleep(settings.EXECUTOR_QUEUE_POLL_INTERVAL_SECONDS)
                continue
            available_slots = await self._service.available_dispatch_slots()
            local_inflight = self._registry.active_count()
            if local_inflight >= await self._controls.max_concurrent():
                await asyncio.sleep(settings.EXECUTOR_QUEUE_POLL_INTERVAL_SECONDS)
                continue
            if available_slots <= local_inflight:
                await asyncio.sleep(settings.EXECUTOR_QUEUE_POLL_INTERVAL_SECONDS)
                continue

            item = await self._service.dequeue_next_ready()
            if item is None:
                await asyncio.sleep(settings.EXECUTOR_QUEUE_POLL_INTERVAL_SECONDS)
                continue

            logger.info(
                "[org_id:%s] Starting ready-queue dispatch task "
                "(queue_class=%s, owner_id=%s)",
                item.org_id,
                item.queue_class,
                item.owner_id,
            )
            self._registry.create(item.owner_id, self._run_item(item))

    async def _run_item(self, item: QueueExecutionItem) -> None:
        heartbeat_task = asyncio.create_task(self._heartbeat(item))
        try:
            await self._service.dispatch_queue_item(item)
        except Exception as exc:  # noqa: BLE001
            logger.error(
                "[org_id:%s] Ready queue dispatch failed: %s",
                item.org_id,
                exc,
            )
            raise
        finally:
            heartbeat_task.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await heartbeat_task

    async def _heartbeat(self, item: QueueExecutionItem) -> None:
        while True:
            await asyncio.sleep(settings.EXECUTOR_HEARTBEAT_INTERVAL_SECONDS)
            renewed = await self._service.renew_lease(item.org_id, item.owner_id)
            if not renewed:
                logger.warning(
                    "[org_id:%s] Failed to renew ready-queue lease for owner %s",
                    item.org_id,
                    item.owner_id,
                )

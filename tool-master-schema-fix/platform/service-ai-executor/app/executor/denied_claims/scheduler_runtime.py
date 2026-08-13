"""APScheduler runtime for denied-claims eligibility sweeps."""

from __future__ import annotations

from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.interval import IntervalTrigger
from library_ai_logging.logging_config import setup_logging

from app.core.config import settings

logger = setup_logging(__name__)


class DeniedClaimsSchedulerRuntime:
    """Own the APScheduler job that kicks off denied-claims eligibility sweeps."""

    def __init__(self, executor_service, *, controls) -> None:
        """Initialize the scheduler runtime around one denied-claims service."""
        self._executor_service = executor_service
        self._controls = controls
        self._scheduler: AsyncIOScheduler | None = None

    @property
    def is_running(self) -> bool:
        """Return whether the APScheduler runtime is currently active."""
        return self._scheduler is not None and self._scheduler.running

    async def start(self) -> None:
        """Start the scheduler and register the denied-claims enqueue sweep job."""
        if self._scheduler is not None or not settings.EXECUTOR_SCHEDULER_ENABLED:
            logger.info(
                "Denied-claims scheduler start skipped: already_started=%s "
                "globally_enabled=%s",
                self._scheduler is not None,
                settings.EXECUTOR_SCHEDULER_ENABLED,
            )
            return

        interval_minutes = await self._controls.sweep_interval_minutes()
        scheduler = AsyncIOScheduler()
        scheduler.add_job(
            self._run_sweep,
            trigger=IntervalTrigger(
                minutes=interval_minutes,
            ),
            id="executor-enqueue-sweep",
            max_instances=1,
            coalesce=True,
            misfire_grace_time=settings.EXECUTOR_SWEEP_MISFIRE_GRACE_SECONDS,
        )
        scheduler.start()
        self._scheduler = scheduler
        logger.info(
            "Denied-claims scheduler started: interval_minutes=%s",
            interval_minutes,
        )

    async def stop(self) -> None:
        """Stop the scheduler if it is running."""
        if self._scheduler is None:
            logger.info("Denied-claims scheduler stop skipped: not running")
            return
        self._scheduler.shutdown(wait=False)
        self._scheduler = None
        logger.info("Denied-claims scheduler stopped")

    async def refresh_schedule(self) -> None:
        """Apply the current shared sweep cadence to the running scheduler job."""
        if self._scheduler is None:
            logger.info("Denied-claims scheduler refresh skipped: not running")
            return
        interval_minutes = await self._controls.sweep_interval_minutes()
        self._scheduler.reschedule_job(
            "executor-enqueue-sweep",
            trigger=IntervalTrigger(
                minutes=interval_minutes,
            ),
        )
        logger.info(
            "Denied-claims scheduler interval refreshed: interval_minutes=%s",
            interval_minutes,
        )

    async def _run_sweep(self) -> None:
        if not await self._controls.scheduler_enabled():
            logger.info("Skipping scheduled denied-claims sweep because cron is paused")
            return
        logger.info("Starting scheduled denied-claims eligibility sweep")
        result = await self._executor_service.run_enqueue_sweep(
            trigger_source="scheduler"
        )
        logger.info(
            "Scheduled denied-claims eligibility sweep completed: started=%s "
            "enqueued=%s skipped=%s reason=%s",
            result.started,
            result.enqueued,
            result.skipped,
            result.reason,
        )

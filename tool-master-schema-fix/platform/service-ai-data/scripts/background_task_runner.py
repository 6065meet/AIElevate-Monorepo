# scripts/background_task_runner.py

"""Periodic in-process runner for registered tasks in scripts.tasks.

Intended to be started from the FastAPI app and run alongside it in the
same process. Uses asyncio.to_thread(...) so that existing sync tasks
(which may call asyncio.run internally) work unchanged.
"""

import asyncio
import importlib
import json
import os
import pkgutil
import sys
import time
import traceback

from library_ai_logging.logging_config import setup_logging

from app.core.config import settings
from app.core.locks import BootstrapLockNotAcquired, RedisBootstrapLock

logger = setup_logging()

# Ensure repo root is importable (same trick as task_runner.py)
REPO_ROOT = os.path.dirname(os.path.dirname(__file__))
if REPO_ROOT not in sys.path:
    sys.path.insert(0, REPO_ROOT)


def _import_all_tasks() -> None:
    """Import every module in scripts.tasks so the @task decorator runs."""
    import scripts.tasks as pkg

    for mod in pkgutil.iter_modules(pkg.__path__, pkg.__name__ + "."):
        importlib.import_module(mod.name)


class PeriodicTaskRunner:
    """Run selected tasks from scripts.tasks on a fixed interval."""

    def __init__(self, interval_s: int, task_names: set[str] | None = None):
        """Initialize the periodic task runner.

        :param interval_s: Seconds between runs.
        :param task_names: If provided, limit to this set of task names.
                           If None, run all registered tasks.
        """
        self._interval_s = interval_s
        self._task_names = task_names
        self._task: asyncio.Task | None = None
        self._stopped = False

    def start(self) -> None:
        """Schedule the background loop on the current running event loop."""
        if self._task is not None and not self._task.done():
            return  # already running

        loop = asyncio.get_running_loop()
        self._stopped = False
        self._task = loop.create_task(self._loop())
        logger.info(
            json.dumps(
                {
                    "event": "background_tasks.started",
                    "interval_s": self._interval_s,
                    "tasks": sorted(self._task_names) if self._task_names else "ALL",
                }
            )
        )

    async def stop(self) -> None:
        """Cancel the background loop and wait for it to finish."""
        self._stopped = True
        if self._task is None:
            return

        self._task.cancel()
        try:
            await asyncio.wait_for(self._task, timeout=10)
        except asyncio.TimeoutError:
            logger.error(
                json.dumps(
                    {
                        "event": "background_tasks.stop_timeout",
                        "timeout_s": 10,
                    }
                )
            )
        except asyncio.CancelledError:  # pragma: no cover - standard cancellation
            pass
        finally:
            self._task = None
            logger.info(json.dumps({"event": "background_tasks.stopped"}))

    async def _loop(self) -> None:
        """Periodic loop: run tasks, then sleep, until stopped.

        Uses a distributed Redis lock so only one process runs the periodic
        task cycle at a time across the deployment.
        """
        while not self._stopped:
            try:
                async with RedisBootstrapLock(
                    "background_tasks_cycle",
                    ttl_s=settings.TASK_RUNNER_LOCK_TTL_S,
                    heartbeat_interval_s=settings.TASK_RUNNER_LOCK_HEARTBEAT_INTERVAL_S,
                    wait_s=0,
                ):
                    await self.run_once()
            except BootstrapLockNotAcquired:
                logger.debug(
                    json.dumps({"event": "background_tasks.lock_held_elsewhere"})
                )
            await asyncio.sleep(self._interval_s)

    async def run_once(self) -> None:
        """Run the selected tasks exactly once, sequentially."""
        _import_all_tasks()
        from scripts.tasks import get_all_tasks

        tasks = get_all_tasks()
        if not tasks:
            logger.warning('{"event":"background_tasks.none_found"}')
            return

        if self._task_names is not None:
            tasks = {k: v for k, v in tasks.items() if k in self._task_names}

        names = sorted(tasks.keys())
        if not names:
            logger.warning('{"event":"background_tasks.none_selected"}')
            return

        logger.info(json.dumps({"event": "background_tasks.selected", "tasks": names}))

        for name in names:
            fn = tasks[name]
            logger.info(json.dumps({"event": "background_task.start", "task": name}))
            start = time.time()
            try:
                # Run the task in a thread so sync tasks that call asyncio.run()
                # work even though we're inside an event loop.
                if asyncio.iscoroutinefunction(fn):
                    await fn()  # run async tasks properly inside the event loop
                else:
                    await asyncio.to_thread(fn)  # run sync tasks inside thread

                elapsed = round(time.time() - start, 3)
                logger.info(
                    json.dumps(
                        {
                            "event": "background_task.done",
                            "task": name,
                            "elapsed_s": elapsed,
                        }
                    )
                )
            except Exception as e:  # pragma: no cover - defensive logging
                logger.error(
                    json.dumps(
                        {
                            "event": "background_task.error",
                            "task": name,
                            "err": str(e),
                            "trace": traceback.format_exc(),
                        }
                    )
                )


# ---- Simple module-level API for the FastAPI app ----

_runner: PeriodicTaskRunner | None = None


def _parse_bool_env(name: str, default: bool) -> bool:
    raw = os.getenv(name)
    if raw is None:
        return default
    return raw.strip().lower() not in {"0", "false", "no", "off"}


def start_background_task_runner() -> None:
    """Create and start the singleton periodic runner based on env vars.

    Env vars:
      TASK_RUNNER_ENABLED        (default: settings.TASK_RUNNER_ENABLED)
      TASK_RUNNER_INTERVAL_S     (default: settings.TASK_RUNNER_INTERVAL_S)
      TASK_RUNNER_TASKS          (default: settings.TASK_RUNNER_TASKS)
    """
    global _runner

    if not _parse_bool_env("TASK_RUNNER_ENABLED", settings.TASK_RUNNER_ENABLED):
        logger.info('{"event":"background_tasks.disabled"}')
        return

    interval_s = int(
        os.getenv("TASK_RUNNER_INTERVAL_S", str(settings.TASK_RUNNER_INTERVAL_S))
    )

    tasks_env = os.getenv("TASK_RUNNER_TASKS", settings.TASK_RUNNER_TASKS)
    if tasks_env:
        task_names = {t.strip() for t in tasks_env.split(",") if t.strip()}
    else:
        task_names = None  # run all only when explicitly empty

    _runner = PeriodicTaskRunner(interval_s=interval_s, task_names=task_names)
    _runner.start()


async def stop_background_task_runner() -> None:
    """Stop and clear the singleton periodic runner, if any."""
    global _runner
    if _runner is not None:
        await _runner.stop()
        _runner = None

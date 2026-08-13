"""Bootstrap helpers shared by startup and product setup endpoints."""

import subprocess
import sys
from pathlib import Path

from library_ai_logging.logging_config import setup_logging
from library_ai_redis_client.keys import KeyBuilder
from library_ai_redis_client.lock import LockManager

from app.core.bootstrap_state import (
    is_bootstrap_ready,
    mark_bootstrap_ready,
    set_bootstrap_status_complete,
    set_bootstrap_status_error,
    set_bootstrap_status_in_progress,
)

logger = setup_logging("service-ai-relational-data")


async def run_bootstrap_once(
    locks: LockManager | None = None,
    keys: KeyBuilder | None = None,
) -> None:
    """Run Alembic migrations once, optionally under a distributed lock."""
    if locks is None or keys is None:
        await _run_bootstrap_without_lock()
        return

    lock_key = keys.ns("lock", version=1).key("bootstrap")
    handle = await locks.acquire(lock_key, ttl_s=300, blocking=True, wait_s=5.0)

    if handle is None:
        logger.warning(
            "Could not acquire bootstrap lock; another instance may be bootstrapping"
        )
        return

    async with handle:
        if await is_bootstrap_ready():
            logger.info("Bootstrap already completed by another instance, skipping")
            return

        await _run_bootstrap_without_lock()


async def _run_bootstrap_without_lock() -> None:
    """Run Alembic migrations and update bootstrap state."""
    if await is_bootstrap_ready():
        logger.info("Bootstrap already completed, skipping")
        return

    await set_bootstrap_status_in_progress()
    logger.info("Running bootstrap process...")

    try:
        logger.info("Running Alembic migrations...")
        run_alembic_upgrade()
        await set_bootstrap_status_complete()
        await mark_bootstrap_ready()
        logger.info("Bootstrap completed successfully")
    except Exception as exc:
        error_msg = f"{type(exc).__name__}: {exc}"
        await set_bootstrap_status_error(error_msg)
        logger.error("Bootstrap failed: %s", error_msg, exc_info=True)
        raise


def run_alembic_upgrade() -> None:
    """Run Alembic upgrade head synchronously in a subprocess."""
    project_root = Path(__file__).resolve().parent.parent
    alembic_ini_path = project_root / "alembic.ini"

    logger.info("Spawning subprocess for alembic upgrade head from %s", project_root)
    result = subprocess.run(
        [
            sys.executable,
            "-m",
            "alembic",
            "-c",
            str(alembic_ini_path),
            "upgrade",
            "head",
        ],
        capture_output=True,
        text=True,
        cwd=str(project_root),
    )
    if result.returncode != 0:
        logger.error(
            "Alembic upgrade failed:\nSTDOUT: %s\nSTDERR: %s",
            result.stdout,
            result.stderr,
        )
        raise RuntimeError("Alembic migrations failed")
    logger.info("Alembic upgrade completed successfully.\n%s", result.stdout)

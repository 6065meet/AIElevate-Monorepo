"""Background job: expire stuck Deploy2Dev groups.

Runs every 30 seconds. Any group still IN_PROGRESS more than EXPIRY_SECONDS
after its `created_at` timestamp is marked EXPIRED, along with its non-terminal
child deployment rows. Uses an advisory lock so only one Gunicorn worker runs
the cycle in a multi-worker setup.
"""

from __future__ import annotations

import asyncio
from datetime import datetime, timedelta, timezone

from library_ai_logging.logging_config import setup_logging

from app.clients.virgo_data_client import VirgoDataClient
from app.core.config import settings

logger = setup_logging(settings.service_name)

# Advisory lock IDs must be unique per background job to avoid unintended
# cross-job contention. Lock ID 1001 is used by pending_expiry_job; 1002 by
# active_sync_job.
ADVISORY_LOCK_ID = 1003
INTERVAL_SECONDS = 30
EXPIRY_SECONDS = 120  # 2 minutes


_NON_TERMINAL_DEPLOY_STATUSES = {"PENDING", "IN_PROGRESS"}


async def deploy2dev_expiry_job() -> None:
    """Periodic job: mark stuck Deploy2Dev IN_PROGRESS groups as EXPIRED."""
    logger.info("Deploy2Dev expiry job started", interval_seconds=INTERVAL_SECONDS)
    while True:
        try:
            await _run_cycle()
        except asyncio.CancelledError:
            logger.info("Deploy2Dev expiry job cancelled — shutting down")
            raise
        except Exception:
            logger.error("Deploy2Dev expiry cycle error", exc_info=True)
        await asyncio.sleep(INTERVAL_SECONDS)


async def _run_cycle() -> None:
    data_client = VirgoDataClient()
    acquired = await data_client.acquire_advisory_lock(ADVISORY_LOCK_ID)
    if not acquired:
        return
    try:
        await _expire_stuck_groups(data_client)
    finally:
        await data_client.release_advisory_lock(ADVISORY_LOCK_ID)


async def _expire_stuck_groups(data_client: VirgoDataClient) -> None:
    cutoff = (
        datetime.now(timezone.utc) - timedelta(seconds=EXPIRY_SECONDS)
    ).isoformat()
    result = await data_client.list_entities(
        "deploy2dev_deployment_group",
        filters={"status": "eq:IN_PROGRESS", "created_at": f"lt:{cutoff}"},
        page_size=50,
    )
    groups = result.get("items") or []
    if not groups:
        return

    logger.info("Found stuck Deploy2Dev groups eligible for expiry", count=len(groups))
    for group in groups:
        try:
            await _expire_group(data_client, group)
        except Exception:
            logger.error(
                "Failed to expire Deploy2Dev group",
                group_id=group.get("id"),
                exc_info=True,
            )


async def _expire_group(data_client: VirgoDataClient, group: dict) -> None:
    group_id = group["id"]

    await data_client.patch_entity(
        "deploy2dev_deployment_group",
        group_id,
        {
            "status": "EXPIRED",
            "error_message": "Group expired: stuck IN_PROGRESS for >2 minutes",
        },
    )

    children = await data_client.list_entities(
        "deploy2dev_deployment",
        filters={"group_id": f"eq:{group_id}"},
        page_size=200,
    )
    for child in children.get("items") or []:
        if child.get("status") in _NON_TERMINAL_DEPLOY_STATUSES:
            try:
                await data_client.patch_entity(
                    "deploy2dev_deployment",
                    child["id"],
                    {
                        "status": "EXPIRED",
                        "error_message": "Parent group expired",
                    },
                )
            except Exception:
                logger.warning(
                    "Failed to expire child deployment",
                    deployment_id=child.get("id"),
                    exc_info=True,
                )

    logger.info("Deploy2Dev group expired", group_id=group_id)

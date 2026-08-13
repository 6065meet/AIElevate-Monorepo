"""Background job: expire PENDING BTG requests older than 24 hours.

Runs every 15 minutes. Uses an advisory lock (ID 1001) via the virgo-data
locks API so only one Gunicorn worker executes the expiry cycle per interval
in a multi-worker setup.
"""

import asyncio
from datetime import datetime, timedelta, timezone

from library_ai_logging.logging_config import setup_logging

from app.clients.virgo_data_client import VirgoDataClient
from app.core.config import settings
from app.services.slack_service import slack_service

logger = setup_logging(settings.service_name)

ADVISORY_LOCK_ID = 1001
INTERVAL_SECONDS = 900  # 15 minutes
EXPIRY_HOURS = 24


async def pending_expiry_job() -> None:
    """Periodic job: expire PENDING BTG requests older than 24 hours."""
    logger.info("Pending expiry job started", interval_seconds=INTERVAL_SECONDS)
    while True:
        try:
            await _run_cycle()
        except asyncio.CancelledError:
            logger.info("Pending expiry job cancelled — shutting down")
            raise  # MUST re-raise for asyncio cleanup
        except Exception:
            logger.error("Pending expiry cycle error", exc_info=True)
        await asyncio.sleep(INTERVAL_SECONDS)


async def _run_cycle() -> None:
    """Run one expiry cycle protected by an advisory lock via virgo-data."""
    data_client = VirgoDataClient()
    acquired = await data_client.acquire_advisory_lock(ADVISORY_LOCK_ID)
    if not acquired:
        logger.debug(
            "Pending expiry lock not acquired, skipping cycle",
            lock_id=ADVISORY_LOCK_ID,
        )
        return

    logger.info(
        "Pending expiry lock acquired, running cycle",
        lock_id=ADVISORY_LOCK_ID,
    )
    try:
        await _expire_pending_requests()
    finally:
        await data_client.release_advisory_lock(ADVISORY_LOCK_ID)


async def _expire_pending_requests() -> None:
    """Find and expire all PENDING BTG requests older than EXPIRY_HOURS."""
    data_client = VirgoDataClient()
    cutoff = (datetime.now(timezone.utc) - timedelta(hours=EXPIRY_HOURS)).isoformat()

    result = await data_client.list_entities(
        "btg_request",
        filters={"status": "eq:PENDING", "created_at": f"lt:{cutoff}"},
        page_size=100,
    )

    requests = result.get("items", [])
    total = result.get("total", len(requests))
    logger.info(
        "Found PENDING requests eligible for expiry",
        count=total,
        cutoff=cutoff,
    )

    for request in requests:
        try:
            await _expire_single_request(data_client, request)
        except Exception:
            logger.error(
                "Failed to expire request",
                request_id=request.get("id"),
                exc_info=True,
            )


async def _expire_single_request(data_client: VirgoDataClient, request: dict) -> None:
    """Expire a single PENDING BTG request and send Slack notification."""
    request_id = request["id"]
    tenant_id = request.get("tenant_id")

    # PATCH status to EXPIRED
    await data_client.patch_entity(
        "btg_request",
        request_id,
        {"status": "EXPIRED"},
    )

    # Create audit log entry
    await data_client.create_entity(
        "btg_audit_log",
        {
            "btg_request_id": request_id,
            "event_type": "EXPIRED",
            "actor_user_id": None,
            "from_state": "PENDING",
            "to_state": "EXPIRED",
            "context": {"reason": "24h timeout exceeded"},
        },
    )

    logger.info(
        "BTG request expired (24h timeout)",
        request_id=request_id,
        tenant_id=tenant_id,
    )

    # Send Slack notification — fire-and-forget, swallow errors
    await _notify_requester_expired(data_client, request)


async def _notify_requester_expired(
    data_client: VirgoDataClient, request: dict
) -> None:
    """Send Slack expiry notification to the requester (best-effort)."""
    request_id = request["id"]
    requester_user_id = request.get("requester_user_id")
    tenant_id = request.get("tenant_id")

    if not requester_user_id:
        logger.debug(
            "No requester_user_id on request, skipping Slack notify",
            request_id=request_id,
        )
        return

    try:
        user = await data_client.get_entity("user", requester_user_id)
        slack_user_id = user.get("slack_user_id")
        tenant = await data_client.get_entity("tenant", tenant_id)
        tenant_name = tenant.get("name", str(tenant_id))

        if not slack_user_id:
            logger.debug(
                "Requester has no slack_user_id, skipping Slack notify",
                request_id=request_id,
                requester_user_id=requester_user_id,
            )
            return

        await slack_service.send_btg_expired(
            requester_slack_id=slack_user_id,
            request_id=request.get("short_id", request_id),
            tenant_name=tenant_name,
            tenant_id=str(tenant_id),
        )
    except Exception:
        logger.warning(
            "Failed to send Slack expiry notification",
            request_id=request_id,
            requester_user_id=requester_user_id,
            exc_info=True,
        )

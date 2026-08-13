"""Background job: poll SRE API for ACTIVE BTG requests and auto-expire ended ones.

Runs every 5 minutes. Uses an advisory lock (ID 1002) via the virgo-data
locks API so only one Gunicorn worker executes the sync cycle per interval
in a multi-worker setup. Transient SRE API poll failures are logged but do
not create audit entries.
"""

import asyncio
from datetime import datetime, timezone

from library_ai_logging.logging_config import setup_logging

from app.clients.sre_api_client import sre_api_client
from app.clients.virgo_data_client import VirgoDataClient
from app.core.config import settings
from app.services.slack_service import slack_service

logger = setup_logging(settings.service_name)

ADVISORY_LOCK_ID = 1002
INTERVAL_SECONDS = 300  # 5 minutes


async def active_sync_job() -> None:
    """Periodic job: poll SRE API for ACTIVE requests and detect auto-expiry."""
    logger.info("Active sync job started", interval_seconds=INTERVAL_SECONDS)
    while True:
        try:
            await _run_cycle()
        except asyncio.CancelledError:
            logger.info("Active sync job cancelled — shutting down")
            raise  # MUST re-raise for asyncio cleanup
        except Exception:
            logger.error("Active sync cycle error", exc_info=True)
        await asyncio.sleep(INTERVAL_SECONDS)


async def _run_cycle() -> None:
    """Run one sync cycle protected by an advisory lock via virgo-data."""
    data_client = VirgoDataClient()
    acquired = await data_client.acquire_advisory_lock(ADVISORY_LOCK_ID)
    if not acquired:
        logger.debug(
            "Active sync lock not acquired, skipping cycle",
            lock_id=ADVISORY_LOCK_ID,
        )
        return

    logger.info(
        "Active sync lock acquired, running cycle",
        lock_id=ADVISORY_LOCK_ID,
    )
    try:
        await _sync_active_requests()
    finally:
        await data_client.release_advisory_lock(ADVISORY_LOCK_ID)


async def _sync_active_requests() -> None:
    """Poll SRE API for all ACTIVE BTG requests and transition auto-expired ones."""
    data_client = VirgoDataClient()
    page_size = 500

    result = await data_client.list_entities(
        "btg_request",
        filters={"status": "eq:ACTIVE"},
        page_size=page_size,
    )

    active_requests = result.get("items", [])
    total = result.get("total", len(active_requests))

    if total > page_size:
        logger.warning(
            "More active requests than page_size, some may be missed",
            total=total,
            page_size=page_size,
        )

    logger.info("Polling SRE API for active requests", count=len(active_requests))

    if not active_requests:
        return

    # Poll all active requests in parallel; capture exceptions per-request
    statuses = await asyncio.gather(
        *[
            sre_api_client.get_access_status(r.get("sre_access_id", ""))
            for r in active_requests
        ],
        return_exceptions=True,
    )

    for request, status in zip(active_requests, statuses, strict=True):
        try:
            await _process_status(data_client, request, status)
        except Exception:
            logger.error(
                "Failed to process active request status",
                request_id=request.get("id"),
                exc_info=True,
            )


async def _process_status(
    data_client: VirgoDataClient,
    request: dict,
    status: str | BaseException,
) -> None:
    """Handle the polled status for a single active request."""
    request_id = request["id"]

    # Transient SRE failures: log only, no audit entry
    if isinstance(status, BaseException):
        logger.warning(
            "SRE poll failed for request",
            request_id=request_id,
            error=str(status),
        )
        return

    status_lower = status.lower() if isinstance(status, str) else ""

    if status_lower in ("expired", "revoked"):
        await _auto_expire_request(data_client, request, status)
    # "active" or unrecognised — no action needed


async def _auto_expire_request(
    data_client: VirgoDataClient, request: dict, sre_status: str
) -> None:
    """Transition an ACTIVE request to AUTO_EXPIRED and notify requester."""
    request_id = request["id"]
    tenant_id = request.get("tenant_id")
    detected_at = datetime.now(timezone.utc).isoformat()

    # PATCH status to AUTO_EXPIRED
    await data_client.patch_entity(
        "btg_request",
        request_id,
        {"status": "AUTO_EXPIRED"},
    )

    # Create audit log entry
    await data_client.create_entity(
        "btg_audit_log",
        {
            "btg_request_id": request_id,
            "event_type": "AUTO_EXPIRED",
            "actor_user_id": None,
            "from_state": "ACTIVE",
            "to_state": "AUTO_EXPIRED",
            "context": {
                "sre_reported_status": sre_status,
                "detected_at": detected_at,
            },
        },
    )

    logger.info(
        "BTG request auto-expired (SRE reported access ended)",
        request_id=request_id,
        tenant_id=tenant_id,
        sre_reported_status=sre_status,
    )

    # Send Slack notification — fire-and-forget, swallow errors
    await _notify_requester_auto_expired(data_client, request)


async def _notify_requester_auto_expired(
    data_client: VirgoDataClient, request: dict
) -> None:
    """Send Slack auto-expiry notification to the requester (best-effort)."""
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

        await slack_service.send_btg_auto_expired(
            requester_slack_id=slack_user_id,
            request_id=request.get("short_id", request_id),
            tenant_name=tenant_name,
            tenant_id=str(tenant_id),
        )
    except Exception:
        logger.warning(
            "Failed to send Slack auto-expiry notification",
            request_id=request_id,
            requester_user_id=requester_user_id,
            exc_info=True,
        )

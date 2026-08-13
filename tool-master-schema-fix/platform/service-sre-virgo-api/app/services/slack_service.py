"""Slack notification service for BTG lifecycle events using slack_sdk."""

from library_ai_logging import setup_logging
from slack_sdk import WebClient
from slack_sdk.errors import SlackApiError

from app.core.config import settings

logger = setup_logging(settings.service_name)


# ---------------------------------------------------------------------------
# Block Kit builder helpers (module-level private functions)
# ---------------------------------------------------------------------------


def _format_duration(minutes: str | int) -> str:
    """Convert a duration in minutes to a human-readable string."""
    try:
        mins = int(minutes)
    except (ValueError, TypeError):
        return str(minutes)
    hours, remaining = divmod(mins, 60)
    if hours and remaining:
        return f"{hours}h {remaining}m"
    if hours:
        return f"{hours} hour{'s' if hours != 1 else ''}"
    return f"{mins} minute{'s' if mins != 1 else ''}"


def _build_submitted_blocks(
    request_id: str,
    tenant_name: str,
    requester_name: str,
    priority: str,
    justification: str,
    deep_link: str,
) -> list[dict]:
    """Build Block Kit blocks for BTG request submitted notification."""
    return [
        {
            "type": "header",
            "text": {"type": "plain_text", "text": "⏳ BTG Request Submitted"},
        },
        {
            "type": "section",
            "fields": [
                {"type": "mrkdwn", "text": f"*Request ID:*\n{request_id}"},
                {"type": "mrkdwn", "text": f"*Tenant:*\n{tenant_name}"},
                {"type": "mrkdwn", "text": f"*Requester:*\n{requester_name}"},
                {"type": "mrkdwn", "text": f"*Priority:*\n{priority}"},
            ],
        },
        {
            "type": "section",
            "text": {"type": "mrkdwn", "text": f"*Justification:*\n{justification}"},
        },
        {"type": "divider"},
        {
            "type": "actions",
            "elements": [
                {
                    "type": "button",
                    "text": {"type": "plain_text", "text": "View in Virgo"},
                    "url": deep_link,
                    "action_id": "view_btg_request",
                }
            ],
        },
    ]


def _build_approved_blocks(
    request_id: str,
    tenant_name: str,
    duration: str,
    deep_link: str,
    close_link: str,
) -> list[dict]:
    """Build Block Kit blocks for BTG request approved notification."""
    return [
        {
            "type": "header",
            "text": {"type": "plain_text", "text": "✅ BTG Request Approved"},
        },
        {
            "type": "section",
            "fields": [
                {"type": "mrkdwn", "text": f"*Request ID:*\n{request_id}"},
                {"type": "mrkdwn", "text": f"*Tenant:*\n{tenant_name}"},
                {
                    "type": "mrkdwn",
                    "text": f"*Duration:*\n{_format_duration(duration)}",
                },
            ],
        },
        {
            "type": "context",
            "elements": [
                {
                    "type": "mrkdwn",
                    "text": (
                        ":warning: Please close your access as soon as you are done."
                    ),
                }
            ],
        },
        {"type": "divider"},
        {
            "type": "actions",
            "elements": [
                {
                    "type": "button",
                    "text": {"type": "plain_text", "text": "View in Virgo"},
                    "url": deep_link,
                    "action_id": "view_btg_approved",
                },
                {
                    "type": "button",
                    "text": {"type": "plain_text", "text": "Close Access"},
                    "url": close_link,
                    "action_id": "close_btg_access",
                    "style": "danger",
                },
            ],
        },
    ]


def _build_declined_blocks(
    request_id: str,
    tenant_name: str,
    deep_link: str,
    reason: str | None = None,
) -> list[dict]:
    """Build Block Kit blocks for BTG request declined notification."""
    blocks: list[dict] = [
        {
            "type": "header",
            "text": {"type": "plain_text", "text": "❌ BTG Request Declined"},
        },
        {
            "type": "section",
            "fields": [
                {"type": "mrkdwn", "text": f"*Request ID:*\n{request_id}"},
                {"type": "mrkdwn", "text": f"*Tenant:*\n{tenant_name}"},
            ],
        },
    ]
    if reason:
        blocks.append(
            {
                "type": "section",
                "text": {"type": "mrkdwn", "text": f"*Reason:*\n{reason}"},
            }
        )
    blocks += [
        {"type": "divider"},
        {
            "type": "actions",
            "elements": [
                {
                    "type": "button",
                    "text": {"type": "plain_text", "text": "View in Virgo"},
                    "url": deep_link,
                    "action_id": "view_btg_declined",
                }
            ],
        },
    ]
    return blocks


def _build_expired_blocks(
    request_id: str,
    tenant_name: str,
    deep_link: str,
) -> list[dict]:
    """Build Block Kit blocks for BTG request expired notification."""
    return [
        {
            "type": "header",
            "text": {"type": "plain_text", "text": "⏰ BTG Request Expired"},
        },
        {
            "type": "section",
            "fields": [
                {"type": "mrkdwn", "text": f"*Request ID:*\n{request_id}"},
                {"type": "mrkdwn", "text": f"*Tenant:*\n{tenant_name}"},
            ],
        },
        {"type": "divider"},
        {
            "type": "actions",
            "elements": [
                {
                    "type": "button",
                    "text": {"type": "plain_text", "text": "View in Virgo"},
                    "url": deep_link,
                    "action_id": "view_btg_expired",
                }
            ],
        },
    ]


def _build_auto_expired_blocks(
    request_id: str,
    tenant_name: str,
    deep_link: str,
) -> list[dict]:
    """Build Block Kit blocks for BTG access auto-expired notification."""
    return [
        {
            "type": "header",
            "text": {"type": "plain_text", "text": "⏰ BTG Access Auto-Expired"},
        },
        {
            "type": "section",
            "fields": [
                {"type": "mrkdwn", "text": f"*Request ID:*\n{request_id}"},
                {"type": "mrkdwn", "text": f"*Tenant:*\n{tenant_name}"},
            ],
        },
        {"type": "divider"},
        {
            "type": "actions",
            "elements": [
                {
                    "type": "button",
                    "text": {"type": "plain_text", "text": "View in Virgo"},
                    "url": deep_link,
                    "action_id": "view_btg_auto_expired",
                }
            ],
        },
    ]


def _build_tenant_creation_blocks(
    tenant_id: str,
    tenant_name: str,
    platform_id: str,
    environment: str,
    tenant_type: str,
    requester_name: str,
    deep_link: str,
) -> list[dict]:
    """Build Block Kit blocks for new tenant creation request notification."""
    return [
        {
            "type": "header",
            "text": {"type": "plain_text", "text": "🏗️ New Tenant Request"},
        },
        {
            "type": "section",
            "fields": [
                {"type": "mrkdwn", "text": f"*Tenant Name:*\n{tenant_name}"},
                {"type": "mrkdwn", "text": f"*Platform ID:*\n{platform_id}"},
                {"type": "mrkdwn", "text": f"*Environment:*\n{environment}"},
                {"type": "mrkdwn", "text": f"*Tenant Type:*\n{tenant_type}"},
                {"type": "mrkdwn", "text": f"*Requested By:*\n{requester_name}"},
            ],
        },
        {"type": "divider"},
        {
            "type": "actions",
            "elements": [
                {
                    "type": "button",
                    "text": {"type": "plain_text", "text": "View in Virgo"},
                    "url": deep_link,
                    "action_id": "view_tenant_creation",
                }
            ],
        },
    ]


def _build_sre_failure_blocks(
    request_id: str,
    tenant_name: str,
    deep_link: str,
) -> list[dict]:
    """Build Block Kit blocks for BTG SRE API failure notification."""
    return [
        {
            "type": "header",
            "text": {"type": "plain_text", "text": "⚠️ BTG SRE API Failure"},
        },
        {
            "type": "section",
            "fields": [
                {"type": "mrkdwn", "text": f"*Request ID:*\n{request_id}"},
                {"type": "mrkdwn", "text": f"*Tenant:*\n{tenant_name}"},
            ],
        },
        {"type": "divider"},
        {
            "type": "actions",
            "elements": [
                {
                    "type": "button",
                    "text": {"type": "plain_text", "text": "View in Virgo"},
                    "url": deep_link,
                    "action_id": "view_btg_sre_failure",
                }
            ],
        },
    ]


# ---------------------------------------------------------------------------
# SlackService
# ---------------------------------------------------------------------------


class SlackService:
    """Service for sending Slack DM notifications for BTG lifecycle events."""

    def __init__(self) -> None:
        """Initialize WebClient using configured Slack bot token."""
        self.client = WebClient(token=settings.slack_bot_token)
        self.enabled = settings.slack_enabled
        self.base_url = settings.client_webapp_redirect_url

    async def send_btg_submitted(
        self,
        manager_slack_ids: list[str],
        request_id: str,
        tenant_name: str,
        requester_name: str,
        priority: str,
        justification: str,
    ) -> bool:
        """Notify all managers via DM when a BTG request is submitted.

        Returns:
            True if all messages sent successfully, False if any failed.

        """
        if not self.enabled:
            return True

        deep_link = f"{self.base_url}/approvals?request={request_id}"
        blocks = _build_submitted_blocks(
            request_id, tenant_name, requester_name, priority, justification, deep_link
        )
        fallback = f"BTG Request Submitted — {tenant_name} (ID: {request_id})"

        all_ok = True
        for slack_user_id in manager_slack_ids:
            try:
                self.client.chat_postMessage(
                    channel=slack_user_id,
                    text=fallback,
                    blocks=blocks,
                )
            except SlackApiError as e:
                logger.error(
                    "Failed to send BTG submitted notification",
                    event_type="btg_submitted",
                    request_id=request_id,
                    slack_user_id=slack_user_id,
                    error=e.response["error"],
                    exc_info=True,
                )
                all_ok = False
            except Exception as e:
                logger.error(
                    "Unexpected error sending BTG submitted notification",
                    event_type="btg_submitted",
                    request_id=request_id,
                    slack_user_id=slack_user_id,
                    error=str(e),
                    exc_info=True,
                )
                all_ok = False

        return all_ok

    async def send_btg_approved(
        self,
        requester_slack_id: str,
        request_id: str,
        tenant_name: str,
        tenant_id: str,
        duration: str,
        btg_request_id: str = "",
    ) -> bool:
        """Notify requester via DM when their BTG request is approved.

        Returns:
            True if message sent successfully, False otherwise.

        """
        if not self.enabled:
            return True

        deep_link = f"{self.base_url}/tenants/show/{tenant_id}/tools/btg"
        close_link = (
            f"{self.base_url}/tenants/show/{tenant_id}/tools/btg"
            f"?request={btg_request_id}&action=close"
            if btg_request_id
            else deep_link
        )
        blocks = _build_approved_blocks(
            request_id, tenant_name, duration, deep_link, close_link
        )
        fallback = f"BTG Request Approved — {tenant_name} (ID: {request_id})"

        try:
            self.client.chat_postMessage(
                channel=requester_slack_id,
                text=fallback,
                blocks=blocks,
            )
            return True
        except SlackApiError as e:
            logger.error(
                "Failed to send BTG approved notification",
                event_type="btg_approved",
                request_id=request_id,
                slack_user_id=requester_slack_id,
                error=e.response["error"],
                exc_info=True,
            )
            return False
        except Exception as e:
            logger.error(
                "Unexpected error sending BTG approved notification",
                event_type="btg_approved",
                request_id=request_id,
                slack_user_id=requester_slack_id,
                error=str(e),
                exc_info=True,
            )
            return False

    async def send_btg_declined(
        self,
        requester_slack_id: str,
        request_id: str,
        tenant_name: str,
        tenant_id: str,
        reason: str | None = None,
    ) -> bool:
        """Notify requester via DM when their BTG request is declined.

        Returns:
            True if message sent successfully, False otherwise.

        """
        if not self.enabled:
            return True

        deep_link = f"{self.base_url}/tenants/show/{tenant_id}/tools/btg"
        blocks = _build_declined_blocks(request_id, tenant_name, deep_link, reason)
        fallback = f"BTG Request Declined — {tenant_name} (ID: {request_id})"

        try:
            self.client.chat_postMessage(
                channel=requester_slack_id,
                text=fallback,
                blocks=blocks,
            )
            return True
        except SlackApiError as e:
            logger.error(
                "Failed to send BTG declined notification",
                event_type="btg_declined",
                request_id=request_id,
                slack_user_id=requester_slack_id,
                error=e.response["error"],
                exc_info=True,
            )
            return False
        except Exception as e:
            logger.error(
                "Unexpected error sending BTG declined notification",
                event_type="btg_declined",
                request_id=request_id,
                slack_user_id=requester_slack_id,
                error=str(e),
                exc_info=True,
            )
            return False

    async def send_btg_expired(
        self,
        requester_slack_id: str,
        request_id: str,
        tenant_name: str,
        tenant_id: str,
    ) -> bool:
        """Notify requester via DM when their BTG request expires without action.

        Returns:
            True if message sent successfully, False otherwise.

        """
        if not self.enabled:
            return True

        deep_link = f"{self.base_url}/tenants/show/{tenant_id}/tools/btg"
        blocks = _build_expired_blocks(request_id, tenant_name, deep_link)
        fallback = f"BTG Request Expired — {tenant_name} (ID: {request_id})"

        try:
            self.client.chat_postMessage(
                channel=requester_slack_id,
                text=fallback,
                blocks=blocks,
            )
            return True
        except SlackApiError as e:
            logger.error(
                "Failed to send BTG expired notification",
                event_type="btg_expired",
                request_id=request_id,
                slack_user_id=requester_slack_id,
                error=e.response["error"],
                exc_info=True,
            )
            return False
        except Exception as e:
            logger.error(
                "Unexpected error sending BTG expired notification",
                event_type="btg_expired",
                request_id=request_id,
                slack_user_id=requester_slack_id,
                error=str(e),
                exc_info=True,
            )
            return False

    async def send_btg_auto_expired(
        self,
        requester_slack_id: str,
        request_id: str,
        tenant_name: str,
        tenant_id: str,
    ) -> bool:
        """Notify requester via DM when their approved BTG access is auto-expired.

        Returns:
            True if message sent successfully, False otherwise.

        """
        if not self.enabled:
            return True

        deep_link = f"{self.base_url}/tenants/show/{tenant_id}/tools/btg"
        blocks = _build_auto_expired_blocks(request_id, tenant_name, deep_link)
        fallback = f"BTG Access Auto-Expired — {tenant_name} (ID: {request_id})"

        try:
            self.client.chat_postMessage(
                channel=requester_slack_id,
                text=fallback,
                blocks=blocks,
            )
            return True
        except SlackApiError as e:
            logger.error(
                "Failed to send BTG auto-expired notification",
                event_type="btg_auto_expired",
                request_id=request_id,
                slack_user_id=requester_slack_id,
                error=e.response["error"],
                exc_info=True,
            )
            return False
        except Exception as e:
            logger.error(
                "Unexpected error sending BTG auto-expired notification",
                event_type="btg_auto_expired",
                request_id=request_id,
                slack_user_id=requester_slack_id,
                error=str(e),
                exc_info=True,
            )
            return False

    async def send_btg_sre_failure(
        self,
        requester_slack_id: str,
        manager_slack_ids: list[str],
        request_id: str,
        tenant_name: str,
        tenant_id: str,
    ) -> bool:
        """Notify requester and all managers via DM when SRE API provisioning fails.

        Sends DMs to both the requester and all managers. Continues on individual
        send failures to ensure maximum delivery. Returns False if any send fails.

        Returns:
            True if all messages sent successfully, False if any failed.

        """
        if not self.enabled:
            return True

        requester_deep_link = f"{self.base_url}/tenants/show/{tenant_id}/tools/btg"
        manager_deep_link = f"{self.base_url}/approvals?request={request_id}"
        fallback = f"BTG SRE API Failure — {tenant_name} (ID: {request_id})"

        all_ok = True

        # Notify requester
        requester_blocks = _build_sre_failure_blocks(
            request_id, tenant_name, requester_deep_link
        )
        try:
            self.client.chat_postMessage(
                channel=requester_slack_id,
                text=fallback,
                blocks=requester_blocks,
            )
        except SlackApiError as e:
            logger.error(
                "Failed to send BTG SRE failure notification to requester",
                event_type="btg_sre_failure",
                request_id=request_id,
                slack_user_id=requester_slack_id,
                error=e.response["error"],
                exc_info=True,
            )
            all_ok = False
        except Exception as e:
            logger.error(
                "Unexpected error sending BTG SRE failure notification to requester",
                event_type="btg_sre_failure",
                request_id=request_id,
                slack_user_id=requester_slack_id,
                error=str(e),
                exc_info=True,
            )
            all_ok = False

        # Notify each manager
        manager_blocks = _build_sre_failure_blocks(
            request_id, tenant_name, manager_deep_link
        )
        for slack_user_id in manager_slack_ids:
            try:
                self.client.chat_postMessage(
                    channel=slack_user_id,
                    text=fallback,
                    blocks=manager_blocks,
                )
            except SlackApiError as e:
                logger.error(
                    "Failed to send BTG SRE failure notification to manager",
                    event_type="btg_sre_failure",
                    request_id=request_id,
                    slack_user_id=slack_user_id,
                    error=e.response["error"],
                    exc_info=True,
                )
                all_ok = False
            except Exception as e:
                logger.error(
                    "Unexpected error sending BTG SRE failure notification to manager",
                    event_type="btg_sre_failure",
                    request_id=request_id,
                    slack_user_id=slack_user_id,
                    error=str(e),
                    exc_info=True,
                )
                all_ok = False

        return all_ok

    async def send_tenant_creation_notification(
        self,
        tenant_data: dict,
        requester_name: str,
    ) -> bool:
        """Notify the SRE team channel when a new tenant request is submitted.

        Args:
            tenant_data: Tenant record dict returned by the data service.
            requester_name: Display name of the Virgo user who submitted the request.

        Returns:
            True if the message was sent (or Slack is disabled), False on failure.

        """
        if not self.enabled:
            return True

        tenant_id = tenant_data.get("id", "Unknown")
        tenant_name = tenant_data.get("name", "Unknown")
        platform_id = tenant_data.get("platform_id", "Unknown")
        environment = tenant_data.get("environment", "Unknown")
        tenant_type = tenant_data.get("tenant_type", "Unknown")

        deep_link = f"{self.base_url}/tenants/show/{tenant_id}"
        blocks = _build_tenant_creation_blocks(
            tenant_id,
            tenant_name,
            platform_id,
            environment,
            tenant_type,
            requester_name,
            deep_link,
        )
        fallback = f"New Tenant Request — {tenant_name} ({platform_id} / {environment})"
        channel = settings.sre_team_notify_slack_channel

        try:
            self.client.chat_postMessage(
                channel=channel,
                text=fallback,
                blocks=blocks,
            )
            logger.info(
                "Tenant creation notification sent to Slack",
                tenant_id=tenant_id,
                channel=channel,
            )
            return True
        except SlackApiError as e:
            logger.error(
                "Failed to send tenant creation Slack notification",
                event_type="tenant_creation",
                tenant_id=tenant_id,
                channel=channel,
                error=e.response["error"],
                exc_info=True,
            )
            return False
        except Exception as e:
            logger.error(
                "Unexpected error sending tenant creation Slack notification",
                event_type="tenant_creation",
                tenant_id=tenant_id,
                channel=channel,
                error=str(e),
                exc_info=True,
            )
            return False

    # ------------------------------------------------------------------
    # Deploy2Dev notifications
    # ------------------------------------------------------------------

    def send_deploy2dev_notification(
        self,
        *,
        title: str,
        services: list[str],
        pr_number: str,
        requester: str,
        details: str | None = None,
    ) -> bool:
        """Post a Deploy2Dev orchestration notification to the configured channel.

        Used for terminal-state events: triggered, partial-failure-rolled-back,
        rollback-failed. Best-effort: returns True if Slack is disabled or post
        succeeded, False on failure.
        """
        if not self.enabled:
            return True
        channel = settings.deploy2dev_slack_channel
        services_text = ", ".join(services) if services else "(none)"
        fields = [
            {"type": "mrkdwn", "text": f"*PR:*\n{pr_number}"},
            {"type": "mrkdwn", "text": f"*Requester:*\n{requester}"},
            {"type": "mrkdwn", "text": f"*Services:*\n{services_text}"},
        ]
        blocks: list[dict] = [
            {"type": "header", "text": {"type": "plain_text", "text": title}},
            {"type": "section", "fields": fields},
        ]
        if details:
            blocks.append(
                {
                    "type": "section",
                    "text": {"type": "mrkdwn", "text": f"*Details:*\n{details}"},
                }
            )
        try:
            self.client.chat_postMessage(channel=channel, text=title, blocks=blocks)
            return True
        except SlackApiError as e:
            logger.error(
                "Failed to send Deploy2Dev Slack notification",
                channel=channel,
                error=e.response["error"],
                exc_info=True,
            )
            return False
        except Exception as e:
            logger.error(
                "Unexpected error sending Deploy2Dev Slack notification",
                channel=channel,
                error=str(e),
                exc_info=True,
            )
            return False


# ---------------------------------------------------------------------------
# Global instance and FastAPI dependency
# ---------------------------------------------------------------------------

slack_service = SlackService()


def get_slack_service() -> SlackService:
    """FastAPI dependency for getting SlackService instance.

    Returns:
        Configured SlackService instance.

    """
    return slack_service


# ---------------------------------------------------------------------------
# Email → Slack user ID resolution helper
# ---------------------------------------------------------------------------


async def resolve_slack_user_id(email: str) -> str | None:
    """Resolve Slack user ID from email address.

    Uses the global slack_service WebClient to call users.lookupByEmail.
    Returns None on any failure — callers should handle None gracefully.

    Args:
        email: User's email address to resolve.

    Returns:
        Slack user ID string (e.g. "U01ABC123") or None if not found.

    """
    if not settings.slack_enabled:
        return None
    try:
        response = slack_service.client.users_lookupByEmail(email=email)
        return response["user"]["id"]
    except SlackApiError as e:
        logger.warning(
            "Could not resolve Slack user ID",
            email=email,
            error=e.response["error"],
        )
        return None
    except Exception as e:
        logger.warning(
            "Unexpected error resolving Slack user ID",
            email=email,
            error=str(e),
        )
        return None

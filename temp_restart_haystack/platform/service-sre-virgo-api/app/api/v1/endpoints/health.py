"""Health check endpoints."""

from fastapi import APIRouter, HTTPException, status

from app.core.config import settings
from app.services.slack_service import SlackService, resolve_slack_user_id

router = APIRouter()


@router.get("/status")
async def detailed_status():
    """Detailed service status endpoint."""
    return {
        "service": "service-sre-virgo-api",
        "version": "0.1.0",
        "status": "ready",
        "features": {
            "authentication": ["OpenID Connect", "API Keys"],
            "apis": [
                "User Management",
                "Team Management",
                "Role Management",
                "Customer Management",
                "Tenant Management",
            ],
        },
    }


@router.post("/slack/test", tags=["Health"])
async def test_slack(email: str):
    """Send a test Slack DM to verify bot token and user-lookup are working.

    Resolves the given email to a Slack user ID, then sends a sample
    "BTG Request Submitted" notification to that user.  Only available when
    SLACK_ENABLED=true.

    Args:
        email: Workspace email address of the recipient.

    """
    if not settings.slack_enabled:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Slack is disabled. Set SLACK_ENABLED=true to use this endpoint.",
        )

    slack_user_id = await resolve_slack_user_id(email)
    if slack_user_id is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Could not resolve Slack user ID for {email!r}. "
            "Check that the email exists in the workspace and that the bot "
            "has the users:read.email scope.",
        )

    svc = SlackService()
    ok = await svc.send_btg_submitted(
        manager_slack_ids=[slack_user_id],
        request_id="TEST-0000",
        tenant_name="Test Tenant",
        requester_name="Virgo Test",
        priority="P3",
    )

    if not ok:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Slack user resolved but chat.postMessage failed. "
            "Check service logs for the SlackApiError detail.",
        )

    return {
        "ok": True,
        "slack_user_id": slack_user_id,
        "message": f"Test DM sent successfully to {email}.",
    }

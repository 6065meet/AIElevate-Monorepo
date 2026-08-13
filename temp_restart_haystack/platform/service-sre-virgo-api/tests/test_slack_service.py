"""Tests for SlackService.

Covers all 6 send methods, resolve function, enabled/disabled modes,
success paths, and error paths.
"""

from unittest.mock import MagicMock, patch
from urllib.parse import urlparse

import pytest
from slack_sdk.errors import SlackApiError

from app.services.slack_service import SlackService, resolve_slack_user_id

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def _make_slack_error(error_code: str) -> SlackApiError:
    """Create a SlackApiError with a response dict."""
    return SlackApiError(message=error_code, response={"error": error_code})


# ---------------------------------------------------------------------------
# Fixtures
# ---------------------------------------------------------------------------


@pytest.fixture
def slack_service():
    """Create SlackService with mocked WebClient."""
    with patch("app.services.slack_service.WebClient"):
        service = SlackService()
        service.enabled = True
        service.client = MagicMock()
        service.base_url = "https://virgo.example.com"
        return service


@pytest.fixture
def disabled_slack_service():
    """Create SlackService in disabled mode."""
    with patch("app.services.slack_service.WebClient"):
        service = SlackService()
        service.enabled = False
        service.client = MagicMock()
        service.base_url = "https://virgo.example.com"
        return service


# ---------------------------------------------------------------------------
# Initialization
# ---------------------------------------------------------------------------


def test_slack_service_initialization():
    """SlackService can be instantiated with mocked WebClient."""
    with patch("app.services.slack_service.WebClient") as mock_client_cls:
        service = SlackService()
        mock_client_cls.assert_called_once()
        assert service.client is not None
        assert hasattr(service, "enabled")
        assert hasattr(service, "base_url")


# ---------------------------------------------------------------------------
# send_btg_submitted
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_send_btg_submitted_success(slack_service):
    """Returns True and calls chat_postMessage once for a single manager."""
    slack_service.client.chat_postMessage.return_value = {"ok": True}

    result = await slack_service.send_btg_submitted(
        manager_slack_ids=["U001"],
        request_id="BTG-0001",
        tenant_name="Acme",
        requester_name="Jane",
        priority="P1",
        justification="Need access to investigate production issue.",
    )

    assert result is True
    slack_service.client.chat_postMessage.assert_called_once()


@pytest.mark.asyncio
async def test_send_btg_submitted_multiple_managers(slack_service):
    """Calls chat_postMessage N times for N managers."""
    slack_service.client.chat_postMessage.return_value = {"ok": True}

    result = await slack_service.send_btg_submitted(
        manager_slack_ids=["U111", "U222", "U333"],
        request_id="BTG-0001",
        tenant_name="Acme",
        requester_name="Jane",
        priority="P1",
        justification="Need access to investigate production issue.",
    )

    assert result is True
    assert slack_service.client.chat_postMessage.call_count == 3


@pytest.mark.asyncio
async def test_send_btg_submitted_disabled(disabled_slack_service):
    """Returns True without calling chat_postMessage when enabled=False."""
    result = await disabled_slack_service.send_btg_submitted(
        manager_slack_ids=["U001"],
        request_id="BTG-0001",
        tenant_name="Acme",
        requester_name="Jane",
        priority="P1",
        justification="Need access to investigate production issue.",
    )

    assert result is True
    disabled_slack_service.client.chat_postMessage.assert_not_called()


@pytest.mark.asyncio
async def test_send_btg_submitted_slack_api_error(slack_service):
    """Returns False on SlackApiError without raising."""
    slack_service.client.chat_postMessage.side_effect = _make_slack_error(
        "channel_not_found"
    )

    result = await slack_service.send_btg_submitted(
        manager_slack_ids=["U001"],
        request_id="BTG-0001",
        tenant_name="Acme",
        requester_name="Jane",
        priority="P1",
        justification="Need access to investigate production issue.",
    )

    assert result is False


@pytest.mark.asyncio
async def test_send_btg_submitted_generic_exception(slack_service):
    """Returns False on generic Exception without raising."""
    slack_service.client.chat_postMessage.side_effect = RuntimeError("network error")

    result = await slack_service.send_btg_submitted(
        manager_slack_ids=["U001"],
        request_id="BTG-0001",
        tenant_name="Acme",
        requester_name="Jane",
        priority="P1",
        justification="Need access to investigate production issue.",
    )

    assert result is False


@pytest.mark.asyncio
async def test_send_btg_submitted_partial_failure(slack_service):
    """Returns False when second manager fails but first succeeds; both attempted."""
    slack_service.client.chat_postMessage.side_effect = [
        {"ok": True},
        _make_slack_error("channel_not_found"),
    ]

    result = await slack_service.send_btg_submitted(
        manager_slack_ids=["U001", "U002"],
        request_id="BTG-0001",
        tenant_name="Acme",
        requester_name="Jane",
        priority="P1",
        justification="Need access to investigate production issue.",
    )

    assert result is False
    assert slack_service.client.chat_postMessage.call_count == 2


# ---------------------------------------------------------------------------
# send_btg_approved
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_send_btg_approved_success(slack_service):
    """Returns True and calls chat_postMessage once."""
    slack_service.client.chat_postMessage.return_value = {"ok": True}

    result = await slack_service.send_btg_approved(
        requester_slack_id="U001",
        request_id="BTG-0001",
        tenant_name="Acme",
        tenant_id="tenant-uuid",
        duration="4 hours",
    )

    assert result is True
    slack_service.client.chat_postMessage.assert_called_once()


@pytest.mark.asyncio
async def test_send_btg_approved_disabled(disabled_slack_service):
    """Returns True without API call when disabled."""
    result = await disabled_slack_service.send_btg_approved(
        requester_slack_id="U001",
        request_id="BTG-0001",
        tenant_name="Acme",
        tenant_id="tenant-uuid",
        duration="4 hours",
    )

    assert result is True
    disabled_slack_service.client.chat_postMessage.assert_not_called()


@pytest.mark.asyncio
async def test_send_btg_approved_slack_api_error(slack_service):
    """Returns False on SlackApiError without raising."""
    slack_service.client.chat_postMessage.side_effect = _make_slack_error(
        "user_not_found"
    )

    result = await slack_service.send_btg_approved(
        requester_slack_id="U001",
        request_id="BTG-0001",
        tenant_name="Acme",
        tenant_id="tenant-uuid",
        duration="4 hours",
    )

    assert result is False


@pytest.mark.asyncio
async def test_send_btg_approved_generic_exception(slack_service):
    """Returns False on generic Exception without raising."""
    slack_service.client.chat_postMessage.side_effect = RuntimeError("timeout")

    result = await slack_service.send_btg_approved(
        requester_slack_id="U001",
        request_id="BTG-0001",
        tenant_name="Acme",
        tenant_id="tenant-uuid",
        duration="4 hours",
    )

    assert result is False


# ---------------------------------------------------------------------------
# send_btg_declined
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_send_btg_declined_success(slack_service):
    """Returns True and calls chat_postMessage once."""
    slack_service.client.chat_postMessage.return_value = {"ok": True}

    result = await slack_service.send_btg_declined(
        requester_slack_id="U001",
        request_id="BTG-0001",
        tenant_name="Acme",
        tenant_id="tenant-uuid",
        reason="Access not justified for this environment.",
    )

    assert result is True
    slack_service.client.chat_postMessage.assert_called_once()


@pytest.mark.asyncio
async def test_send_btg_declined_disabled(disabled_slack_service):
    """Returns True without API call when disabled."""
    result = await disabled_slack_service.send_btg_declined(
        requester_slack_id="U001",
        request_id="BTG-0001",
        tenant_name="Acme",
        tenant_id="tenant-uuid",
    )

    assert result is True
    disabled_slack_service.client.chat_postMessage.assert_not_called()


@pytest.mark.asyncio
async def test_send_btg_declined_slack_api_error(slack_service):
    """Returns False on SlackApiError without raising."""
    slack_service.client.chat_postMessage.side_effect = _make_slack_error(
        "channel_not_found"
    )

    result = await slack_service.send_btg_declined(
        requester_slack_id="U001",
        request_id="BTG-0001",
        tenant_name="Acme",
        tenant_id="tenant-uuid",
    )

    assert result is False


# ---------------------------------------------------------------------------
# send_btg_expired
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_send_btg_expired_success(slack_service):
    """Returns True and calls chat_postMessage once."""
    slack_service.client.chat_postMessage.return_value = {"ok": True}

    result = await slack_service.send_btg_expired(
        requester_slack_id="U001",
        request_id="BTG-0001",
        tenant_name="Acme",
        tenant_id="tenant-uuid",
    )

    assert result is True
    slack_service.client.chat_postMessage.assert_called_once()


@pytest.mark.asyncio
async def test_send_btg_expired_disabled(disabled_slack_service):
    """Returns True without API call when disabled."""
    result = await disabled_slack_service.send_btg_expired(
        requester_slack_id="U001",
        request_id="BTG-0001",
        tenant_name="Acme",
        tenant_id="tenant-uuid",
    )

    assert result is True
    disabled_slack_service.client.chat_postMessage.assert_not_called()


@pytest.mark.asyncio
async def test_send_btg_expired_generic_exception(slack_service):
    """Returns False on generic Exception without raising."""
    slack_service.client.chat_postMessage.side_effect = Exception("connection refused")

    result = await slack_service.send_btg_expired(
        requester_slack_id="U001",
        request_id="BTG-0001",
        tenant_name="Acme",
        tenant_id="tenant-uuid",
    )

    assert result is False


# ---------------------------------------------------------------------------
# send_btg_auto_expired
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_send_btg_auto_expired_success(slack_service):
    """Returns True and calls chat_postMessage once."""
    slack_service.client.chat_postMessage.return_value = {"ok": True}

    result = await slack_service.send_btg_auto_expired(
        requester_slack_id="U001",
        request_id="BTG-0001",
        tenant_name="Acme",
        tenant_id="tenant-uuid",
    )

    assert result is True
    slack_service.client.chat_postMessage.assert_called_once()


@pytest.mark.asyncio
async def test_send_btg_auto_expired_disabled(disabled_slack_service):
    """Returns True without API call when disabled."""
    result = await disabled_slack_service.send_btg_auto_expired(
        requester_slack_id="U001",
        request_id="BTG-0001",
        tenant_name="Acme",
        tenant_id="tenant-uuid",
    )

    assert result is True
    disabled_slack_service.client.chat_postMessage.assert_not_called()


@pytest.mark.asyncio
async def test_send_btg_auto_expired_slack_api_error(slack_service):
    """Returns False on SlackApiError without raising."""
    slack_service.client.chat_postMessage.side_effect = _make_slack_error(
        "not_in_channel"
    )

    result = await slack_service.send_btg_auto_expired(
        requester_slack_id="U001",
        request_id="BTG-0001",
        tenant_name="Acme",
        tenant_id="tenant-uuid",
    )

    assert result is False


# ---------------------------------------------------------------------------
# send_btg_sre_failure
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_send_btg_sre_failure_success(slack_service):
    """Returns True and calls chat_postMessage for requester + each manager."""
    slack_service.client.chat_postMessage.return_value = {"ok": True}

    result = await slack_service.send_btg_sre_failure(
        requester_slack_id="U001",
        manager_slack_ids=["U002", "U003"],
        request_id="BTG-0001",
        tenant_name="Acme",
        tenant_id="tenant-uuid",
    )

    assert result is True
    # 1 requester + 2 managers = 3 calls
    assert slack_service.client.chat_postMessage.call_count == 3


@pytest.mark.asyncio
async def test_send_btg_sre_failure_disabled(disabled_slack_service):
    """Returns True without API call when disabled."""
    result = await disabled_slack_service.send_btg_sre_failure(
        requester_slack_id="U001",
        manager_slack_ids=["U002"],
        request_id="BTG-0001",
        tenant_name="Acme",
        tenant_id="tenant-uuid",
    )

    assert result is True
    disabled_slack_service.client.chat_postMessage.assert_not_called()


@pytest.mark.asyncio
async def test_send_btg_sre_failure_requester_fails(slack_service):
    """Returns False when requester notification fails; manager still attempted."""
    slack_service.client.chat_postMessage.side_effect = [
        _make_slack_error("channel_not_found"),
        {"ok": True},
    ]

    result = await slack_service.send_btg_sre_failure(
        requester_slack_id="U001",
        manager_slack_ids=["U002"],
        request_id="BTG-0001",
        tenant_name="Acme",
        tenant_id="tenant-uuid",
    )

    assert result is False
    assert slack_service.client.chat_postMessage.call_count == 2


@pytest.mark.asyncio
async def test_send_btg_sre_failure_generic_exception(slack_service):
    """Returns False on generic Exception without raising."""
    slack_service.client.chat_postMessage.side_effect = Exception("network failure")

    result = await slack_service.send_btg_sre_failure(
        requester_slack_id="U001",
        manager_slack_ids=["U002"],
        request_id="BTG-0001",
        tenant_name="Acme",
        tenant_id="tenant-uuid",
    )

    assert result is False


# ---------------------------------------------------------------------------
# Block Kit content verification (SLCK-07)
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_send_btg_submitted_messages_contain_blocks(slack_service):
    """chat_postMessage is called with a blocks parameter containing list of dicts."""
    slack_service.client.chat_postMessage.return_value = {"ok": True}

    await slack_service.send_btg_submitted(
        manager_slack_ids=["U001"],
        request_id="BTG-0001",
        tenant_name="Acme",
        requester_name="Jane",
        priority="P1",
        justification="Need access to investigate production issue.",
    )

    call_kwargs = slack_service.client.chat_postMessage.call_args
    blocks = call_kwargs.kwargs.get("blocks") or call_kwargs[1].get("blocks")
    assert isinstance(blocks, list)
    assert len(blocks) > 0
    assert all(isinstance(b, dict) for b in blocks)


@pytest.mark.asyncio
async def test_send_btg_submitted_messages_contain_deep_link(slack_service):
    """Blocks contain an actions element with a button URL pointing to base_url."""
    slack_service.client.chat_postMessage.return_value = {"ok": True}

    await slack_service.send_btg_submitted(
        manager_slack_ids=["U001"],
        request_id="BTG-0001",
        tenant_name="Acme",
        requester_name="Jane",
        priority="P1",
        justification="Need access to investigate production issue.",
    )

    call_kwargs = slack_service.client.chat_postMessage.call_args
    blocks = call_kwargs.kwargs.get("blocks") or call_kwargs[1].get("blocks")
    assert any(b.get("type") == "actions" for b in blocks)
    action_block = next(b for b in blocks if b.get("type") == "actions")
    button_url = action_block["elements"][0]["url"]
    assert urlparse(button_url).hostname == "virgo.example.com"


@pytest.mark.asyncio
async def test_send_btg_approved_messages_contain_blocks(slack_service):
    """chat_postMessage for approved events includes blocks with actions type."""
    slack_service.client.chat_postMessage.return_value = {"ok": True}

    await slack_service.send_btg_approved(
        requester_slack_id="U001",
        request_id="BTG-0001",
        tenant_name="Acme",
        tenant_id="tenant-uuid",
        duration="4 hours",
    )

    call_kwargs = slack_service.client.chat_postMessage.call_args
    blocks = call_kwargs.kwargs.get("blocks") or call_kwargs[1].get("blocks")
    assert isinstance(blocks, list)
    assert any(b.get("type") == "actions" for b in blocks)


@pytest.mark.asyncio
async def test_send_btg_sre_failure_deep_link_urls(slack_service):
    """SRE failure uses requester deep link and approvals deep link for managers."""
    slack_service.client.chat_postMessage.return_value = {"ok": True}

    await slack_service.send_btg_sre_failure(
        requester_slack_id="U001",
        manager_slack_ids=["U002"],
        request_id="BTG-0001",
        tenant_name="Acme",
        tenant_id="tenant-uuid",
    )

    calls = slack_service.client.chat_postMessage.call_args_list
    assert len(calls) == 2

    # First call is requester — deep link to tenant tools
    requester_call_kwargs = calls[0].kwargs or calls[0][1]
    requester_blocks = requester_call_kwargs["blocks"]
    requester_action = next(b for b in requester_blocks if b.get("type") == "actions")
    assert "tools/btg" in requester_action["elements"][0]["url"]

    # Second call is manager — deep link to approvals
    manager_call_kwargs = calls[1].kwargs or calls[1][1]
    manager_blocks = manager_call_kwargs["blocks"]
    manager_action = next(b for b in manager_blocks if b.get("type") == "actions")
    assert "approvals" in manager_action["elements"][0]["url"]


# ---------------------------------------------------------------------------
# resolve_slack_user_id
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_resolve_slack_user_id_success():
    """Returns user ID string on successful lookup."""
    with (
        patch("app.services.slack_service.slack_service") as mock_svc,
        patch("app.services.slack_service.settings") as mock_settings,
    ):
        mock_settings.slack_enabled = True
        mock_svc.client.users_lookupByEmail.return_value = {"user": {"id": "U12345"}}

        result = await resolve_slack_user_id("user@example.com")

        assert result == "U12345"
        mock_svc.client.users_lookupByEmail.assert_called_once_with(
            email="user@example.com"
        )


@pytest.mark.asyncio
async def test_resolve_slack_user_id_not_found():
    """Returns None when SlackApiError (users_not_found)."""
    with (
        patch("app.services.slack_service.slack_service") as mock_svc,
        patch("app.services.slack_service.settings") as mock_settings,
    ):
        mock_settings.slack_enabled = True
        mock_svc.client.users_lookupByEmail.side_effect = _make_slack_error(
            "users_not_found"
        )

        result = await resolve_slack_user_id("unknown@example.com")

        assert result is None


@pytest.mark.asyncio
async def test_resolve_slack_user_id_disabled():
    """Returns None when SLACK_ENABLED=false."""
    with patch("app.services.slack_service.settings") as mock_settings:
        mock_settings.slack_enabled = False

        result = await resolve_slack_user_id("user@example.com")

        assert result is None


@pytest.mark.asyncio
async def test_resolve_slack_user_id_generic_error():
    """Returns None on generic Exception without raising."""
    with (
        patch("app.services.slack_service.slack_service") as mock_svc,
        patch("app.services.slack_service.settings") as mock_settings,
    ):
        mock_settings.slack_enabled = True
        mock_svc.client.users_lookupByEmail.side_effect = RuntimeError(
            "connection refused"
        )

        result = await resolve_slack_user_id("user@example.com")

        assert result is None


# ---------------------------------------------------------------------------
# send_tenant_creation_notification
# ---------------------------------------------------------------------------

TENANT_DATA = {
    "id": "tenant-uuid-001",
    "name": "Acme Corp",
    "platform_id": "acme-prod",
    "environment": "Production",
    "tenant_type": "Customer",
}


@pytest.mark.asyncio
async def test_send_tenant_creation_notification_success(slack_service):
    """Returns True and posts to the configured channel."""
    slack_service.client.chat_postMessage.return_value = {"ok": True}
    slack_service.sre_channel = "sre-notifications"

    with patch("app.services.slack_service.settings") as mock_settings:
        mock_settings.sre_team_notify_slack_channel = "sre-notifications"
        result = await slack_service.send_tenant_creation_notification(
            TENANT_DATA, "Jane Doe"
        )

    assert result is True
    slack_service.client.chat_postMessage.assert_called_once()
    call_kwargs = slack_service.client.chat_postMessage.call_args.kwargs
    assert call_kwargs["channel"] == "sre-notifications"


@pytest.mark.asyncio
async def test_send_tenant_creation_notification_disabled(disabled_slack_service):
    """Returns True immediately without calling the API when Slack is disabled."""
    result = await disabled_slack_service.send_tenant_creation_notification(
        TENANT_DATA, "Jane Doe"
    )

    assert result is True
    disabled_slack_service.client.chat_postMessage.assert_not_called()


@pytest.mark.asyncio
async def test_send_tenant_creation_notification_slack_api_error(slack_service):
    """Returns False and does not raise on SlackApiError."""
    slack_service.client.chat_postMessage.side_effect = _make_slack_error(
        "channel_not_found"
    )

    with patch("app.services.slack_service.settings") as mock_settings:
        mock_settings.sre_team_notify_slack_channel = "sre-notifications"
        result = await slack_service.send_tenant_creation_notification(
            TENANT_DATA, "Jane Doe"
        )

    assert result is False


@pytest.mark.asyncio
async def test_send_tenant_creation_notification_generic_exception(slack_service):
    """Returns False and does not raise on unexpected Exception."""
    slack_service.client.chat_postMessage.side_effect = RuntimeError("network error")

    with patch("app.services.slack_service.settings") as mock_settings:
        mock_settings.sre_team_notify_slack_channel = "sre-notifications"
        result = await slack_service.send_tenant_creation_notification(
            TENANT_DATA, "Jane Doe"
        )

    assert result is False


@pytest.mark.asyncio
async def test_send_tenant_creation_notification_blocks_content(slack_service):
    """Blocks include tenant name, platform ID, environment, type and requester."""
    slack_service.client.chat_postMessage.return_value = {"ok": True}

    with patch("app.services.slack_service.settings") as mock_settings:
        mock_settings.sre_team_notify_slack_channel = "sre-notifications"
        await slack_service.send_tenant_creation_notification(TENANT_DATA, "Jane Doe")

    call_kwargs = slack_service.client.chat_postMessage.call_args.kwargs
    blocks = call_kwargs["blocks"]

    # Collect all mrkdwn text values from section fields
    all_text = " ".join(
        field["text"]
        for block in blocks
        if block.get("type") == "section"
        for field in block.get("fields", [])
        if field.get("type") == "mrkdwn"
    )
    assert "Acme Corp" in all_text
    assert "acme-prod" in all_text
    assert "Production" in all_text
    assert "Customer" in all_text
    assert "Jane Doe" in all_text


@pytest.mark.asyncio
async def test_send_tenant_creation_notification_deep_link(slack_service):
    """'View in Virgo' button links to the tenant show page."""
    slack_service.client.chat_postMessage.return_value = {"ok": True}

    with patch("app.services.slack_service.settings") as mock_settings:
        mock_settings.sre_team_notify_slack_channel = "sre-notifications"
        await slack_service.send_tenant_creation_notification(TENANT_DATA, "Jane Doe")

    call_kwargs = slack_service.client.chat_postMessage.call_args.kwargs
    blocks = call_kwargs["blocks"]
    action_block = next(b for b in blocks if b.get("type") == "actions")
    button_url = action_block["elements"][0]["url"]
    assert "tenants/show/tenant-uuid-001" in button_url

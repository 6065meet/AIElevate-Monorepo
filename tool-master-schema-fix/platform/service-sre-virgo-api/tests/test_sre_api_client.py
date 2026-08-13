"""Tests for SREAPIClientReal.

Covers grant_access and revoke_access success/failure paths and verifies
the exact APIM payload structure expected by the SRE break-the-glass endpoint.
"""

from unittest.mock import AsyncMock, MagicMock

import pytest

from app.clients.sre_api_client import GrantResult, SREAPIClientReal, SREAPIClientStub

# ---------------------------------------------------------------------------
# Fixtures
# ---------------------------------------------------------------------------

CUSTOMER = "ailevate-prod"
ENVIRONMENT = "Production"
LOCATION = "eastus2"
REQUESTER = "engineer@ailevate.com"


@pytest.fixture
def sre_client():
    """SREAPIClientReal with a mocked internal APIClient."""
    client = SREAPIClientReal()
    client._client = MagicMock()
    client._client.post = AsyncMock()
    return client


# ---------------------------------------------------------------------------
# grant_access
# ---------------------------------------------------------------------------


class TestGrantAccess:
    async def test_success_returns_grant_result(self, sre_client):
        sre_client._client.post.return_value = MagicMock(status_code=200)

        result = await sre_client.grant_access(
            customer=CUSTOMER,
            environment=ENVIRONMENT,
            location=LOCATION,
            requester_email=REQUESTER,
        )

        assert isinstance(result, GrantResult)
        assert result.success is True
        assert result.error is None

    async def test_payload_fields(self, sre_client):
        """POST body must contain all five SRE API required fields."""
        sre_client._client.post.return_value = MagicMock(status_code=200)

        await sre_client.grant_access(
            customer=CUSTOMER,
            environment=ENVIRONMENT,
            location=LOCATION,
            requester_email=REQUESTER,
        )

        call_kwargs = sre_client._client.post.call_args
        payload = call_kwargs.kwargs["data"]
        assert payload["customer"] == CUSTOMER
        assert payload["environment"] == ENVIRONMENT
        assert payload["location"] == LOCATION
        assert payload["action"] == "grant"
        assert payload["requester"] == REQUESTER

    async def test_endpoint_path(self, sre_client):
        sre_client._client.post.return_value = MagicMock(status_code=200)

        await sre_client.grant_access(
            customer=CUSTOMER,
            environment=ENVIRONMENT,
            location=LOCATION,
            requester_email=REQUESTER,
        )

        positional_args = sre_client._client.post.call_args.args
        assert positional_args[0] == "/break-the-glass"

    async def test_apim_header_present(self, sre_client):
        sre_client._client.post.return_value = MagicMock(status_code=200)

        await sre_client.grant_access(
            customer=CUSTOMER,
            environment=ENVIRONMENT,
            location=LOCATION,
            requester_email=REQUESTER,
        )

        headers = sre_client._client.post.call_args.kwargs["headers"]
        assert "Ocp-Apim-Subscription-Key" in headers

    async def test_http_error_returns_failure(self, sre_client):
        sre_client._client.post.side_effect = Exception("Connection timeout")

        result = await sre_client.grant_access(
            customer=CUSTOMER,
            environment=ENVIRONMENT,
            location=LOCATION,
            requester_email=REQUESTER,
        )

        assert result.success is False
        assert result.error is not None
        assert "Connection timeout" in result.error


# ---------------------------------------------------------------------------
# revoke_access
# ---------------------------------------------------------------------------


class TestRevokeAccess:
    async def test_success_returns_true(self, sre_client):
        sre_client._client.post.return_value = MagicMock(status_code=200)

        result = await sre_client.revoke_access(
            customer=CUSTOMER,
            environment=ENVIRONMENT,
            location=LOCATION,
            requester_email=REQUESTER,
        )

        assert result is True

    async def test_payload_action_is_revoke(self, sre_client):
        """Revoke payload must use action='revoke', not 'grant'."""
        sre_client._client.post.return_value = MagicMock(status_code=200)

        await sre_client.revoke_access(
            customer=CUSTOMER,
            environment=ENVIRONMENT,
            location=LOCATION,
            requester_email=REQUESTER,
        )

        payload = sre_client._client.post.call_args.kwargs["data"]
        assert payload["action"] == "revoke"
        assert payload["customer"] == CUSTOMER
        assert payload["environment"] == ENVIRONMENT
        assert payload["location"] == LOCATION
        assert payload["requester"] == REQUESTER

    async def test_http_error_returns_false(self, sre_client):
        sre_client._client.post.side_effect = Exception("APIM 503")

        result = await sre_client.revoke_access(
            customer=CUSTOMER,
            environment=ENVIRONMENT,
            location=LOCATION,
            requester_email=REQUESTER,
        )

        assert result is False


# ---------------------------------------------------------------------------
# get_access_status
# ---------------------------------------------------------------------------


class TestGetAccessStatus:
    async def test_returns_unknown(self, sre_client):
        """Status polling not supported by SRE API — always returns UNKNOWN."""
        result = await sre_client.get_access_status("any-access-id")
        assert result == "UNKNOWN"


# ---------------------------------------------------------------------------
# SREAPIClientStub (sanity — stub still works after signature change)
# ---------------------------------------------------------------------------


class TestSREAPIClientStub:
    async def test_grant_access_returns_success(self):
        stub = SREAPIClientStub()
        result = await stub.grant_access(
            customer=CUSTOMER,
            environment=ENVIRONMENT,
            location=LOCATION,
            requester_email=REQUESTER,
        )
        assert result.success is True

    async def test_revoke_access_returns_true(self):
        stub = SREAPIClientStub()
        result = await stub.revoke_access(
            customer=CUSTOMER,
            environment=ENVIRONMENT,
            location=LOCATION,
            requester_email=REQUESTER,
        )
        assert result is True

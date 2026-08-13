"""Contract tests for FeatureFlagClient and StubFeatureFlagService.

These tests assert the exact HTTP payload shape and response parsing so that
any future change to the /api/v1/feature-flags/evaluate contract breaks here
in the library, not at runtime in a consuming service.
"""

from __future__ import annotations

from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from library_ai_feature_flags.feature_flags import FeatureFlagClient
from library_ai_feature_flags.testing import StubFeatureFlagService


# ---------------------------------------------------------------------------
# FeatureFlagClient — contract tests
# ---------------------------------------------------------------------------


def _make_client(base_url: str = "http://ff-service") -> FeatureFlagClient:
    return FeatureFlagClient(
        base_url=base_url,
        service_name="test-service",
        environment="test-env",
    )


def _mock_response(value: object, reason: dict | None = None) -> MagicMock:
    """Return a mock HTTP response with a .json() method."""
    resp = MagicMock()
    resp.json.return_value = {
        "value": value,
        "reason": reason or {"kind": "FALLTHROUGH"},
    }
    return resp


@pytest.mark.asyncio
async def test_get_variation_detail_sends_canonical_payload() -> None:
    """FeatureFlagClient must POST the exact payload shape the service expects."""
    client = _make_client()

    mock_response = _mock_response(True)
    mock_api_client = AsyncMock()
    mock_api_client.post = AsyncMock(return_value=mock_response)
    # Support `async with APIClient(...) as client:` usage
    mock_api_client.__aenter__ = AsyncMock(return_value=mock_api_client)
    mock_api_client.__aexit__ = AsyncMock(return_value=None)

    with patch(
        "library_ai_feature_flags.feature_flags.APIClient",
        return_value=mock_api_client,
    ):
        result = await client.get_variation_detail(
            "my-flag",
            default=False,
            organization_id="org-123",
        )

    # Assert the payload POSTed to the service
    mock_api_client.post.assert_called_once_with(
        "/api/v1/feature-flags/evaluate",
        data={
            "flag_key": "my-flag",
            "context": {
                "service_name": "test-service",
                "environment": "test-env",
                "organization_id": "org-123",
            },
            "default": False,
        },
    )

    assert result["value"] is True
    assert result["reason"]["kind"] == "FALLTHROUGH"


@pytest.mark.asyncio
async def test_is_enabled_returns_bool_from_value() -> None:
    """is_enabled must cast the response value to bool."""
    client = _make_client()

    mock_response = _mock_response(True)
    mock_api_client = AsyncMock()
    mock_api_client.post = AsyncMock(return_value=mock_response)
    mock_api_client.__aenter__ = AsyncMock(return_value=mock_api_client)
    mock_api_client.__aexit__ = AsyncMock(return_value=None)

    with patch(
        "library_ai_feature_flags.feature_flags.APIClient",
        return_value=mock_api_client,
    ):
        enabled = await client.is_enabled("my-flag", default=False)

    assert enabled is True


@pytest.mark.asyncio
async def test_is_enabled_returns_default_when_service_unreachable() -> None:
    """is_enabled must return the default when the HTTP call raises."""
    client = _make_client()

    mock_api_client = AsyncMock()
    mock_api_client.post = AsyncMock(side_effect=Exception("connection refused"))
    mock_api_client.__aenter__ = AsyncMock(return_value=mock_api_client)
    mock_api_client.__aexit__ = AsyncMock(return_value=None)

    with patch(
        "library_ai_feature_flags.feature_flags.APIClient",
        return_value=mock_api_client,
    ):
        enabled = await client.is_enabled("my-flag", default=False)

    assert enabled is False


@pytest.mark.asyncio
async def test_get_variation_detail_returns_error_payload_on_failure() -> None:
    """get_variation_detail must return a structured error payload on failure."""
    client = _make_client()

    mock_api_client = AsyncMock()
    mock_api_client.post = AsyncMock(side_effect=RuntimeError("timeout"))
    mock_api_client.__aenter__ = AsyncMock(return_value=mock_api_client)
    mock_api_client.__aexit__ = AsyncMock(return_value=None)

    with patch(
        "library_ai_feature_flags.feature_flags.APIClient",
        return_value=mock_api_client,
    ):
        result = await client.get_variation_detail("my-flag", default="fallback")

    assert result["value"] == "fallback"
    assert result["reason"]["kind"] == "ERROR"
    assert "timeout" in result["reason"]["error"]


@pytest.mark.asyncio
async def test_no_url_returns_error_without_http_call() -> None:
    """When base_url is None, no HTTP request must be made."""
    client = FeatureFlagClient(
        base_url=None,
        service_name="svc",
        environment="env",
    )
    with patch("library_ai_feature_flags.feature_flags.APIClient") as mock_cls:
        result = await client.get_variation_detail("my-flag", default=42)

    mock_cls.assert_not_called()
    assert result["value"] == 42
    assert result["reason"]["errorKind"] == "NO_URL"


@pytest.mark.asyncio
async def test_extra_context_attributes_forwarded_in_payload() -> None:
    """Extra kwargs (feature_area, etc.) must appear in the context payload."""
    client = _make_client()

    mock_response = _mock_response(False)
    mock_api_client = AsyncMock()
    mock_api_client.post = AsyncMock(return_value=mock_response)
    mock_api_client.__aenter__ = AsyncMock(return_value=mock_api_client)
    mock_api_client.__aexit__ = AsyncMock(return_value=None)

    with patch(
        "library_ai_feature_flags.feature_flags.APIClient",
        return_value=mock_api_client,
    ):
        await client.is_enabled(
            "data-flag",
            default=False,
            feature_area="claims-reprocessing",
            organization_id="org-456",
        )

    _, kwargs = mock_api_client.post.call_args
    context = kwargs["data"]["context"]
    assert context["feature_area"] == "claims-reprocessing"
    assert context["organization_id"] == "org-456"
    assert context["service_name"] == "test-service"
    assert context["environment"] == "test-env"


# ---------------------------------------------------------------------------
# StubFeatureFlagService
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_stub_is_enabled_returns_configured_value() -> None:
    stub = StubFeatureFlagService({"flag-a": True, "flag-b": False})
    assert await stub.is_enabled("flag-a") is True
    assert await stub.is_enabled("flag-b") is False


@pytest.mark.asyncio
async def test_stub_is_enabled_falls_back_to_default() -> None:
    stub = StubFeatureFlagService({})
    assert await stub.is_enabled("unknown-flag", default=True) is True
    assert await stub.is_enabled("unknown-flag", default=False) is False


@pytest.mark.asyncio
async def test_stub_get_variation_detail_returns_stub_reason() -> None:
    stub = StubFeatureFlagService({"f": "hello"})
    result = await stub.get_variation_detail("f", default="world")
    assert result["value"] == "hello"
    assert result["reason"]["kind"] == "STUB"


@pytest.mark.asyncio
async def test_stub_get_variation_detail_uses_default_for_missing_flag() -> None:
    stub = StubFeatureFlagService({})
    result = await stub.get_variation_detail("missing", default="fallback")
    assert result["value"] == "fallback"

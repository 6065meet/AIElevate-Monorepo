"""Tests for the LaunchDarkly provider (service-internal LaunchDarkly SDK wrapper).

Because the SDK is an optional extra (not installed in plain library venvs) we
inject a fully-mocked ``ldclient`` into sys.modules before any test that
exercises the SDK code path.  Tests that exercise the no-client path
(sdk_key=None) need no special setup.
"""

from __future__ import annotations

import sys
import types
from unittest.mock import MagicMock, Mock

import pytest

from app.services.launchdarkly_provider import LaunchDarklyFeatureFlagService


def _make_ldclient_mock():
    """Return a minimal sys.modules-injectable ldclient stub."""
    mod = types.ModuleType("ldclient")

    mock_client = MagicMock()
    mod.LDClient = MagicMock(return_value=mock_client)
    mod.Config = MagicMock()
    mod.Context = MagicMock()

    return mod, mock_client


class TestFeatureFlagService:
    """Tests for the LaunchDarkly-backed feature flag provider."""

    def test_init_with_sdk_key(self):
        """Test initialization with SDK key."""
        ld_mod, mock_client = _make_ldclient_mock()
        with pytest.MonkeyPatch().context() as mp:
            mp.setitem(sys.modules, "ldclient", ld_mod)

            service = LaunchDarklyFeatureFlagService(
                sdk_key="sdk-test-key", environment="testing"
            )

            assert service._sdk_key == "sdk-test-key"
            assert service._environment == "testing"
            assert service.is_initialized is True
            ld_mod.LDClient.assert_called_once()

    def test_init_without_sdk_key(self):
        """Test initialization without SDK key — no SDK required."""
        service = LaunchDarklyFeatureFlagService(
            sdk_key=None, environment="development"
        )

        assert service._sdk_key is None
        assert service._environment == "development"
        assert service.is_initialized is False

    def test_is_enabled_with_client(self):
        """Test is_enabled when client is available."""
        ld_mod, mock_client = _make_ldclient_mock()
        mock_client.variation.return_value = True

        builder_chain = MagicMock()
        builder_chain.kind.return_value = builder_chain
        builder_chain.name.return_value = builder_chain
        builder_chain.set.return_value = builder_chain
        builder_chain.build.return_value = Mock()
        ld_mod.Context.builder.return_value = builder_chain

        with pytest.MonkeyPatch().context() as mp:
            mp.setitem(sys.modules, "ldclient", ld_mod)

            service = LaunchDarklyFeatureFlagService(
                sdk_key="sdk-test-key", environment="testing"
            )
            result = service.is_enabled("test-flag", False)

        assert result is True
        mock_client.variation.assert_called_once()

    def test_is_enabled_with_client_and_extra_context(self):
        """Test is_enabled with extra context attributes when client is available."""
        ld_mod, mock_client = _make_ldclient_mock()
        mock_client.variation.return_value = True

        builder_chain = MagicMock()
        builder_chain.kind.return_value = builder_chain
        builder_chain.name.return_value = builder_chain
        builder_chain.set.return_value = builder_chain
        builder_chain.build.return_value = Mock()
        ld_mod.Context.builder.return_value = builder_chain

        with pytest.MonkeyPatch().context() as mp:
            mp.setitem(sys.modules, "ldclient", ld_mod)

            service = LaunchDarklyFeatureFlagService(
                sdk_key="sdk-test-key", environment="testing"
            )
            result = service.is_enabled("test-flag", False, custom_key="custom_value")

        assert result is True
        mock_client.variation.assert_called_once()
        builder_chain.set.assert_any_call("custom_key", "custom_value")

    def test_is_enabled_without_client(self):
        """Test is_enabled when client is not available."""
        service = LaunchDarklyFeatureFlagService(
            sdk_key=None, environment="development"
        )
        result = service.is_enabled("test-flag", False)
        assert result is False

    def test_is_enabled_with_exception(self):
        """Test is_enabled falls back to default when client raises."""
        ld_mod, mock_client = _make_ldclient_mock()
        mock_client.variation.side_effect = Exception("Test error")

        builder_chain = MagicMock()
        builder_chain.kind.return_value = builder_chain
        builder_chain.name.return_value = builder_chain
        builder_chain.set.return_value = builder_chain
        builder_chain.build.return_value = Mock()
        ld_mod.Context.builder.return_value = builder_chain

        with pytest.MonkeyPatch().context() as mp:
            mp.setitem(sys.modules, "ldclient", ld_mod)

            service = LaunchDarklyFeatureFlagService(
                sdk_key="sdk-test-key", environment="testing"
            )
            result = service.is_enabled("test-flag", False)

        assert result is False

    def test_get_variation_detail_with_client(self):
        """Test get_variation_detail when client is available."""
        ld_mod, mock_client = _make_ldclient_mock()
        mock_detail = Mock()
        mock_detail.value = "some-value"
        mock_detail.variation_index = 2
        mock_detail.reason = {"kind": "RULE_MATCH"}
        mock_client.variation_detail.return_value = mock_detail

        builder_chain = MagicMock()
        builder_chain.kind.return_value = builder_chain
        builder_chain.name.return_value = builder_chain
        builder_chain.set.return_value = builder_chain
        builder_chain.build.return_value = Mock()
        ld_mod.Context.builder.return_value = builder_chain

        with pytest.MonkeyPatch().context() as mp:
            mp.setitem(sys.modules, "ldclient", ld_mod)

            service = LaunchDarklyFeatureFlagService(
                sdk_key="sdk-test-key", environment="testing"
            )
            result = service.get_variation_detail(
                "test-flag", "default-value", custom_key="value"
            )

        assert result["value"] == "some-value"
        assert result["variation_index"] == 2
        assert result["reason"] == {"kind": "RULE_MATCH"}
        mock_client.variation_detail.assert_called_once()
        builder_chain.set.assert_any_call("custom_key", "value")

    def test_get_variation_detail_with_exception(self):
        """Test get_variation_detail returns error dict when LD raises an exception."""
        ld_mod, mock_client = _make_ldclient_mock()
        mock_client.variation_detail.side_effect = Exception("LD error")

        builder_chain = MagicMock()
        builder_chain.kind.return_value = builder_chain
        builder_chain.name.return_value = builder_chain
        builder_chain.set.return_value = builder_chain
        builder_chain.build.return_value = Mock()
        ld_mod.Context.builder.return_value = builder_chain

        with pytest.MonkeyPatch().context() as mp:
            mp.setitem(sys.modules, "ldclient", ld_mod)

            service = LaunchDarklyFeatureFlagService(
                sdk_key="sdk-test-key", environment="testing"
            )
            result = service.get_variation_detail("test-flag", "default-val")

        assert result["value"] == "default-val"
        assert result["reason"]["kind"] == "ERROR"
        assert "LD error" in result["reason"]["error"]

    def test_get_variation_detail_without_client(self):
        """Test get_variation_detail when client is not available."""
        service = LaunchDarklyFeatureFlagService(
            sdk_key=None, environment="development"
        )
        result = service.get_variation_detail("test-flag", False)

        assert result["value"] is False
        assert result["reason"]["kind"] == "ERROR"

    def test_import_error_on_ldclient(self):
        """Test fallback when ldclient library cannot be imported."""
        with pytest.MonkeyPatch().context() as mp:
            # force import to fail
            mp.setitem(sys.modules, "ldclient", None)
            service = LaunchDarklyFeatureFlagService(
                sdk_key="sdk-test-key", environment="testing"
            )
            assert service.is_initialized is False

    def test_close_with_client(self):
        """Test close when client is available."""
        ld_mod, mock_client = _make_ldclient_mock()

        with pytest.MonkeyPatch().context() as mp:
            mp.setitem(sys.modules, "ldclient", ld_mod)

            service = LaunchDarklyFeatureFlagService(
                sdk_key="sdk-test-key", environment="testing"
            )
            service.close()

        mock_client.close.assert_called_once()

    def test_close_without_client(self):
        """Test close when client is not available — must not raise."""
        service = LaunchDarklyFeatureFlagService(
            sdk_key=None, environment="development"
        )
        service.close()

    def test_environment_property(self):
        """Test environment property."""
        service = LaunchDarklyFeatureFlagService(sdk_key=None, environment="staging")
        assert service.environment == "staging"

    def test_is_initialized_property(self):
        """Test is_initialized property."""
        service_without_client = LaunchDarklyFeatureFlagService(
            sdk_key=None, environment="testing"
        )
        assert service_without_client.is_initialized is False

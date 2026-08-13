"""Tests for the feature_flag_service helper in service-ai-executor."""

from unittest.mock import AsyncMock, patch

import pytest

from app.services.feature_flag_service import _ff_client, feature_flag_enabled


@pytest.mark.asyncio
async def test_feature_flag_enabled_success() -> None:
    """Test feature_flag_enabled delegates correctly to FeatureFlagClient."""
    with patch.object(
        _ff_client, "is_enabled", new_callable=AsyncMock
    ) as mock_is_enabled:
        mock_is_enabled.return_value = True

        result = await feature_flag_enabled(
            "some-flag", default=False, custom_attr="val"
        )

        assert result is True
        mock_is_enabled.assert_awaited_once_with(
            "some-flag", default=False, custom_attr="val"
        )

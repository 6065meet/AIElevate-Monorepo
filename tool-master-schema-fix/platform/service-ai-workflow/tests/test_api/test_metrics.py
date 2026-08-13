"""Tests for metrics API endpoint."""

import pytest
from prometheus_client import CONTENT_TYPE_LATEST

from app.api.v1.endpoints.metrics import metrics


class TestMetricsEndpoint:
    """Test the metrics API endpoint."""

    @pytest.mark.asyncio
    async def test_metrics_endpoint_returns_response(self):
        """Test that metrics endpoint returns a response."""
        result = await metrics()
        assert result is not None

    @pytest.mark.asyncio
    async def test_metrics_endpoint_response_type(self):
        """Test that metrics endpoint response has correct type."""
        result = await metrics()
        assert hasattr(result, "media_type")
        assert result.media_type == CONTENT_TYPE_LATEST

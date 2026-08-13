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

    def test_metrics_counter_defined(self):
        """Test that REQUEST_COUNT metric is defined."""
        from app.api.v1.endpoints.metrics import REQUEST_COUNT

        assert REQUEST_COUNT is not None
        assert REQUEST_COUNT._name == "http_requests"

    def test_metrics_histogram_defined(self):
        """Test that REQUEST_LATENCY metric is defined."""
        from app.api.v1.endpoints.metrics import REQUEST_LATENCY

        assert REQUEST_LATENCY is not None
        assert REQUEST_LATENCY._name == "http_request_duration_seconds"

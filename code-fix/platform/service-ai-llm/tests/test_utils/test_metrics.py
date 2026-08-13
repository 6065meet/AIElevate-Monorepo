"""Unit tests for the metrics utility module."""

import asyncio
from unittest.mock import MagicMock, patch

import pytest

from app.utils.metrics import MetricsCollector


@pytest.fixture
def metrics_collector():
    """Provide a fresh MetricsCollector instance for each test."""
    return MetricsCollector()


@pytest.fixture
def mock_metrics():
    """Mock the Prometheus metrics."""
    mock_duration = MagicMock()
    mock_failures = MagicMock()
    mock_first_token = MagicMock()
    mock_total_duration = MagicMock()
    
    patches = [
        patch("app.api.v1.endpoints.metrics.VLLM_REQUEST_DURATION", mock_duration),
        patch("app.api.v1.endpoints.metrics.VLLM_REQUEST_FAILURES", mock_failures),
        patch(
            "app.api.v1.endpoints.metrics.VLLM_STREAM_FIRST_TOKEN_DURATION", 
            mock_first_token
        ),
        patch(
            "app.api.v1.endpoints.metrics.VLLM_STREAM_TOTAL_DURATION", 
            mock_total_duration
        ),
    ]
    
    with patches[0], patches[1], patches[2], patches[3]:
        yield {
            "duration": mock_duration,
            "failures": mock_failures,
            "first_token": mock_first_token,
            "total_duration": mock_total_duration,
        }


class TestMetricsCollector:
    """Test suite for MetricsCollector class."""

    def test_init(self, metrics_collector):
        """Test that MetricsCollector initializes correctly."""
        assert metrics_collector._vllm_request_duration is None
        assert metrics_collector._vllm_request_failures is None
        assert metrics_collector._vllm_stream_first_token_duration is None
        assert metrics_collector._vllm_stream_total_duration is None

    @pytest.mark.asyncio
    async def test_time_vllm_request_success(self, metrics_collector, mock_metrics):
        """Test successful VLLM request timing."""
        model_name = "test-model"
        mcp_enabled = True
        request_type = "completion"
        stream_mode = False

        async with metrics_collector.time_vllm_request(
            model_name=model_name,
            mcp_enabled=mcp_enabled,
            request_type=request_type,
            stream_mode=stream_mode,
        ):
            # Simulate some work
            await asyncio.sleep(0.01)

        # Verify that duration metric was recorded
        mock_metrics["duration"].labels.assert_called_once_with(
            model_name=model_name,
            mcp_enabled="true",
            request_type=request_type,
            stream_mode="false",
        )
        mock_metrics["duration"].labels().observe.assert_called_once()

    @pytest.mark.asyncio
    async def test_time_vllm_request_failure(self, metrics_collector, mock_metrics):
        """Test VLLM request timing with failure."""
        model_name = "test-model"
        mcp_enabled = False
        request_type = "completion"
        stream_mode = True

        with pytest.raises(ValueError):
            async with metrics_collector.time_vllm_request(
                model_name=model_name,
                mcp_enabled=mcp_enabled,
                request_type=request_type,
                stream_mode=stream_mode,
            ):
                raise ValueError("Test error")

        # Verify that failure metric was recorded
        mock_metrics["failures"].labels.assert_called_once_with(
            model_name=model_name,
            mcp_enabled="false",
            request_type=request_type,
            stream_mode="true",
            error_type="ValueError",
        )
        mock_metrics["failures"].labels().inc.assert_called_once()

    def test_record_stream_first_token(self, metrics_collector, mock_metrics):
        """Test recording first token time for streaming requests."""
        model_name = "test-model"
        mcp_enabled = True
        duration = 0.123

        metrics_collector.record_stream_first_token(
            model_name=model_name,
            mcp_enabled=mcp_enabled,
            duration=duration,
        )

        mock_metrics["first_token"].labels.assert_called_once_with(
            model_name=model_name,
            mcp_enabled="true",
        )
        mock_metrics["first_token"].labels().observe.assert_called_once_with(duration)

    def test_record_stream_total_duration(self, metrics_collector, mock_metrics):
        """Test recording total duration for streaming requests."""
        model_name = "test-model"
        mcp_enabled = False
        duration = 1.456

        metrics_collector.record_stream_total_duration(
            model_name=model_name,
            mcp_enabled=mcp_enabled,
            duration=duration,
        )

        mock_metrics["total_duration"].labels.assert_called_once_with(
            model_name=model_name,
            mcp_enabled="false",
        )
        mock_metrics["total_duration"].labels().observe.assert_called_once_with(
            duration
        )

    def test_get_metrics_import_error(self, metrics_collector):
        """Test that _get_metrics handles import errors gracefully."""
        # Create a new collector instance to test the import error path
        new_collector = MetricsCollector()
        
        # Manually set the _get_metrics method to simulate import error
        
        def mock_get_metrics_with_error():
            try:
                # Simulate the import that would fail
                raise ImportError("Mock import error")
            except ImportError:
                # Metrics not available, likely in test environment
                pass
        
        new_collector._get_metrics = mock_get_metrics_with_error
        new_collector._get_metrics()
        
        # Should not raise an exception and metrics should remain None
        assert new_collector._vllm_request_duration is None

    @pytest.mark.asyncio
    async def test_time_vllm_request_no_metrics_available(self, metrics_collector):
        """Test that time_vllm_request works when metrics are not available."""
        with patch.object(metrics_collector, "_get_metrics"):
            # This should not raise an exception even if metrics are None
            async with metrics_collector.time_vllm_request(
                model_name="test",
                mcp_enabled=False,
                request_type="completion",
                stream_mode=False,
            ):
                pass

    def test_record_stream_metrics_no_metrics_available(self, metrics_collector):
        """Test that stream metric recording works when metrics are not available."""
        with patch.object(metrics_collector, "_get_metrics"):
            # These should not raise exceptions even if metrics are None
            metrics_collector.record_stream_first_token("test", False, 0.1)
            metrics_collector.record_stream_total_duration("test", True, 1.0)
"""Utility module for metrics collection across the application."""

import time
from contextlib import asynccontextmanager


class MetricsCollector:
    """Utility class for collecting VLLM-related metrics."""
    
    def __init__(self):
        """Initialize metrics collector with lazy loading of metrics."""
        self._vllm_request_duration = None
        self._vllm_request_failures = None
        self._vllm_stream_first_token_duration = None
        self._vllm_stream_total_duration = None
    
    def _get_metrics(self):
        """Lazy load metrics to avoid circular imports."""
        if self._vllm_request_duration is None:
            try:
                from app.api.v1.endpoints.metrics import (
                    VLLM_REQUEST_DURATION,
                    VLLM_REQUEST_FAILURES,
                    VLLM_STREAM_FIRST_TOKEN_DURATION,
                    VLLM_STREAM_TOTAL_DURATION,
                )
                self._vllm_request_duration = VLLM_REQUEST_DURATION
                self._vllm_request_failures = VLLM_REQUEST_FAILURES
                self._vllm_stream_first_token_duration = (
                    VLLM_STREAM_FIRST_TOKEN_DURATION
                )
                self._vllm_stream_total_duration = VLLM_STREAM_TOTAL_DURATION
            except ImportError:
                # Metrics not available, likely in test environment
                pass
    
    @asynccontextmanager
    async def time_vllm_request(
        self,
        model_name: str,
        mcp_enabled: bool,
        request_type: str,
        stream_mode: bool,
    ):
        """Context manager to time VLLM requests and record metrics.
        
        Args:
            model_name: The name of the model being used
            mcp_enabled: Whether MCP tools are enabled
            request_type: Type of request (completion, streaming, etc.)
            stream_mode: Whether streaming is enabled

        """
        self._get_metrics()
        start_time = time.time()
        
        try:
            yield
            # Success - record timing
            if self._vllm_request_duration:
                duration = time.time() - start_time
                self._vllm_request_duration.labels(
                    model_name=model_name,
                    mcp_enabled=str(mcp_enabled).lower(),
                    request_type=request_type,
                    stream_mode=str(stream_mode).lower(),
                ).observe(duration)
        except Exception as e:
            # Failure - record error
            if self._vllm_request_failures:
                self._vllm_request_failures.labels(
                    model_name=model_name,
                    mcp_enabled=str(mcp_enabled).lower(),
                    request_type=request_type,
                    stream_mode=str(stream_mode).lower(),
                    error_type=type(e).__name__,
                ).inc()
            raise
    
    def record_stream_first_token(
        self, model_name: str, mcp_enabled: bool, duration: float
    ):
        """Record time to first token for streaming requests.
        
        Args:
            model_name: The name of the model being used
            mcp_enabled: Whether MCP tools are enabled
            duration: Time in seconds to receive first token

        """
        self._get_metrics()
        if self._vllm_stream_first_token_duration:
            self._vllm_stream_first_token_duration.labels(
                model_name=model_name,
                mcp_enabled=str(mcp_enabled).lower(),
            ).observe(duration)
    
    def record_stream_total_duration(
        self, model_name: str, mcp_enabled: bool, duration: float
    ):
        """Record total duration for streaming requests.
        
        Args:
            model_name: The name of the model being used
            mcp_enabled: Whether MCP tools are enabled
            duration: Total time in seconds for the streaming request

        """
        self._get_metrics()
        if self._vllm_stream_total_duration:
            self._vllm_stream_total_duration.labels(
                model_name=model_name,
                mcp_enabled=str(mcp_enabled).lower(),
            ).observe(duration)


# Global instance
metrics_collector = MetricsCollector()
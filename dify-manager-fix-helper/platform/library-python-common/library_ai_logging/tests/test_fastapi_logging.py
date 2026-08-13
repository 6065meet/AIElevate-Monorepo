"""Additional tests for FastAPI JSON logging functionality."""

import json
import logging
from unittest.mock import Mock, patch

from library_ai_logging.logging_config import (
    FastAPIJSONFormatter,
    configure_fastapi_json_logging,
)


class TestFastAPIJSONFormatter:
    """Test cases for the FastAPIJSONFormatter class."""

    def test_format_basic_log_record(self):
        """Test formatting a basic log record."""
        # Mock span with no trace context
        mock_span_context = Mock()
        mock_span_context.trace_id = 0
        mock_span_context.span_id = 0
        mock_span = Mock()
        mock_span.get_span_context.return_value = mock_span_context

        with patch(
            'library_ai_logging.logging_config.get_current_span',
            return_value=mock_span
        ):
            formatter = FastAPIJSONFormatter("test-service")
            
            record = logging.LogRecord(
                name="uvicorn.access",
                level=logging.INFO,
                pathname="",
                lineno=0,
                msg="Test message",
                args=(),
                exc_info=None
            )
            
            result = formatter.format(record)
            log_data = json.loads(result)
            
            # Verify required fields
            assert log_data["service"] == "test-service"
            assert log_data["event"] == "Test message"
            assert log_data["level"] == "INFO"
            assert log_data["message"] == "Test message"
            assert "timestamp" in log_data
            assert "requestId" in log_data
            assert log_data["userId"] is None
            assert log_data["metadata"] == {}

    def test_format_with_trace_context(self):
        """Test formatting with OpenTelemetry trace context."""
        # Mock span with trace context
        mock_span_context = Mock()
        mock_span_context.trace_id = 0x12345678901234567890123456789012
        mock_span_context.span_id = 0x1234567890123456
        mock_span = Mock()
        mock_span.get_span_context.return_value = mock_span_context

        with patch(
            'library_ai_logging.logging_config.get_current_span',
            return_value=mock_span
        ):
            formatter = FastAPIJSONFormatter("test-service")
            
            record = logging.LogRecord(
                name="uvicorn.access",
                level=logging.INFO,
                pathname="",
                lineno=0,
                msg="Test message with trace",
                args=(),
                exc_info=None
            )
            
            result = formatter.format(record)
            log_data = json.loads(result)
            
            # Verify trace fields are included
            assert log_data["trace_id"] == "12345678901234567890123456789012"
            assert log_data["span_id"] == "1234567890123456"


class TestConfigureFastAPIJSONLogging:
    """Test cases for the configure_fastapi_json_logging function."""

    @patch('library_ai_logging.logging_config.logging.getLogger')
    def test_configures_uvicorn_loggers(self, mock_get_logger):
        """Test that all uvicorn loggers are configured correctly."""
        # Create mock loggers
        mock_uvicorn_logger = Mock()
        mock_uvicorn_access_logger = Mock()
        mock_uvicorn_error_logger = Mock()
        
        # Configure mock to return different loggers based on name
        logger_map = {
            "uvicorn": mock_uvicorn_logger,
            "uvicorn.access": mock_uvicorn_access_logger,
            "uvicorn.error": mock_uvicorn_error_logger,
        }
        
        def get_logger_side_effect(name):
            return logger_map.get(name, Mock())
        
        mock_get_logger.side_effect = get_logger_side_effect
        
        # Call the function
        configure_fastapi_json_logging("test-service")
        
        # Verify all loggers were configured
        assert mock_get_logger.call_count == 3
        mock_get_logger.assert_any_call("uvicorn")
        mock_get_logger.assert_any_call("uvicorn.access")
        mock_get_logger.assert_any_call("uvicorn.error")
        
        # Verify handlers were cleared and new ones added
        mock_uvicorn_logger.handlers.clear.assert_called_once()
        mock_uvicorn_access_logger.handlers.clear.assert_called_once()
        mock_uvicorn_error_logger.handlers.clear.assert_called_once()
        
        # Verify handlers were added
        mock_uvicorn_logger.addHandler.assert_called_once()
        mock_uvicorn_access_logger.addHandler.assert_called_once()
        mock_uvicorn_error_logger.addHandler.assert_called_once()
        
        # Verify log levels were set
        mock_uvicorn_logger.setLevel.assert_called_once_with(logging.INFO)
        mock_uvicorn_access_logger.setLevel.assert_called_once_with(logging.INFO)
        mock_uvicorn_error_logger.setLevel.assert_called_once_with(logging.INFO)
        
        # Verify propagate was disabled
        assert mock_uvicorn_logger.propagate is False
        assert mock_uvicorn_access_logger.propagate is False
        assert mock_uvicorn_error_logger.propagate is False

    @patch('library_ai_logging.logging_config.logging.getLogger')
    def test_creates_json_formatter_with_service_name(self, mock_get_logger):
        """Test that JSON formatter is created with correct service name."""
        mock_logger = Mock()
        mock_get_logger.return_value = mock_logger
        
        service_name = "my-test-service"
        configure_fastapi_json_logging(service_name)
        
        # Verify that addHandler was called with a handler that has our formatter
        mock_logger.addHandler.assert_called()
        handler = mock_logger.addHandler.call_args[0][0]
        formatter = handler.formatter
        
        # Verify the formatter is our custom FastAPIJSONFormatter
        assert isinstance(formatter, FastAPIJSONFormatter)
        assert formatter.service_name == service_name

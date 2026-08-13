"""Unit tests for the logging_config module."""

import os
import uuid
from datetime import datetime
from unittest.mock import Mock, patch

import pytest
from opentelemetry.trace import SpanContext, TraceFlags
from opentelemetry.trace.span import Span

from library_ai_logging.logging_config import (
    _get_log_level_from_env,
    add_custom_fields,
    setup_logging,
)


@pytest.fixture
def mock_span_context():
    """Create a mock span context with trace and span IDs."""
    return SpanContext(
        trace_id=0x12345678901234567890123456789012,
        span_id=0x1234567890123456,
        is_remote=False,
        trace_flags=TraceFlags(0x01),
    )


@pytest.fixture
def mock_span(mock_span_context):
    """Create a mock span with context."""
    span = Mock(spec=Span)
    span.get_span_context.return_value = mock_span_context
    return span


@pytest.fixture
def mock_span_no_context():
    """Create a mock span with no trace context."""
    span_context = SpanContext(
        trace_id=0x0,
        span_id=0x0,
        is_remote=False,
        trace_flags=TraceFlags(0x00),
    )
    span = Mock(spec=Span)
    span.get_span_context.return_value = span_context
    return span


class TestAddCustomFields:
    """Test cases for the add_custom_fields function."""

    def test_adds_required_fields(self, mock_span_no_context):
        """Test that required fields are added to log entries."""
        with patch(
            "library_ai_logging.logging_config.get_current_span",
            return_value=mock_span_no_context,
        ):
            event_dict = {"service": "test-service", "event": "test message"}
            result = add_custom_fields(None, "info", event_dict)

            assert "timestamp" in result
            assert "level" in result
            assert "message" in result
            assert "requestId" in result
            assert "userId" in result
            assert "metadata" in result

    def test_metadata_sanitizes_sensitive_fields(self, mock_span_no_context):
        """Test that sensitive fields in metadata are redacted."""
        with patch(
            "library_ai_logging.logging_config.get_current_span",
            return_value=mock_span_no_context,
        ):
            metadata = {
                "password": "supersecret",
                "nested": {
                    "api_key": "abc123",
                    "refresh_token": "abc"
                },
                "non_secret": "keep_this"
            }

            event_dict = {"service": "test-service", "metadata": metadata}
            result = add_custom_fields(None, "info", event_dict)

            assert result["metadata"]["password"] == "***REDACTED***"
            assert result["metadata"]["nested"]["api_key"] == "***REDACTED***"
            assert result["metadata"]["nested"]["refresh_token"] == "***REDACTED***"
            assert result["metadata"]["non_secret"] == "keep_this"

    def test_timestamp_format(self, mock_span_no_context):
        """Test that timestamp is in the correct ISO format."""
        with patch(
            "library_ai_logging.logging_config.get_current_span",
            return_value=mock_span_no_context,
        ):
            event_dict = {"service": "test-service"}
            result = add_custom_fields(None, "info", event_dict)

            timestamp = result["timestamp"]
            # Verify it's a valid ISO format with timezone
            datetime.fromisoformat(timestamp)

    def test_level_uppercase(self, mock_span_no_context):
        """Test that log level is converted to uppercase."""
        with patch(
            "library_ai_logging.logging_config.get_current_span",
            return_value=mock_span_no_context,
        ):
            event_dict = {"service": "test-service"}
            result = add_custom_fields(None, "debug", event_dict)

            assert result["level"] == "DEBUG"

    def test_message_from_event(self, mock_span_no_context):
        """Test that message is extracted from event field."""
        with patch(
            "library_ai_logging.logging_config.get_current_span",
            return_value=mock_span_no_context,
        ):
            event_dict = {"service": "test-service", "event": "test message"}
            result = add_custom_fields(None, "info", event_dict)

            assert result["message"] == "test message"

    def test_message_defaults_to_empty(self, mock_span_no_context):
        """Test that message defaults to empty string when event is missing."""
        with patch(
            "library_ai_logging.logging_config.get_current_span",
            return_value=mock_span_no_context,
        ):
            event_dict = {"service": "test-service"}
            result = add_custom_fields(None, "info", event_dict)

            assert result["message"] == ""

    def test_service_required(self, mock_span_no_context):
        """Test that service field is required and raises ValueError if missing."""
        with patch(
            "library_ai_logging.logging_config.get_current_span",
            return_value=mock_span_no_context,
        ):
            event_dict = {}

            with pytest.raises(ValueError, match="Logging requires a 'service' field"):
                add_custom_fields(None, "info", event_dict)

    def test_request_id_generation(self, mock_span_no_context):
        """Test that requestId is generated when missing."""
        with patch(
            "library_ai_logging.logging_config.get_current_span",
            return_value=mock_span_no_context,
        ):
            event_dict = {"service": "test-service"}
            result = add_custom_fields(None, "info", event_dict)

            assert "requestId" in result
            # Verify it's a valid UUID
            uuid.UUID(result["requestId"])

    def test_request_id_preserved(self, mock_span_no_context):
        """Test that existing requestId is preserved."""
        with patch(
            "library_ai_logging.logging_config.get_current_span",
            return_value=mock_span_no_context,
        ):
            existing_id = "existing-request-id"
            event_dict = {"service": "test-service", "requestId": existing_id}
            result = add_custom_fields(None, "info", event_dict)

            assert result["requestId"] == existing_id

    def test_user_id_defaults_to_none(self, mock_span_no_context):
        """Test that userId defaults to None when missing."""
        with patch(
            "library_ai_logging.logging_config.get_current_span",
            return_value=mock_span_no_context,
        ):
            event_dict = {"service": "test-service"}
            result = add_custom_fields(None, "info", event_dict)

            assert result["userId"] is None

    def test_user_id_preserved(self, mock_span_no_context):
        """Test that existing userId is preserved."""
        with patch(
            "library_ai_logging.logging_config.get_current_span",
            return_value=mock_span_no_context,
        ):
            user_id = "user123"
            event_dict = {"service": "test-service", "userId": user_id}
            result = add_custom_fields(None, "info", event_dict)

            assert result["userId"] == user_id

    def test_metadata_defaults_to_empty_dict(self, mock_span_no_context):
        """Test that metadata defaults to empty dict when missing."""
        with patch(
            "library_ai_logging.logging_config.get_current_span",
            return_value=mock_span_no_context,
        ):
            event_dict = {"service": "test-service"}
            result = add_custom_fields(None, "info", event_dict)

            assert result["metadata"] == {}

    def test_metadata_preserved(self, mock_span_no_context):
        """Test that existing metadata is preserved."""
        with patch(
            "library_ai_logging.logging_config.get_current_span",
            return_value=mock_span_no_context,
        ):
            metadata = {"key": "value"}
            event_dict = {"service": "test-service", "metadata": metadata}
            result = add_custom_fields(None, "info", event_dict)

            assert result["metadata"] == metadata

    def test_otel_trace_ids_added(self, mock_span):
        """Test that OpenTelemetry trace and span IDs are added when available."""
        with patch(
            "library_ai_logging.logging_config.get_current_span", return_value=mock_span
        ):
            event_dict = {"service": "test-service"}
            result = add_custom_fields(None, "info", event_dict)

            assert "trace_id" in result
            assert "span_id" in result
            assert result["trace_id"] == "12345678901234567890123456789012"
            assert result["span_id"] == "1234567890123456"

    def test_otel_trace_ids_not_added_when_missing(self, mock_span_no_context):
        """Test that trace IDs are not added when span context has no trace."""
        with patch(
            "library_ai_logging.logging_config.get_current_span",
            return_value=mock_span_no_context,
        ):
            event_dict = {"service": "test-service"}
            result = add_custom_fields(None, "info", event_dict)

            assert "trace_id" not in result
            assert "span_id" not in result

    def test_service_boundlogger_extraction_from_context(self, mock_span_no_context):
        """Test that service name is extracted from BoundLogger _context."""
        with patch(
            "library_ai_logging.logging_config.get_current_span",
            return_value=mock_span_no_context,
        ):
            # Mock BoundLogger with _context
            mock_logger = Mock()
            mock_logger.__class__.__name__ = "BoundLogger"
            mock_logger._context = {"service": "extracted-service"}

            event_dict = {"service": mock_logger}
            result = add_custom_fields(None, "info", event_dict)

            assert result["service"] == "extracted-service"

    def test_service_boundlogger_extraction_from_initial_values(
        self, mock_span_no_context
    ):
        """Test that service name is extracted from BoundLogger initial_values."""
        with patch(
            "library_ai_logging.logging_config.get_current_span",
            return_value=mock_span_no_context,
        ):
            # Mock BoundLogger with initial_values
            mock_logger = Mock()
            mock_logger.__class__.__name__ = "BoundLogger"
            mock_logger.initial_values = {"service": "initial-service"}

            # Remove _context to test fallback
            if hasattr(mock_logger, "_context"):
                delattr(mock_logger, "_context")

            event_dict = {"service": mock_logger}
            result = add_custom_fields(None, "info", event_dict)

            assert result["service"] == "initial-service"

    def test_service_boundlogger_extraction_failure(self, mock_span_no_context):
        """Test that ValueError is raised when BoundLogger has no service field."""
        with patch(
            "library_ai_logging.logging_config.get_current_span",
            return_value=mock_span_no_context,
        ):
            # Mock BoundLogger without service in either location
            mock_logger = Mock()
            mock_logger.__class__.__name__ = "BoundLogger"

            # Remove attributes to force failure
            if hasattr(mock_logger, "_context"):
                delattr(mock_logger, "_context")
            if hasattr(mock_logger, "initial_values"):
                delattr(mock_logger, "initial_values")

            event_dict = {"service": mock_logger}

            with pytest.raises(
                ValueError, match="Cannot extract service name from BoundLogger object"
            ):
                add_custom_fields(None, "info", event_dict)

    def test_service_non_string_conversion(self, mock_span_no_context):
        """Test that non-string service values are converted to string."""
        with patch(
            "library_ai_logging.logging_config.get_current_span",
            return_value=mock_span_no_context,
        ):
            # Use an integer as service (non-string, non-BoundLogger)
            event_dict = {"service": 12345}
            result = add_custom_fields(None, "info", event_dict)

            assert result["service"] == "12345"
            assert isinstance(result["service"], str)


class TestGetLogLevelFromEnv:
    """Test cases for the _get_log_level_from_env function."""

    def test_log_level_from_env_debug(self):
        """Test that LOG_LEVEL=DEBUG sets DEBUG level."""
        with patch.dict(os.environ, {"LOG_LEVEL": "DEBUG"}, clear=False):
            assert _get_log_level_from_env() == 10  # logging.DEBUG

    def test_log_level_from_env_info(self):
        """Test that LOG_LEVEL=INFO sets INFO level."""
        with patch.dict(os.environ, {"LOG_LEVEL": "INFO"}, clear=False):
            assert _get_log_level_from_env() == 20  # logging.INFO

    def test_log_level_from_env_warning(self):
        """Test that LOG_LEVEL=WARNING sets WARNING level."""
        with patch.dict(os.environ, {"LOG_LEVEL": "WARNING"}, clear=False):
            assert _get_log_level_from_env() == 30  # logging.WARNING

    def test_log_level_from_env_warn_alias(self):
        """Test that LOG_LEVEL=WARN sets WARNING level."""
        with patch.dict(os.environ, {"LOG_LEVEL": "WARN"}, clear=False):
            assert _get_log_level_from_env() == 30  # logging.WARNING

    def test_log_level_from_env_error(self):
        """Test that LOG_LEVEL=ERROR sets ERROR level."""
        with patch.dict(os.environ, {"LOG_LEVEL": "ERROR"}, clear=False):
            assert _get_log_level_from_env() == 40  # logging.ERROR

    def test_log_level_from_env_critical(self):
        """Test that LOG_LEVEL=CRITICAL sets CRITICAL level."""
        with patch.dict(os.environ, {"LOG_LEVEL": "CRITICAL"}, clear=False):
            assert _get_log_level_from_env() == 50  # logging.CRITICAL

    def test_log_level_from_env_fatal_alias(self):
        """Test that LOG_LEVEL=FATAL sets CRITICAL level."""
        with patch.dict(os.environ, {"LOG_LEVEL": "FATAL"}, clear=False):
            assert _get_log_level_from_env() == 50  # logging.CRITICAL

    def test_log_level_case_insensitive(self):
        """Test that LOG_LEVEL is case insensitive."""
        with patch.dict(os.environ, {"LOG_LEVEL": "debug"}, clear=False):
            assert _get_log_level_from_env() == 10  # logging.DEBUG

    def test_debug_env_true(self):
        """Test that DEBUG=true sets DEBUG level."""
        with patch.dict(os.environ, {"DEBUG": "true"}, clear=True):
            assert _get_log_level_from_env() == 10  # logging.DEBUG

    def test_debug_env_1(self):
        """Test that DEBUG=1 sets DEBUG level."""
        with patch.dict(os.environ, {"DEBUG": "1"}, clear=True):
            assert _get_log_level_from_env() == 10  # logging.DEBUG

    def test_debug_env_yes(self):
        """Test that DEBUG=yes sets DEBUG level."""
        with patch.dict(os.environ, {"DEBUG": "yes"}, clear=True):
            assert _get_log_level_from_env() == 10  # logging.DEBUG

    def test_debug_env_on(self):
        """Test that DEBUG=on sets DEBUG level."""
        with patch.dict(os.environ, {"DEBUG": "on"}, clear=True):
            assert _get_log_level_from_env() == 10  # logging.DEBUG

    def test_debug_env_false(self):
        """Test that DEBUG=false does not set DEBUG level."""
        with patch.dict(os.environ, {"DEBUG": "false"}, clear=True):
            assert _get_log_level_from_env() == 20  # logging.INFO

    def test_invalid_log_level(self):
        """Test that invalid LOG_LEVEL falls back to checking DEBUG."""
        with patch.dict(
            os.environ, {"LOG_LEVEL": "INVALID", "DEBUG": "true"}, clear=True
        ):
            assert _get_log_level_from_env() == 10  # logging.DEBUG

    def test_no_env_vars_defaults_to_info(self):
        """Test that no environment variables defaults to INFO level."""
        with patch.dict(os.environ, {}, clear=True):
            assert _get_log_level_from_env() == 20  # logging.INFO

    def test_log_level_precedence_over_debug(self):
        """Test that LOG_LEVEL takes precedence over DEBUG env var."""
        with patch.dict(
            os.environ, {"LOG_LEVEL": "ERROR", "DEBUG": "true"}, clear=True
        ):
            assert _get_log_level_from_env() == 40  # logging.ERROR


class TestSetupLogging:
    """Test cases for the setup_logging function."""

    @patch("library_ai_logging.logging_config._get_log_level_from_env")
    @patch("library_ai_logging.logging_config.logging.basicConfig")
    @patch("library_ai_logging.logging_config.structlog.configure")
    @patch("library_ai_logging.logging_config.structlog.get_logger")
    def test_setup_logging_uses_env_log_level(
        self, mock_get_logger, mock_configure, mock_basic_config, mock_get_log_level
    ):
        """Test that setup_logging uses the log level from environment."""
        mock_logger = Mock()
        mock_get_logger.return_value = mock_logger
        mock_get_log_level.return_value = 10  # DEBUG level

        service_name = "test-service"
        result = setup_logging(service_name)

        # Verify environment log level is used
        mock_get_log_level.assert_called_once()

        # Verify basic logging configuration with env level
        mock_basic_config.assert_called_once()
        call_args = mock_basic_config.call_args[1]
        assert call_args["level"] == 10  # DEBUG from mock
        assert call_args["format"] == "%(message)s"

        # Verify structlog configuration
        mock_configure.assert_called_once()
        config_args = mock_configure.call_args[1]
        assert "processors" in config_args
        assert len(config_args["processors"]) == 3

        # Verify logger is bound to service
        mock_get_logger.assert_called_once_with(service=service_name)
        assert result == mock_logger

    @patch("library_ai_logging.logging_config._get_log_level_from_env")
    @patch("library_ai_logging.logging_config.logging.basicConfig")
    @patch("library_ai_logging.logging_config.structlog.configure")
    @patch("library_ai_logging.logging_config.structlog.get_logger")
    def test_setup_logging_returns_bound_logger(
        self, mock_get_logger, mock_configure, mock_basic_config, mock_get_log_level
    ):
        """Test that setup_logging returns a logger bound to the service name."""
        mock_logger = Mock()
        mock_get_logger.return_value = mock_logger
        mock_get_log_level.return_value = 20  # INFO level

        service_name = "my-service"
        result = setup_logging(service_name)

        mock_get_logger.assert_called_once_with(service=service_name)
        assert result == mock_logger
        

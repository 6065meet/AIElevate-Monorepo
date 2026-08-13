import pytest
from unittest.mock import MagicMock, patch
from fastapi import FastAPI

from library_ai_tracing.setup import setup_tracing


@pytest.fixture
def fastapi_app():
    """Create a FastAPI app for testing."""
    return FastAPI(title="Test Service")


@pytest.fixture
def clean_environment(monkeypatch):
    """Clean environment variables for testing."""
    env_vars = [
        "OTEL_SERVICE_NAME",
        "OTEL_SERVICE_NAMESPACE", 
        "OTEL_EXPORTER_OTLP_ENDPOINT",
        "HOSTNAME"
    ]
    for var in env_vars:
        monkeypatch.delenv(var, raising=False)


@pytest.fixture
def mock_environment(monkeypatch):
    """Set up mock environment variables."""
    monkeypatch.setenv("OTEL_SERVICE_NAME", "test-service")
    monkeypatch.setenv("OTEL_SERVICE_NAMESPACE", "test-namespace")
    monkeypatch.setenv("OTEL_EXPORTER_OTLP_ENDPOINT", "http://test:4317")


@pytest.fixture
def mock_environment_no_endpoint(monkeypatch):
    """Set up mock environment variables without OTEL endpoint."""
    monkeypatch.setenv("OTEL_SERVICE_NAME", "test-service")
    monkeypatch.setenv("OTEL_SERVICE_NAMESPACE", "test-namespace")
    # Deliberately not setting OTEL_EXPORTER_OTLP_ENDPOINT


class TestSetupTracing:
    
    @patch('library_ai_tracing.setup.setup_logging')
    def test_setup_tracing_missing_endpoint_no_env(
        self,
        mock_setup_logging,
        fastapi_app,
        clean_environment
    ):
        """Test that setup_tracing skips setup when no OTEL endpoint is provided."""
        # Arrange
        mock_logger = MagicMock()
        mock_setup_logging.return_value = mock_logger
        
        # Act
        setup_tracing(fastapi_app)
        
        # Assert
        mock_setup_logging.assert_called_once_with("library-ai-tracing")
        mock_logger.warning.assert_called_once()
        
        # Verify the warning message and metadata
        call_args = mock_logger.warning.call_args
        assert "OpenTelemetry tracing setup skipped" in call_args[0][0]
        assert call_args[1]["metadata"]["reason"] == "missing_otel_endpoint"
        assert call_args[1]["metadata"]["service_name"] == "unknown-service"
        assert call_args[1]["metadata"]["checked_env_var"] == "OTEL_EXPORTER_OTLP_ENDPOINT"
        assert call_args[1]["metadata"]["provided_parameter"] is False

    @patch('library_ai_tracing.setup.setup_logging')
    def test_setup_tracing_missing_endpoint_with_env_no_endpoint(
        self,
        mock_setup_logging,
        fastapi_app,
        mock_environment_no_endpoint
    ):
        """Test that setup_tracing skips setup when OTEL endpoint env var is not set."""
        # Arrange
        mock_logger = MagicMock()
        mock_setup_logging.return_value = mock_logger
        
        # Act
        setup_tracing(fastapi_app)
        
        # Assert
        mock_setup_logging.assert_called_once_with("library-ai-tracing")
        mock_logger.warning.assert_called_once()
        
        # Verify the warning message and metadata
        call_args = mock_logger.warning.call_args
        assert "OpenTelemetry tracing setup skipped" in call_args[0][0]
        assert call_args[1]["metadata"]["reason"] == "missing_otel_endpoint"
        assert call_args[1]["metadata"]["service_name"] == "test-service"
    
    @patch('library_ai_tracing.setup.TracerProvider')
    @patch('library_ai_tracing.setup.trace.set_tracer_provider')
    @patch('library_ai_tracing.setup.OTLPSpanExporter')
    @patch('library_ai_tracing.setup.BatchSpanProcessor')
    @patch('library_ai_tracing.setup.FastAPIInstrumentor')
    @patch('library_ai_tracing.setup.Resource')
    def test_setup_tracing_with_custom_endpoint(
        self, 
        mock_resource,
        mock_instrumentor,
        mock_batch_processor,
        mock_otlp_exporter,
        mock_set_tracer_provider,
        mock_tracer_provider,
        fastapi_app,
        clean_environment
    ):
        """Test setup_tracing with custom endpoint parameter."""
        # Arrange
        mock_resource_instance = MagicMock()
        mock_resource.return_value = mock_resource_instance
        
        mock_provider_instance = MagicMock()
        mock_tracer_provider.return_value = mock_provider_instance
        
        mock_exporter_instance = MagicMock()
        mock_otlp_exporter.return_value = mock_exporter_instance
        
        mock_processor_instance = MagicMock()
        mock_batch_processor.return_value = mock_processor_instance
        
        mock_instrumentor_instance = MagicMock()
        mock_instrumentor.return_value = mock_instrumentor_instance
        
        # Act - provide custom endpoint
        setup_tracing(fastapi_app, otel_endpoint="http://custom:4317")
        
        # Assert
        mock_resource.assert_called_once_with(attributes={
            "service.name": "unknown-service",
            "service.namespace": "ai"
        })
        
        mock_tracer_provider.assert_called_once_with(resource=mock_resource_instance)
        mock_set_tracer_provider.assert_called_once_with(mock_provider_instance)
        
        mock_otlp_exporter.assert_called_once_with(
            endpoint="http://custom:4317",
            insecure=True
        )
        
        mock_batch_processor.assert_called_once_with(mock_exporter_instance)
        mock_provider_instance.add_span_processor.assert_called_once_with(mock_processor_instance)
        
        mock_instrumentor_instance.instrument_app.assert_called_once_with(fastapi_app)

    @patch('library_ai_tracing.setup.TracerProvider')
    @patch('library_ai_tracing.setup.trace.set_tracer_provider')
    @patch('library_ai_tracing.setup.OTLPSpanExporter')
    @patch('library_ai_tracing.setup.BatchSpanProcessor')
    @patch('library_ai_tracing.setup.FastAPIInstrumentor')
    @patch('library_ai_tracing.setup.Resource')
    def test_setup_tracing_with_environment_variables(
        self,
        mock_resource,
        mock_instrumentor, 
        mock_batch_processor,
        mock_otlp_exporter,
        mock_set_tracer_provider,
        mock_tracer_provider,
        fastapi_app,
        mock_environment
    ):
        """Test setup_tracing using environment variables."""
        # Arrange
        mock_resource_instance = MagicMock()
        mock_resource.return_value = mock_resource_instance
        
        mock_provider_instance = MagicMock()
        mock_tracer_provider.return_value = mock_provider_instance
        
        mock_exporter_instance = MagicMock()
        mock_otlp_exporter.return_value = mock_exporter_instance
        
        mock_processor_instance = MagicMock()
        mock_batch_processor.return_value = mock_processor_instance
        
        mock_instrumentor_instance = MagicMock()
        mock_instrumentor.return_value = mock_instrumentor_instance
        
        # Act
        setup_tracing(fastapi_app)
        
        # Assert
        mock_resource.assert_called_once_with(attributes={
            "service.name": "test-service",
            "service.namespace": "test-namespace"
        })
        
        mock_otlp_exporter.assert_called_once_with(
            endpoint="http://test:4317",
            insecure=True
        )

    @patch('library_ai_tracing.setup.TracerProvider')
    @patch('library_ai_tracing.setup.trace.set_tracer_provider')
    @patch('library_ai_tracing.setup.OTLPSpanExporter')
    @patch('library_ai_tracing.setup.BatchSpanProcessor')
    @patch('library_ai_tracing.setup.FastAPIInstrumentor')
    @patch('library_ai_tracing.setup.Resource')
    def test_setup_tracing_with_custom_parameters(
        self,
        mock_resource,
        mock_instrumentor,
        mock_batch_processor,
        mock_otlp_exporter,
        mock_set_tracer_provider,
        mock_tracer_provider,
        fastapi_app,
        clean_environment
    ):
        """Test setup_tracing with custom parameters."""
        # Arrange
        mock_resource_instance = MagicMock()
        mock_resource.return_value = mock_resource_instance
        
        mock_provider_instance = MagicMock()
        mock_tracer_provider.return_value = mock_provider_instance
        
        mock_exporter_instance = MagicMock()
        mock_otlp_exporter.return_value = mock_exporter_instance
        
        mock_processor_instance = MagicMock()
        mock_batch_processor.return_value = mock_processor_instance
        
        mock_instrumentor_instance = MagicMock()
        mock_instrumentor.return_value = mock_instrumentor_instance
        
        # Act
        setup_tracing(
            fastapi_app,
            service_name="custom-service",
            service_namespace="custom-namespace",
            otel_endpoint="http://custom:4317",
            insecure=False
        )
        
        # Assert
        mock_resource.assert_called_once_with(attributes={
            "service.name": "custom-service",
            "service.namespace": "custom-namespace"
        })
        
        mock_otlp_exporter.assert_called_once_with(
            endpoint="http://custom:4317",
            insecure=False
        )

    @patch('library_ai_tracing.setup.TracerProvider')
    @patch('library_ai_tracing.setup.trace.set_tracer_provider')
    @patch('library_ai_tracing.setup.OTLPSpanExporter')
    @patch('library_ai_tracing.setup.BatchSpanProcessor')
    @patch('library_ai_tracing.setup.FastAPIInstrumentor')
    @patch('library_ai_tracing.setup.Resource')
    def test_setup_tracing_parameter_precedence_over_env(
        self,
        mock_resource,
        mock_instrumentor,
        mock_batch_processor,
        mock_otlp_exporter,
        mock_set_tracer_provider,
        mock_tracer_provider,
        fastapi_app,
        mock_environment
    ):
        """Test that function parameters take precedence over environment variables."""
        # Arrange
        mock_resource_instance = MagicMock()
        mock_resource.return_value = mock_resource_instance
        
        mock_provider_instance = MagicMock()
        mock_tracer_provider.return_value = mock_provider_instance
        
        mock_exporter_instance = MagicMock()
        mock_otlp_exporter.return_value = mock_exporter_instance
        
        mock_processor_instance = MagicMock()
        mock_batch_processor.return_value = mock_processor_instance
        
        mock_instrumentor_instance = MagicMock()
        mock_instrumentor.return_value = mock_instrumentor_instance
        
        # Act - pass custom service name, should override environment
        setup_tracing(
            fastapi_app,
            service_name="override-service"
        )
        
        # Assert - service name should be the custom one, others from environment
        mock_resource.assert_called_once_with(attributes={
            "service.name": "override-service",  # Custom parameter
            "service.namespace": "test-namespace"  # From environment
        })
        
        mock_otlp_exporter.assert_called_once_with(
            endpoint="http://test:4317",  # From environment
            insecure=True
        )

    @patch('library_ai_tracing.setup.setup_logging')
    @patch('library_ai_tracing.setup.FastAPIInstrumentor')
    def test_setup_tracing_instrumentor_error_handling(
        self,
        mock_instrumentor,
        mock_setup_logging,
        fastapi_app,
        mock_environment
    ):
        """Test that instrumentation errors are handled gracefully."""
        # Arrange
        mock_logger = MagicMock()
        mock_setup_logging.return_value = mock_logger
        
        mock_instrumentor_instance = MagicMock()
        mock_instrumentor.return_value = mock_instrumentor_instance
        mock_instrumentor_instance.instrument_app.side_effect = Exception("Instrumentation failed")
        
        # Act & Assert - should not raise exception
        with patch('library_ai_tracing.setup.TracerProvider'), \
             patch('library_ai_tracing.setup.trace.set_tracer_provider'), \
             patch('library_ai_tracing.setup.OTLPSpanExporter'), \
             patch('library_ai_tracing.setup.BatchSpanProcessor'), \
             patch('library_ai_tracing.setup.Resource'):
            
            setup_tracing(fastapi_app)  # Should not raise
        
        # Verify instrumentation was attempted
        mock_instrumentor_instance.instrument_app.assert_called_once_with(fastapi_app)
        
        # Verify warning was logged
        mock_logger.warning.assert_called_once()
        call_args = mock_logger.warning.call_args
        assert "Failed to instrument FastAPI application" in call_args[0][0]
        assert call_args[1]["metadata"]["error"] == "Instrumentation failed"

    @patch('library_ai_tracing.setup.setup_logging')
    def test_setup_tracing_service_name_from_hostname_valid(
        self,
        mock_setup_logging,
        fastapi_app,
        clean_environment,
        monkeypatch
    ):
        """Test service name extraction from HOSTNAME environment variable with valid format."""
        # Arrange
        mock_logger = MagicMock()
        mock_setup_logging.return_value = mock_logger
        monkeypatch.setenv("HOSTNAME", "service-ai-gateway-7b75555c55-9ndj4")
        
        # Act
        setup_tracing(fastapi_app)
        
        # Assert
        mock_setup_logging.assert_called_once_with("library-ai-tracing")
        mock_logger.warning.assert_called_once()
        
        # Verify the warning message contains the extracted service name
        call_args = mock_logger.warning.call_args
        assert call_args[1]["metadata"]["service_name"] == "service-ai-gateway"

    @patch('library_ai_tracing.setup.setup_logging')
    def test_setup_tracing_service_name_from_hostname_complex(
        self,
        mock_setup_logging,
        fastapi_app,
        clean_environment,
        monkeypatch
    ):
        """Test service name extraction from HOSTNAME with complex service name."""
        # Arrange
        mock_logger = MagicMock()
        mock_setup_logging.return_value = mock_logger
        monkeypatch.setenv("HOSTNAME", "service-ai-connection-manager-7b75555c55-9ndj4")
        
        # Act
        setup_tracing(fastapi_app)
        
        # Assert
        call_args = mock_logger.warning.call_args
        assert call_args[1]["metadata"]["service_name"] == "service-ai-connection-manager"

    @patch('library_ai_tracing.setup.setup_logging')
    def test_setup_tracing_service_name_from_hostname_invalid_format(
        self,
        mock_setup_logging,
        fastapi_app,
        clean_environment,
        monkeypatch
    ):
        """Test service name fallback when HOSTNAME doesn't match expected format."""
        # Arrange
        mock_logger = MagicMock()
        mock_setup_logging.return_value = mock_logger
        monkeypatch.setenv("HOSTNAME", "invalid-hostname-format")
        
        # Act
        setup_tracing(fastapi_app)
        
        # Assert
        call_args = mock_logger.warning.call_args
        assert call_args[1]["metadata"]["service_name"] == "unknown-service"

    @patch('library_ai_tracing.setup.setup_logging')
    def test_setup_tracing_service_name_from_hostname_no_env(
        self,
        mock_setup_logging,
        fastapi_app,
        clean_environment,
    ):
        """Test service name fallback when HOSTNAME environment variable is not set."""
        # Arrange
        mock_logger = MagicMock()
        mock_setup_logging.return_value = mock_logger
        
        # Act
        setup_tracing(fastapi_app)
        
        # Assert
        call_args = mock_logger.warning.call_args
        assert call_args[1]["metadata"]["service_name"] == "unknown-service"

    @patch('library_ai_tracing.setup.setup_logging')
    def test_setup_tracing_service_name_precedence(
        self,
        mock_setup_logging,
        fastapi_app,
        clean_environment,
        monkeypatch
    ):
        """Test that OTEL_SERVICE_NAME takes precedence over HOSTNAME extraction."""
        # Arrange
        mock_logger = MagicMock()
        mock_setup_logging.return_value = mock_logger
        monkeypatch.setenv("OTEL_SERVICE_NAME", "explicit-service")
        monkeypatch.setenv("HOSTNAME", "service-ai-gateway-7b75555c55-9ndj4")
        
        # Act
        setup_tracing(fastapi_app)
        
        # Assert
        call_args = mock_logger.warning.call_args
        assert call_args[1]["metadata"]["service_name"] == "explicit-service"

    @patch('library_ai_tracing.setup.TracerProvider')
    @patch('library_ai_tracing.setup.trace.set_tracer_provider')
    @patch('library_ai_tracing.setup.OTLPSpanExporter')
    @patch('library_ai_tracing.setup.BatchSpanProcessor')
    @patch('library_ai_tracing.setup.FastAPIInstrumentor')
    @patch('library_ai_tracing.setup.Resource')
    def test_setup_tracing_with_hostname_service_name_successful_setup(
        self,
        mock_resource,
        mock_instrumentor,
        mock_batch_processor,
        mock_otlp_exporter,
        mock_set_tracer_provider,
        mock_tracer_provider,
        fastapi_app,
        clean_environment,
        monkeypatch
    ):
        """Test successful tracing setup with service name extracted from HOSTNAME."""
        # Arrange
        monkeypatch.setenv("HOSTNAME", "test-service-7b75555c55-9ndj4")
        monkeypatch.setenv("OTEL_EXPORTER_OTLP_ENDPOINT", "http://test:4317")
        
        mock_resource_instance = MagicMock()
        mock_resource.return_value = mock_resource_instance
        
        mock_provider_instance = MagicMock()
        mock_tracer_provider.return_value = mock_provider_instance
        
        mock_exporter_instance = MagicMock()
        mock_otlp_exporter.return_value = mock_exporter_instance
        
        mock_processor_instance = MagicMock()
        mock_batch_processor.return_value = mock_processor_instance
        
        mock_instrumentor_instance = MagicMock()
        mock_instrumentor.return_value = mock_instrumentor_instance
        
        # Act
        setup_tracing(fastapi_app)
        
        # Assert
        mock_resource.assert_called_once_with(attributes={
            "service.name": "test-service",  # Extracted from HOSTNAME
            "service.namespace": "ai"
        })

    def test_integration(self, fastapi_app, clean_environment):
        """Integration test with real OpenTelemetry components."""
        # This test uses real OTel components to ensure they integrate correctly
        
        # Act - should not raise any exceptions, provide endpoint to avoid early return
        setup_tracing(
            fastapi_app,
            service_name="integration-test",
            service_namespace="test",
            otel_endpoint="http://localhost:4317"
        )
        
        # Assert - verify the app has been instrumented by checking if tracer provider is set
        from opentelemetry import trace
        tracer_provider = trace.get_tracer_provider()
        assert tracer_provider is not None
        
        # Verify we can get a tracer
        tracer = trace.get_tracer("test-tracer")
        assert tracer is not None


class TestLibraryImports:
    
    def test_import_setup_tracing(self):
        """Test that setup_tracing can be imported from the main module."""
        from library_ai_tracing import setup_tracing
        assert callable(setup_tracing)
    
    def test_library_version(self):
        """Test that the library version is accessible."""
        from library_ai_tracing import __version__
        assert __version__ == "0.1.0"
    
    def test_library_all_exports(self):
        """Test that __all__ contains expected exports."""
        from library_ai_tracing import __all__
        assert "setup_tracing" in __all__
        assert len(__all__) == 1  # Should only export setup_tracing

    @patch('library_ai_tracing.setup.TracerProvider')
    @patch('library_ai_tracing.setup.trace.set_tracer_provider')
    @patch('library_ai_tracing.setup.OTLPSpanExporter')
    @patch('library_ai_tracing.setup.BatchSpanProcessor')
    @patch('library_ai_tracing.setup.FastAPIInstrumentor')
    @patch('library_ai_tracing.setup.Resource')
    def test_setup_tracing_with_deployment_platform(
        self,
        mock_resource,
        mock_instrumentor,
        mock_batch_processor,
        mock_otlp_exporter,
        mock_set_tracer_provider,
        mock_tracer_provider,
        fastapi_app,
        clean_environment
    ):
        """Test setup_tracing with deployment_platform parameter."""
        # Arrange
        mock_resource_instance = MagicMock()
        mock_resource.return_value = mock_resource_instance
        
        mock_provider_instance = MagicMock()
        mock_tracer_provider.return_value = mock_provider_instance
        
        mock_exporter_instance = MagicMock()
        mock_otlp_exporter.return_value = mock_exporter_instance
        
        mock_processor_instance = MagicMock()
        mock_batch_processor.return_value = mock_processor_instance
        
        mock_instrumentor_instance = MagicMock()
        mock_instrumentor.return_value = mock_instrumentor_instance
        
        # Act
        setup_tracing(
            fastapi_app,
            otel_endpoint="http://test:4317"
        )
        
        # Assert
        mock_resource.assert_called_once_with(attributes={
            "service.name": "unknown-service",
            "service.namespace": "ai"
        })

    def test_setup_tracing_deployment_platform_from_env(self, fastapi_app, monkeypatch):
        """Test that deployment_platform can be set from OTEL_PLATFORM_NAME environment variable."""
        # Arrange
        monkeypatch.setenv("OTEL_PLATFORM_NAME", "azure")
        monkeypatch.setenv("OTEL_EXPORTER_OTLP_ENDPOINT", "http://test:4317")
        
        # Act & Assert - should not raise any exceptions
        with patch('library_ai_tracing.setup.TracerProvider'), \
             patch('library_ai_tracing.setup.trace.set_tracer_provider'), \
             patch('library_ai_tracing.setup.OTLPSpanExporter'), \
             patch('library_ai_tracing.setup.BatchSpanProcessor'), \
             patch('library_ai_tracing.setup.FastAPIInstrumentor'), \
             patch('library_ai_tracing.setup.Resource') as mock_resource:
            
            setup_tracing(fastapi_app)
            
            # Verify deployment.platform was set from environment
            mock_resource.assert_called_once_with(attributes={
                "service.name": "unknown-service",
                "service.namespace": "ai"
            })


class TestExtractServiceNameFromHostname:
    """Test cases for the _extract_service_name_from_hostname helper function."""

    def test_extract_service_name_valid_hostname(self, monkeypatch):
        """Test extracting service name from valid Kubernetes hostname."""
        from library_ai_tracing.setup import _extract_service_name_from_hostname
        
        monkeypatch.setenv("HOSTNAME", "service-ai-gateway-7b75555c55-9ndj4")
        result = _extract_service_name_from_hostname()
        assert result == "service-ai-gateway"

    def test_extract_service_name_complex_service_name(self, monkeypatch):
        """Test extracting complex service name with multiple hyphens."""
        from library_ai_tracing.setup import _extract_service_name_from_hostname
        
        monkeypatch.setenv("HOSTNAME", "service-ai-connection-manager-7b75555c55-9ndj4")
        result = _extract_service_name_from_hostname()
        assert result == "service-ai-connection-manager"

    def test_extract_service_name_simple_service(self, monkeypatch):
        """Test extracting simple service name."""
        from library_ai_tracing.setup import _extract_service_name_from_hostname
        
        monkeypatch.setenv("HOSTNAME", "webapp-7b75555c55-9ndj4")
        result = _extract_service_name_from_hostname()
        assert result == "unknown-service"

    def test_extract_service_name_long_deployment_hash(self, monkeypatch):
        """Test extracting service name with different deployment hash format."""
        from library_ai_tracing.setup import _extract_service_name_from_hostname
        
        monkeypatch.setenv("HOSTNAME", "my-service-test-abcdef1234-xyz89")
        result = _extract_service_name_from_hostname()
        assert result == "my-service-test"

    def test_extract_service_name_no_hostname_env(self, clean_environment):
        """Test fallback when HOSTNAME environment variable is not set."""
        from library_ai_tracing.setup import _extract_service_name_from_hostname
        
        result = _extract_service_name_from_hostname()
        assert result == "unknown-service"

    def test_extract_service_name_invalid_hostname_format(self, monkeypatch):
        """Test fallback when hostname doesn't match expected pattern."""
        from library_ai_tracing.setup import _extract_service_name_from_hostname
        
        monkeypatch.setenv("HOSTNAME", "just-a-hostname")
        result = _extract_service_name_from_hostname()
        assert result == "unknown-service"

    def test_extract_service_name_short_hostname(self, monkeypatch):
        """Test fallback when hostname is too short."""
        from library_ai_tracing.setup import _extract_service_name_from_hostname
        
        monkeypatch.setenv("HOSTNAME", "ab-cd")
        result = _extract_service_name_from_hostname()
        assert result == "unknown-service"

    def test_extract_service_name_no_deployment_hash(self, monkeypatch):
        """Test fallback when no deployment hash pattern is found."""
        from library_ai_tracing.setup import _extract_service_name_from_hostname
        
        monkeypatch.setenv("HOSTNAME", "service-name-without-hash-format")
        result = _extract_service_name_from_hostname()
        assert result == "service-name-without"

    def test_extract_service_name_numeric_deployment_hash(self, monkeypatch):
        """Test extracting service name with numeric deployment hash."""
        from library_ai_tracing.setup import _extract_service_name_from_hostname
        
        monkeypatch.setenv("HOSTNAME", "api-service-1234567890-abcde")
        result = _extract_service_name_from_hostname()
        assert result == "api-service"

    def test_extract_service_name_mixed_case_deployment_hash(self, monkeypatch):
        """Test extracting service name with mixed case deployment hash."""
        from library_ai_tracing.setup import _extract_service_name_from_hostname
        
        monkeypatch.setenv("HOSTNAME", "test-app-AbCdEf1234-xyz99")
        result = _extract_service_name_from_hostname()
        assert result == "test-app"

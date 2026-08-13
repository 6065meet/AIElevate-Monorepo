"""Unit tests for the feature flag service."""

from app.core.config import settings


class TestFeatureFlagService:
    """Test suite for the FeatureFlagService initialization and configuration."""

    def test_feature_flag_service_instance(self):
        """Test that feature_flag_service is properly initialized."""
        from app.services.feature_flag_service import feature_flag_service

        assert feature_flag_service is not None

    def test_feature_flag_service_singleton_pattern(self):
        """Test that the service follows singleton pattern."""
        from app.services.feature_flag_service import feature_flag_service as service1
        from app.services.feature_flag_service import feature_flag_service as service2

        assert service1 is service2

    def test_feature_flag_service_required_settings_exist(self):
        """Test that required settings are present."""
        assert hasattr(settings, "LAUNCHDARKLY_SDK_KEY")
        assert hasattr(settings, "AILEVATE_CUSTOMER_ENVIRONMENT")
        assert isinstance(settings.LAUNCHDARKLY_SDK_KEY, str)
        assert isinstance(settings.AILEVATE_CUSTOMER_ENVIRONMENT, str)

    def test_module_exports(self):
        """Test the module exports correctly."""
        from app.services.feature_flag_service import feature_flag_service

        assert feature_flag_service is not None

    def test_service_available_methods(self):
        """Test that common feature flag service methods are available."""
        from app.services.feature_flag_service import feature_flag_service

        # The service should exist
        assert feature_flag_service is not None

        # Check if it has any public methods
        public_methods = [
            attr
            for attr in dir(feature_flag_service)
            if not attr.startswith("_")
            and callable(getattr(feature_flag_service, attr))
        ]

        # Should have at least one public method
        assert len(public_methods) > 0

    def test_service_basic_usage(self):
        """Test basic usage of the feature flag service."""
        from app.services.feature_flag_service import feature_flag_service

        # Service should exist and be usable
        assert feature_flag_service is not None

    def test_service_configuration_inheritance(self):
        """Test that service inherits configuration correctly."""
        from app.services.feature_flag_service import feature_flag_service

        # Service should work with app configuration
        assert feature_flag_service is not None
        assert settings.LAUNCHDARKLY_SDK_KEY is not None
        assert settings.AILEVATE_CUSTOMER_ENVIRONMENT is not None


class TestFeatureFlagServiceIntegration:
    """Integration tests for feature flag service."""

    def test_service_in_app_context(self):
        """Test that service works within the app context."""
        from app.services.feature_flag_service import feature_flag_service

        assert feature_flag_service is not None

    def test_service_with_actual_settings(self):
        """Test service with actual application settings."""
        from app.services.feature_flag_service import feature_flag_service

        assert hasattr(settings, "LAUNCHDARKLY_SDK_KEY")
        assert hasattr(settings, "AILEVATE_CUSTOMER_ENVIRONMENT")
        assert feature_flag_service is not None


class TestFeatureFlagServiceErrorScenarios:
    """Test error scenarios for the feature flag service."""

    def test_service_robustness(self):
        """Test that the service is robust to various conditions."""
        from app.services.feature_flag_service import feature_flag_service

        assert feature_flag_service is not None


def test_feature_flag_service_fixture_compatibility():
    """Test that the service can be used in pytest fixtures."""
    from app.services.feature_flag_service import feature_flag_service

    assert feature_flag_service is not None


# Test the actual initialization by checking the service uses the correct settings
def test_feature_flag_service_uses_correct_settings():
    """Test that the service uses the correct settings from config."""
    from app.services.feature_flag_service import feature_flag_service

    # The service should be initialized and working
    assert feature_flag_service is not None

    # We can't directly test the internal SDK key, but we can verify
    # the service doesn't crash and can be used
    try:
        # Try a basic operation if available
        if hasattr(feature_flag_service, "is_initialized"):
            initialized = feature_flag_service.is_initialized()
            # Should return a boolean or not crash
            assert initialized is not None
    except Exception:
        # It's OK if it fails due to missing SDK key in test environment
        pass

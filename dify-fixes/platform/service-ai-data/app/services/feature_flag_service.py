"""Feature flag service initialization module.

This module initializes the feature flag service client using LaunchDarkly SDK.
"""

from library_ai_feature_flags import FeatureFlagService

from app.core.config import settings

# Service provides its own SDK key and environment
feature_flag_service = FeatureFlagService(
    sdk_key=settings.LAUNCHDARKLY_SDK_KEY,
    environment=settings.AILEVATE_CUSTOMER_ENVIRONMENT,
)

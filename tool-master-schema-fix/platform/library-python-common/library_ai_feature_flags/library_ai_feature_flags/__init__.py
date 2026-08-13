"""library_ai_feature_flags — public API.

This library is a thin wrapper client.  Client services (executor, workflow,
claim, connection-manager, data, …) import :class:`FeatureFlagClient` to
evaluate flags over HTTP against ``service-ai-feature-flag``.

The LaunchDarkly SDK logic lives inside ``service-ai-feature-flag`` itself, not
here, so this package never requires the ``launchdarkly-server-sdk`` dependency.
"""

from .constants import RELATIONAL_DB_FLAG
from .feature_flags import FeatureFlagClient
from .testing import StubFeatureFlagService

__all__ = [
    "FeatureFlagClient",
    "RELATIONAL_DB_FLAG",
    "StubFeatureFlagService",
]
__version__ = "0.2.0"

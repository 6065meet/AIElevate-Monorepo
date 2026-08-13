"""Feature flag helpers for service-ai-workflow.

All evaluation is delegated to :class:`~library_ai_feature_flags.FeatureFlagClient`.
The module-level ``use_relational_db()`` helper is kept for backwards compatibility
with all existing call sites inside this service.
"""

from __future__ import annotations

from library_ai_feature_flags import RELATIONAL_DB_FLAG, FeatureFlagClient
from library_ai_logging.logging_config import setup_logging

from app.core.config import settings

logger = setup_logging(settings.SERVICE_NAME)

feature_flag_service = FeatureFlagClient(
    base_url=settings.FEATURE_FLAG_SERVICE_URL,
    service_name=settings.SERVICE_NAME,
    environment=settings.AILEVATE_CUSTOMER_ENVIRONMENT,
)


async def use_relational_db() -> bool:
    """Return whether workflow persistence should use relational-data."""
    return await feature_flag_service.is_enabled(RELATIONAL_DB_FLAG, default=False)

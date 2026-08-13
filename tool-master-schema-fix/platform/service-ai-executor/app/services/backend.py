"""Backend selection helpers for the relational-data rollout.

Uses :class:`~library_ai_feature_flags.FeatureFlagClient` so that the
HTTP contract with ``service-ai-feature-flag`` is owned in one place.
"""

from __future__ import annotations

from library_ai_feature_flags import RELATIONAL_DB_FLAG, FeatureFlagClient

from app.core.config import settings

_ff_client = FeatureFlagClient(
    base_url=settings.FEATURE_FLAG_SERVICE_URL,
    service_name=settings.SERVICE_NAME,
    environment=settings.AILEVATE_CUSTOMER_ENVIRONMENT,
)


async def use_relational_db() -> bool:
    """Return ``True`` when the relational DB rollout flag is enabled."""
    return await _ff_client.is_enabled(RELATIONAL_DB_FLAG, default=False)

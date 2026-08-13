"""Feature flag helpers for service-ai-executor.

All flag evaluation is delegated to
:class:`~library_ai_feature_flags.FeatureFlagClient`.
The raw HTTP logic lives in the library once; this module exposes thin
helpers that the rest of the executor can call without knowing anything
about the wire protocol.
"""

from __future__ import annotations

from typing import Any

from library_ai_feature_flags import FeatureFlagClient

from app.core.config import settings

_ff_client = FeatureFlagClient(
    base_url=settings.FEATURE_FLAG_SERVICE_URL,
    service_name=settings.SERVICE_NAME,
    environment=settings.AILEVATE_CUSTOMER_ENVIRONMENT,
)


async def feature_flag_enabled(
    flag_key: str,
    default: bool = False,
    **context_attributes: Any,
) -> bool:
    """Evaluate *flag_key* via the centralised feature-flag service.

    Args:
        flag_key: Feature flag key to evaluate.
        default: Value returned when the service is unreachable.
        **context_attributes: Additional context forwarded to the service.

    Returns:
        ``True`` if the flag is enabled, ``False`` otherwise.

    """
    return await _ff_client.is_enabled(flag_key, default=default, **context_attributes)

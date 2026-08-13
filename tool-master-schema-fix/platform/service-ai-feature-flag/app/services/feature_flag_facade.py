"""Facade service over LaunchDarkly SDK wrapper with retries and fallbacks."""

from __future__ import annotations

import asyncio
from typing import Any

from library_ai_logging.logging_config import setup_logging

from app.core.config import settings
from app.services.launchdarkly_provider import LaunchDarklyFeatureFlagService

logger = setup_logging(settings.SERVICE_NAME)


class FeatureFlagFacadeService:
    """Process-level facade around FeatureFlagService with retry and fallback."""

    def __init__(self) -> None:
        """Initialize facade and underlying LaunchDarkly client wrapper."""
        self._feature_flags = LaunchDarklyFeatureFlagService(
            sdk_key=settings.LAUNCHDARKLY_SDK_KEY,
            environment=settings.AILEVATE_CUSTOMER_ENVIRONMENT,
        )

    @property
    def is_initialized(self) -> bool:
        """Return whether LaunchDarkly client was initialized."""
        return self._feature_flags.is_initialized

    def close(self) -> None:
        """Close underlying LaunchDarkly client."""
        self._feature_flags.close()

    async def evaluate(
        self,
        flag_key: str,
        default: Any,
        context: dict[str, Any],
    ) -> dict[str, Any]:
        """Evaluate one flag with retry and fallback behavior."""
        attempts = max(settings.RETRY_ATTEMPTS, 1)
        last_error: Exception | None = None

        for attempt in range(1, attempts + 1):
            try:
                context_attributes = {"service_name": settings.SERVICE_NAME, **context}
                detail = self._feature_flags.get_variation_detail(
                    flag_key,
                    default,
                    **context_attributes,
                )

                reason = detail.get("reason")
                error_message: str | None = None
                if isinstance(reason, dict):
                    error_message = (
                        reason.get("error")
                        or reason.get("message")
                        or (str(reason) if reason else None)
                    )

                if not self._feature_flags.is_initialized or (
                    isinstance(reason, dict) and reason.get("kind") == "ERROR"
                ):
                    raise RuntimeError(
                        error_message or "LaunchDarkly evaluation failed"
                    )

                return {
                    "flag_key": flag_key,
                    "value": detail.get("value", default),
                    "source": "launchdarkly",
                    "reason": reason,
                }
            except Exception as exc:  # noqa: BLE001
                last_error = exc
                logger.warning(
                    "Feature flag evaluation attempt failed",
                    extra={
                        "flag_key": flag_key,
                        "attempt": attempt,
                        "attempts": attempts,
                        "error": str(exc),
                    },
                )

                if attempt < attempts:
                    delay_ms = min(
                        settings.RETRY_BASE_DELAY_MS * (2 ** (attempt - 1)),
                        settings.RETRY_MAX_DELAY_MS,
                    )
                    await asyncio.sleep(delay_ms / 1000)

        fallback = settings.DEFAULT_FLAG_FALLBACKS.get(flag_key, default)
        logger.error(
            "Feature flag evaluation failed after retries, returning fallback",
            extra={
                "flag_key": flag_key,
                "fallback": fallback,
                "error": str(last_error),
            },
        )
        return {
            "flag_key": flag_key,
            "value": fallback,
            "source": "fallback",
            "reason": {
                "kind": "ERROR",
                "message": str(last_error) if last_error else "unknown",
            },
        }


feature_flag_facade = FeatureFlagFacadeService()

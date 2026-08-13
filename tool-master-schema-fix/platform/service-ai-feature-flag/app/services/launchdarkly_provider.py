"""LaunchDarkly-backed feature flag provider (service-internal).

This is the only place that talks to the LaunchDarkly server SDK.  It lives
inside ``service-ai-feature-flag`` (which exposes the evaluation over HTTP)
so that the shared ``library-ai-feature-flags`` library can remain a pure
wrapper client used by every other service.
"""

from __future__ import annotations

from typing import Any

from library_ai_logging.logging_config import setup_logging

logger = setup_logging("service-ai-feature-flag")


class LaunchDarklyFeatureFlagService:
    """Feature flag service backed by the LaunchDarkly server SDK.

    Internal implementation detail of ``service-ai-feature-flag``.  Client
    services must use :class:`~library_ai_feature_flags.FeatureFlagClient`
    instead.
    """

    def __init__(
        self, sdk_key: str | None = None, environment: str = "dev-env"
    ) -> None:
        """Initialise the LaunchDarkly client.

        Args:
            sdk_key: LaunchDarkly server-side SDK key.
            environment: Environment name used in flag evaluation context.

        """
        self._client = None
        self._sdk_key = sdk_key
        self._environment = environment
        self._initialize_client()

    def _initialize_client(self) -> None:
        """Initialise the LaunchDarkly client if an SDK key was provided."""
        if not self._sdk_key:
            logger.warning(
                "LaunchDarkly SDK key not found, using default values for all flags"
            )
            return
        try:
            from ldclient import Config, LDClient  # noqa: PLC0415

            config = Config(sdk_key=self._sdk_key)
            self._client = LDClient(config=config)
            logger.info(
                "LaunchDarkly client initialised for environment: %s",
                self._environment,
            )
        except ImportError:
            logger.error(
                "launchdarkly-server-sdk is not installed; "
                "LaunchDarkly evaluation is unavailable"
            )

    def is_enabled(
        self,
        flag_key: str,
        default: bool = False,
        **context_attributes: Any,
    ) -> bool:
        """Evaluate a boolean feature flag.

        Args:
            flag_key: The LaunchDarkly flag key.
            default: Value returned when the client is unavailable.
            **context_attributes: Additional context attributes.

        """
        if not self._client:
            logger.warning(
                "LaunchDarkly client not available, using default for '%s': %s",
                flag_key,
                default,
            )
            return default

        try:
            from ldclient import Context  # noqa: PLC0415

            service_name = context_attributes.get("service_name", "unknown-service")
            builder = (
                Context.builder(service_name)
                .kind("service")
                .name(service_name)
                .set("environment", self._environment)
            )
            for key, value in context_attributes.items():
                if key != "service_name":
                    builder.set(key, value)
            context = builder.build()

            flag_value = self._client.variation(flag_key, context, default)
            logger.info(
                "Feature flag '%s' evaluated to: %s for service: %s",
                flag_key,
                flag_value,
                service_name,
            )
            return flag_value
        except Exception as exc:  # noqa: BLE001
            logger.error("Error evaluating feature flag '%s': %s", flag_key, exc)
            return default

    def get_variation_detail(
        self,
        flag_key: str,
        default: Any = None,
        **context_attributes: Any,
    ) -> dict[str, Any]:
        """Evaluate a flag and return a detailed result payload.

        Args:
            flag_key: The LaunchDarkly flag key.
            default: Value returned when the client is unavailable.
            **context_attributes: Additional context attributes.

        """
        if not self._client:
            logger.warning(
                "LaunchDarkly client not available, using default for '%s': %s",
                flag_key,
                default,
            )
            return {"value": default, "reason": {"kind": "ERROR"}}

        try:
            from ldclient import Context  # noqa: PLC0415

            service_name = context_attributes.get("service_name", "unknown-service")
            builder = (
                Context.builder(service_name)
                .kind("service")
                .name(service_name)
                .set("environment", self._environment)
            )
            for key, value in context_attributes.items():
                if key != "service_name":
                    builder.set(key, value)
            context = builder.build()

            detail = self._client.variation_detail(flag_key, context, default)
            logger.info(
                "Feature flag '%s' variation: %s for service: %s",
                flag_key,
                detail.value,
                service_name,
            )
            return {
                "value": detail.value,
                "variation_index": detail.variation_index,
                "reason": detail.reason,
            }
        except Exception as exc:  # noqa: BLE001
            logger.error(
                "Error getting variation for feature flag '%s': %s", flag_key, exc
            )
            return {"value": default, "reason": {"kind": "ERROR", "error": str(exc)}}

    def close(self) -> None:
        """Close the LaunchDarkly client connection."""
        if self._client:
            self._client.close()
            logger.info("LaunchDarkly client closed")

    @property
    def is_initialized(self) -> bool:
        """Return True when the LaunchDarkly client is ready."""
        return self._client is not None

    @property
    def environment(self) -> str:
        """Return the configured environment name."""
        return self._environment

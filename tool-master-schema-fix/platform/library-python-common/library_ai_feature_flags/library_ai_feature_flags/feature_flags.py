"""Feature flag client library.

``FeatureFlagClient`` is the async HTTP client that evaluates flags by calling
the centralised ``service-ai-feature-flag`` microservice.  Client services must
use this class only — all LaunchDarkly SDK logic lives inside
``service-ai-feature-flag`` itself.
"""

from __future__ import annotations

from typing import Any

from library_ai_api_client.api_client import APIClient
from library_ai_logging.logging_config import setup_logging

logger = setup_logging("library-ai-feature-flags")


class FeatureFlagClient:
    """Async feature flag client that routes evaluations through
    ``service-ai-feature-flag``.

    This is the **only** class client services should use.  It owns:

    * Canonical payload shape sent to ``/api/v1/feature-flags/evaluate``
    * ``APIClient`` usage and connection lifecycle
    * Response parsing
    * Default / fallback behaviour
    * Structured logging
    * Optional extra context attributes (``organization_id``, ``feature_area``,
      etc.) forwarded via ``**context_attributes``

    Usage::

        from library_ai_feature_flags import FeatureFlagClient

        _ff = FeatureFlagClient(
            base_url=settings.FEATURE_FLAG_SERVICE_URL,
            service_name=settings.SERVICE_NAME,
            environment=settings.AILEVATE_CUSTOMER_ENVIRONMENT,
        )

        enabled = await _ff.is_enabled("my-flag-key")
        detail  = await _ff.get_variation_detail("my-flag-key", default=False)
    """

    def __init__(
        self,
        base_url: str | None,
        service_name: str,
        environment: str,
        timeout: float = 5.0,
    ) -> None:
        """Initialise the client.

        Args:
            base_url: Base URL of ``service-ai-feature-flag``.  When ``None``
                or empty, all evaluations return the supplied default.
            service_name: Name of the calling service, included in every
                evaluation context payload.
            environment: Deployment environment (e.g. ``"prod"``, ``"dev-env"``).
            timeout: HTTP request timeout in seconds.
        """
        self._base_url = base_url
        self._service_name = service_name
        self._environment = environment
        self._timeout = timeout

    async def get_variation_detail(
        self,
        flag_key: str,
        default: Any = None,
        **context_attributes: Any,
    ) -> dict[str, Any]:
        """Evaluate *flag_key* and return the full detail payload.

        Args:
            flag_key: Feature flag key to evaluate.
            default: Fallback value when the service is unreachable.
            **context_attributes: Extra context forwarded verbatim
                (e.g. ``organization_id="abc"``, ``feature_area="claims"``).

        Returns:
            ``{"value": <evaluated_value>, "reason": {...}, ...}``
        """
        if not self._base_url:
            logger.warning(
                "Feature flag evaluation skipped: base_url not configured "
                "(flag_key=%s, default=%s)",
                flag_key,
                default,
            )
            return {"value": default, "reason": {"kind": "ERROR", "errorKind": "NO_URL"}}


        context: dict[str, Any] = {
            "service_name": self._service_name,
            "environment": self._environment,
            **context_attributes,
        }
        payload: dict[str, Any] = {
            "flag_key": flag_key,
            "context": context,
            "default": default,
        }

        try:
            logger.info(
                "Evaluating feature flag (flag_key=%s, service=%s, env=%s)",
                flag_key,
                self._service_name,
                self._environment,
            )
            async with APIClient(base_url=self._base_url, timeout=self._timeout) as client:
                response = await client.post(
                    "/api/v1/feature-flags/evaluate", data=payload
                )
                result: dict[str, Any] = (
                    response.json() if hasattr(response, "json") else response
                )
            logger.info(
                "Feature flag result (flag_key=%s, value=%s)",
                flag_key,
                result.get("value"),
            )
            return result
        except Exception as exc:  # noqa: BLE001
            logger.error(
                "Feature flag evaluation failed, using default "
                "(flag_key=%s, default=%s, error=%s)",
                flag_key,
                default,
                exc,
            )
            return {
                "value": default,
                "reason": {"kind": "ERROR", "error": str(exc)},
            }

    async def is_enabled(
        self,
        flag_key: str,
        default: bool = False,
        **context_attributes: Any,
    ) -> bool:
        """Evaluate a boolean feature flag.

        Args:
            flag_key: Feature flag key to evaluate.
            default: Fallback value when the service is unreachable.
            **context_attributes: Extra context (e.g. ``organization_id``).

        Returns:
            ``True`` when the flag is enabled, ``False`` otherwise.
        """
        result = await self.get_variation_detail(
            flag_key, default=default, **context_attributes
        )
        return bool(result.get("value", default))
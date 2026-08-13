"""Mutable runtime controls for denied-claims queue-service behavior."""

from __future__ import annotations

from dataclasses import dataclass

from library_ai_logging.logging_config import setup_logging
from library_ai_redis_client import KeyBuilder, RedisManager, StateStore

from app.core.config import settings

logger = setup_logging(__name__)


@dataclass(slots=True)
class DeniedClaimsControls:
    """Current mutable runtime controls for denied-claims."""

    max_concurrent: int
    scheduler_enabled: bool
    dispatch_enabled: bool
    sweep_interval_minutes: int


class DeniedClaimsControlService:
    """Own mutable denied-claims runtime controls exposed via API."""

    def __init__(
        self,
        redis_manager: RedisManager,
        *,
        key_builder: KeyBuilder | None = None,
    ) -> None:
        """Initialize Redis-backed controls from static settings defaults."""
        self._defaults = DeniedClaimsControls(
            max_concurrent=settings.DENIED_CLAIMS_MAX_CONCURRENT,
            scheduler_enabled=settings.EXECUTOR_SCHEDULER_ENABLED,
            dispatch_enabled=True,
            sweep_interval_minutes=settings.EXECUTOR_SWEEP_INTERVAL_MINUTES,
        )
        keys = key_builder or KeyBuilder(prefix=settings.SERVICE_NAME)
        self._state = StateStore(redis_manager)
        self._key = keys.ns(settings.DENIED_CLAIMS_PIPELINE_SLUG, version=1).key(
            "controls",
            "current",
        )

    async def snapshot(self) -> dict[str, int | bool]:
        """Return a plain JSON-serializable view of the current controls."""
        payload = await self._state.get_json(self._key)
        if payload is None:
            payload = self._default_payload()
            await self._state.set_json(self._key, payload)
        else:
            normalized = self._normalize_payload(payload)
            if normalized != payload:
                payload = normalized
                await self._state.set_json(self._key, payload)
        return {
            "max_concurrent": int(payload["max_concurrent"]),
            "scheduler_enabled": bool(payload["scheduler_enabled"]),
            "dispatch_enabled": bool(payload["dispatch_enabled"]),
            "sweep_interval_minutes": int(payload["sweep_interval_minutes"]),
        }

    async def max_concurrent(self) -> int:
        """Return the current denied-claims concurrency limit."""
        return int((await self.snapshot())["max_concurrent"])

    async def scheduler_enabled(self) -> bool:
        """Return whether scheduler-triggered sweeps are currently enabled."""
        return bool((await self.snapshot())["scheduler_enabled"])

    async def dispatch_enabled(self) -> bool:
        """Return whether the ready-queue dispatcher is currently enabled."""
        return bool((await self.snapshot())["dispatch_enabled"])

    async def sweep_interval_minutes(self) -> int:
        """Return the current scheduler sweep cadence in minutes."""
        return int((await self.snapshot())["sweep_interval_minutes"])

    async def update(
        self,
        *,
        max_concurrent: int | None = None,
        scheduler_enabled: bool | None = None,
        dispatch_enabled: bool | None = None,
        sweep_interval_minutes: int | None = None,
    ) -> dict[str, int | bool]:
        """Apply one or more runtime control updates and return the new state."""
        payload = await self.snapshot()
        if max_concurrent is not None:
            payload["max_concurrent"] = max(0, max_concurrent)
        if scheduler_enabled is not None:
            payload["scheduler_enabled"] = scheduler_enabled
        if dispatch_enabled is not None:
            payload["dispatch_enabled"] = dispatch_enabled
        if sweep_interval_minutes is not None:
            payload["sweep_interval_minutes"] = max(1, sweep_interval_minutes)
        await self._state.set_json(self._key, payload)
        logger.info(
            "Denied-claims controls updated: max_concurrent=%s "
            "scheduler_enabled=%s dispatch_enabled=%s sweep_interval_minutes=%s",
            payload["max_concurrent"],
            payload["scheduler_enabled"],
            payload["dispatch_enabled"],
            payload["sweep_interval_minutes"],
        )
        return payload

    def _default_payload(self) -> dict[str, int | bool]:
        return {
            "max_concurrent": self._defaults.max_concurrent,
            "scheduler_enabled": self._defaults.scheduler_enabled,
            "dispatch_enabled": self._defaults.dispatch_enabled,
            "sweep_interval_minutes": self._defaults.sweep_interval_minutes,
        }

    def _normalize_payload(
        self,
        payload: dict[str, int | bool],
    ) -> dict[str, int | bool]:
        """Backfill missing control fields from defaults for compatibility."""
        normalized = dict(payload)
        if "dispatch_enabled" not in normalized:
            if "dispatch_paused" in normalized:
                normalized["dispatch_enabled"] = not bool(normalized["dispatch_paused"])
            else:
                normalized["dispatch_enabled"] = self._defaults.dispatch_enabled
        normalized.pop("dispatch_paused", None)
        defaults = self._default_payload()
        for key, value in defaults.items():
            normalized.setdefault(key, value)
        return normalized

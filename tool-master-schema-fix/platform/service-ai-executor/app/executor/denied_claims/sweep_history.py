"""Redis-backed last-sweep history for denied-claims eligibility scans."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any
from uuid import uuid4

from library_ai_redis_client import KeyBuilder, RedisManager, StateStore

from app.core.config import settings


class SweepHistoryService:
    """Track the last denied-claims organization sweep in shared Redis state."""

    def __init__(
        self,
        redis_manager: RedisManager,
        *,
        key_builder: KeyBuilder | None = None,
    ) -> None:
        """Initialize the shared last-sweep state store."""
        keys = key_builder or KeyBuilder(prefix=settings.SERVICE_NAME)
        self._state = StateStore(redis_manager)
        self._key = keys.ns(settings.DENIED_CLAIMS_PIPELINE_SLUG, version=1).key(
            "last-sweep"
        )

    async def start(self, trigger_source: str, *, sweep_id: str | None = None) -> str:
        """Start a new sweep and return its unique sweep ID."""
        sweep_id = sweep_id or uuid4().hex
        sweep = {
            "active": True,
            "phase": "starting",
            "started_at": self._now(),
            "completed_at": None,
            "trigger_source": trigger_source,
            "result": "running",
            "error": None,
            "counts": {"orgs_found": 0},
            "organizations": {},
            "sweep_id": sweep_id,
        }
        await self._save(sweep)
        return sweep_id

    async def set_phase(self, phase: str) -> None:
        """Update the current sweep phase."""
        sweep = await self._load()
        sweep["phase"] = phase
        await self._save(sweep)

    async def mark_found(self, connection: dict[str, Any]) -> None:
        """Record that the sweep found one candidate organization."""
        sweep = await self._load()
        sweep["counts"]["orgs_found"] += 1
        self._record(sweep, connection, outcome="found")
        await self._save(sweep)

    async def mark_outcome(
        self,
        connection: dict[str, Any],
        *,
        outcome: str,
        reason: str | None = None,
    ) -> None:
        """Record the latest outcome for one organization in this sweep."""
        sweep = await self._load()
        self._record(sweep, connection, outcome=outcome, reason=reason)
        await self._save(sweep)

    async def fail_prerequisites(self) -> None:
        """Finish the sweep after prerequisite failure."""
        sweep = await self._load()
        sweep.update(
            {
                "active": False,
                "phase": "failed",
                "result": "prerequisites_failed",
                "completed_at": self._now(),
            }
        )
        await self._save(sweep)

    async def fail(self, error: str) -> None:
        """Finish the sweep after an unexpected error."""
        sweep = await self._load()
        sweep.update(
            {
                "active": False,
                "phase": "failed",
                "result": "error",
                "error": error,
                "completed_at": self._now(),
            }
        )
        await self._save(sweep)

    async def finish_success(self) -> None:
        """Finish the sweep successfully."""
        sweep = await self._load()
        sweep.update(
            {
                "active": False,
                "phase": "complete",
                "result": "success",
                "completed_at": self._now(),
            }
        )
        await self._save(sweep)

    async def current_sweep_id(self) -> str | None:
        """Return the current sweep ID when a sweep is active or retained."""
        return (await self._load()).get("sweep_id")

    async def summary(self) -> dict[str, Any]:
        """Return the operator-facing summary for the last sweep."""
        sweep = await self._load()
        organizations = sorted(
            (dict(details) for details in sweep["organizations"].values()),
            key=lambda item: str(item["org_id"]),
        )
        organizations_by_outcome = {
            "skipped": [],
            "dispatched": [],
            "queued": [],
            "failed": [],
        }
        for org in organizations:
            outcome = org.get("outcome")
            if outcome in organizations_by_outcome:
                organizations_by_outcome[outcome].append(
                    {
                        "org_id": org["org_id"],
                        "outcome": org["outcome"],
                        "reason": org.get("reason"),
                    }
                )
        return {
            "active": sweep["active"],
            "phase": sweep["phase"],
            "started_at": sweep["started_at"],
            "completed_at": sweep["completed_at"],
            "trigger_source": sweep["trigger_source"],
            "result": sweep["result"],
            "error": sweep["error"],
            "orgs_found": sweep["counts"]["orgs_found"],
            "orgs_queued": sum(
                1 for org in organizations if org["outcome"] == "queued"
            ),
            "orgs_dispatched": sum(
                1 for org in organizations if org["outcome"] == "dispatched"
            ),
            "orgs_skipped": sum(
                1 for org in organizations if org["outcome"] == "skipped"
            ),
            "orgs_failed": sum(
                1 for org in organizations if org["outcome"] == "failed"
            ),
            "organizations": organizations_by_outcome,
        }

    async def _load(self) -> dict[str, Any]:
        return await self._state.get_json(self._key) or self._empty_state()

    async def _save(self, sweep: dict[str, Any]) -> None:
        await self._state.set_json(self._key, sweep)

    def _record(
        self,
        sweep: dict[str, Any],
        source: dict[str, Any],
        *,
        outcome: str,
        reason: str | None = None,
    ) -> None:
        org_id = str(source["org_id"])
        entry = sweep["organizations"].setdefault(
            org_id,
            {
                "org_id": org_id,
                "connection_id": source.get("connection_id"),
                "outcome": outcome,
                "reason": None,
                "is_notes": bool(source.get("is_notes", False)),
                "frequency": source.get("frequency"),
                "last_processed_at": source.get("last_processed_at"),
            },
        )
        entry["connection_id"] = source.get("connection_id", entry.get("connection_id"))
        entry["outcome"] = outcome
        entry["reason"] = reason
        entry["is_notes"] = bool(source.get("is_notes", entry.get("is_notes", False)))
        entry["frequency"] = source.get("frequency", entry.get("frequency"))
        entry["last_processed_at"] = source.get(
            "last_processed_at",
            entry.get("last_processed_at"),
        )

    def _empty_state(self) -> dict[str, Any]:
        return {
            "active": False,
            "phase": "idle",
            "started_at": None,
            "completed_at": None,
            "trigger_source": None,
            "result": None,
            "error": None,
            "counts": {"orgs_found": 0},
            "organizations": {},
        }

    def _now(self) -> str:
        return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")

"""One-time, self-triggering backfill of per-service ``denial_code_items``.

⚠️ TEMPORARY MIGRATION (AI-14933). This whole module — and its single call site in
``app/main.py`` (grep ``run_once_after_reindex``) — is designed to be deleted once
existing data is stable. Nothing else imports it.

**Why this exists.** ``frontend_transform`` now pre-aggregates each service line's
denial codes onto ``claim.services[].denial_code_items``, because the claim-scoped
services endpoint serves ``services[]`` off the claim document and previously had
nothing to read (leaving the claim-details Services tab with no denial codes at
all). Newly ingested claims get the field; already-indexed claims need this sweep.

**Why not the existing reprocessing path.** ``service-ai-data``'s ``ReindexManager``
reindexes on mapping drift, but the copy is ``hydration_script=None`` — it never
recomputes. Its ``_handle_claim_processing_reset`` *does* force a real pipeline
re-run, but it cannot see this field: it extracts added fields with a regex that
keeps only the FIRST ``properties`` path segment, so a nested addition reports as
``services`` and the drift query then matches ~zero documents. It is also
flag-gated (``release-plat-ai-7442-reset-claim-processing``, default off),
environment-wide, and forces a full LLM reprocess — far more than a deterministic
derived field warrants.

**No completion marker, by design.** The previous backfill (AI-14413) tracked
completion in a ``denial_code_backfill_state`` index, which Elasticsearch auto-created
unprefixed and unaliased because it had no mapping file — that is AI-14706. This
sweep instead selects only documents that still *need* the field, so it converges to
an empty result set and every later startup is a single cheap query. No state index,
no marker to version, nothing extra to provision or drop.
"""

from __future__ import annotations

import asyncio
from typing import Any

from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_logging.logging_config import setup_logging

from app.core.config import settings
from app.managers.claims import _build_denial_code_items

# Page size for the scrolling search_after sweep.
_PAGE_SIZE = 500
# Poll the mapping every _POLL_INTERVAL_S, up to _POLL_MAX_ATTEMPTS times, for the
# reindex/alias-swap to land (≈ interval × attempts of total patience).
_POLL_INTERVAL_S = 30
_POLL_MAX_ATTEMPTS = 120


class PerServiceDenialCodeBackfillManager:
    """Adds ``services[].denial_code_items`` to already-indexed claim documents."""

    def __init__(self, data_client: DataServiceClient | None = None) -> None:
        """Initialize with a data-gateway client (injectable for tests)."""
        self.data = data_client or DataServiceClient()
        self.logger = setup_logging()

    # ------------------------------------------------------------------ #
    # One-time-migration orchestration (entry point called from main.py) #
    # ------------------------------------------------------------------ #

    async def run_once_after_reindex(self) -> int:
        """Wait for the reindex, then sweep whatever still needs the field."""
        if not await self._wait_for_reindex_ready():
            self.logger.warning(
                "per-service denial_code_items backfill: mapping not detected within "
                "the poll window; skipping — a later restart/deploy will retry"
            )
            return 0
        return await self.run()

    async def _wait_for_reindex_ready(self) -> bool:
        """Poll until the claims mapping carries services.denial_code_items."""
        for attempt in range(1, _POLL_MAX_ATTEMPTS + 1):
            if await self._is_per_service_field_mapped():
                self.logger.info(
                    "per-service denial_code_items backfill: mapping is live"
                )
                return True
            self.logger.info(
                "per-service denial_code_items backfill: awaiting reindex "
                f"(attempt {attempt}/{_POLL_MAX_ATTEMPTS})"
            )
            await asyncio.sleep(_POLL_INTERVAL_S)
        return False

    async def _is_per_service_field_mapped(self) -> bool:
        """Whether the claims mapping declares services.denial_code_items yet.

        Writing before the alias swap risks the reindex copying from a snapshot
        taken before our updates, silently dropping them.
        """
        try:
            mapping = await self.data.get_index_mapping(settings.CLAIMS_INDEX)
        except Exception:
            return False
        # DataServiceClient returns the gateway response wrapped under "mapping"
        # ({"mapping": {"mappings": {...}}}); service-ai-data's own data_manager
        # returns it unwrapped. Unwrap the envelope if present so this works via
        # either path — otherwise the mapping is never detected and this no-ops.
        raw = (mapping or {}).get("mapping", mapping) or {}
        services = (
            raw.get("mappings", {}).get("properties", {}).get("services", {}) or {}
        )
        return "denial_code_items" in (services.get("properties", {}) or {})

    # ------------------------------------------------------------------ #
    # The actual backfill (reuses the canonical ingest aggregation)      #
    # ------------------------------------------------------------------ #

    def _pending_query(self) -> dict[str, Any]:
        """Claims that carry denial codes but no per-service breakdown yet.

        Gating on the claim-level field is what makes the sweep converge: it is the
        union of the per-service items, so a claim with claim-level codes is exactly
        a claim where at least one service line must receive them. Claims with no
        codes at all are correctly skipped — there is nothing to write, and matching
        them would keep the "pending" set permanently non-empty.
        """
        return {
            "bool": {
                "filter": [{"exists": {"field": "denial_code_items"}}],
                "must_not": [
                    {
                        "nested": {
                            "path": "services",
                            "query": {
                                "exists": {"field": "services.denial_code_items.code"}
                            },
                        }
                    }
                ],
            }
        }

    async def run(self) -> int:
        """Scroll pending claims via search_after and bulk-update their services."""
        self.logger.info("per-service denial_code_items backfill: starting")
        processed = 0
        search_after: list[Any] | None = None

        while True:
            query: dict[str, Any] = {
                "size": _PAGE_SIZE,
                "sort": [{"id": "asc"}],
                "query": self._pending_query(),
            }
            if search_after is not None:
                query["search_after"] = search_after

            res = await self.data.search_docs(settings.CLAIMS_INDEX, query)
            hits = res.get("hits", {}).get("hits", [])
            if not hits:
                break

            updates: list[dict[str, Any]] = []
            for hit in hits:
                services = hit.get("_source", {}).get("services") or []
                updates.append(
                    {
                        "_id": hit["_id"],
                        "body": {"services": self._with_per_service_items(services)},
                    }
                )

            if updates:
                await self.data.bulk_update_documents(settings.CLAIMS_INDEX, updates)
            processed += len(hits)

            # Page forward by id. Updated documents drop out of the pending query,
            # but that is harmless for a forward cursor — and it is what makes a
            # later run cheap: only whatever still lacks the field is rescanned.
            search_after = hits[-1].get("sort")
            if search_after is None or len(hits) < _PAGE_SIZE:
                break

        self.logger.info(
            f"per-service denial_code_items backfill: complete, {processed} claims"
        )
        return processed

    def _with_per_service_items(
        self, services: list[dict[str, Any]]
    ) -> list[dict[str, Any]]:
        """Return `services` with each line's denial_code_items attached.

        Uses the same canonical builder as ingest, called per service exactly as
        ``frontend_transform`` and ``claims._build_claim_service_doc`` do, so a
        backfilled value cannot diverge from a newly-ingested one.
        """
        rewritten: list[dict[str, Any]] = []
        for service in services:
            if not isinstance(service, dict):
                rewritten.append(service)
                continue
            updated = dict(service)
            items = _build_denial_code_items([service])
            if items:
                updated["denial_code_items"] = items
            else:
                # Paid lines carry none; drop any stale value rather than leaving
                # something the current rule would not produce.
                updated.pop("denial_code_items", None)
            rewritten.append(updated)
        return rewritten

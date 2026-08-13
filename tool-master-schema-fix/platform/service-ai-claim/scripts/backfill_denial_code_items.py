#!/usr/bin/env python
"""Backfill the canonical ``denial_code_items`` field without reprocessing.

Recomputes ``denial_code_items`` on existing claim-family documents WITHOUT
re-running the AI pipeline.

Why this exists
---------------
AI-14413 / PR #4355 makes denial codes a fully ingest-side, object-mapped field:
``denial_code_items`` (with a flat ``denial_code_items.code`` keyword subfield)
is computed once at ingest and read everywhere. Two things happen automatically
on deploy via ``service-ai-data`` ``ReindexManager``:

  1. the ``nested`` -> ``object`` mapping change is detected and each index is
     reindexed into a fresh object-mapped index (alias swapped), and
  2. nothing recomputes the values — the reindex is a plain copy.

So AFTER a deploy, existing documents sit in the new mapping but still carry the
*old* denial-code values (or none). This script recomputes the values **in place**
using the exact same aggregation the go-forward ingest uses, so backfilled data
is identical to newly-ingested data by construction. It is the cheap alternative
to the ``release-plat-ai-7442-reset-claim-processing`` flag, which forces a full
(LLM) reprocess.

Every input is already in Elasticsearch — the claims index carries
``services[].adjustments`` + ``payment``; ``claim_services`` carries each
service's adjustments; ``claim_encounters`` is the union of its claims — so this
is a pure, deterministic recompute (no model inference).

Order matters: claims first, because the encounter union reads the
(now-backfilled) claims.

Run AFTER the deploy that migrates the mappings (the indices must already be
object-mapped). Idempotent — safe to re-run.

Usage
-----
    poetry run python scripts/backfill_denial_code_items.py --es-url "$ES_URL" --dry-run
    poetry run python scripts/backfill_denial_code_items.py --es-url "$ES_URL"
"""

from __future__ import annotations

import argparse
import asyncio
import logging
from typing import Any

from elasticsearch import AsyncElasticsearch
from elasticsearch.helpers import async_bulk, async_scan

# Single source of truth: import the canonical ingest aggregation rather than
# re-deriving it, so the backfill can never silently diverge from go-forward
# ingest. If these move, the backfill moves with them.
from app.managers.claims import (  # type: ignore
    _build_denial_code_items,
    _merge_denial_code_items,
)

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("backfill_denial_code_items")

BATCH = 1000


def _scan_query(organization_id: str | None) -> dict[str, Any]:
    """Query for the scrolling sweep, optionally scoped to a single org.

    Every claim-family index carries ``organization_id`` (see
    ``organizations._INDICES_MAPPING``), so an org-scoped run touches only that
    org's documents — the safe way to validate the backfill against a real
    environment (e.g. a ``--dry-run`` on dev) before sweeping the whole corpus.
    """
    if organization_id:
        return {
            "query": {
                "bool": {"filter": [{"term": {"organization_id": organization_id}}]}
            }
        }
    return {"query": {"match_all": {}}}


def _doc_update(index: str, doc_id: str, items: list[dict[str, Any]]) -> dict[str, Any]:
    """Build a bulk update action that sets denial_code_items.

    Omits the field when empty so claims/encounters with no codes carry no field,
    matching ingest.
    """
    if items:
        return {
            "_op_type": "update",
            "_index": index,
            "_id": doc_id,
            "doc": {"denial_code_items": items},
        }
    # Remove a now-empty field via a tiny inline script (no-op if absent).
    return {
        "_op_type": "update",
        "_index": index,
        "_id": doc_id,
        "script": {
            "source": "ctx._source.remove('denial_code_items')",
            "lang": "painless",
        },
    }


async def _bulk_update(
    es: AsyncElasticsearch,
    index: str,
    compute,
    *,
    dry_run: bool,
    query: dict[str, Any] | None = None,
) -> int:
    """Scroll `index` and bulk-update denial_code_items in place.

    `compute(source)` returns the recomputed items for each document. `query`
    scopes the scan (defaults to match_all — the whole index).
    """
    count = 0
    scan_query = query or {"query": {"match_all": {}}}

    async def actions():
        nonlocal count
        async for hit in async_scan(
            es, index=index, query=scan_query, preserve_order=False
        ):
            items = await compute(hit["_source"])
            count += 1
            if count % 10000 == 0:
                log.info("  %s: processed %d docs", index, count)
            yield _doc_update(index, hit["_id"], items)

    if dry_run:
        async for _ in actions():
            pass
        log.info("[dry-run] %s: %d docs would be updated", index, count)
        return count

    ok, errors = await async_bulk(es, actions(), chunk_size=BATCH, raise_on_error=False)
    if errors:
        log.error("%s: %d bulk errors (first: %s)", index, len(errors), errors[0])
    log.info("%s: updated %d docs", index, ok)
    return count


async def backfill_claims(es, index, *, dry_run, organization_id=None):
    """Recompute denial_code_items on each claim from its services[]."""

    async def compute(source):
        """Aggregate the claim's services into denial_code_items."""
        return _build_denial_code_items(source.get("services") or [])

    return await _bulk_update(
        es, index, compute, dry_run=dry_run, query=_scan_query(organization_id)
    )


async def backfill_claim_services(es, index, *, dry_run, organization_id=None):
    """Recompute denial_code_items on each claim_services row."""

    async def compute(source):
        """Aggregate the single service (the row itself) into denial_code_items."""
        # A claim_services doc IS one service; the field is always written
        # (possibly []) so the .code facet is consistent for paid rows too.
        return _build_denial_code_items([source])

    return await _bulk_update(
        es, index, compute, dry_run=dry_run, query=_scan_query(organization_id)
    )


async def backfill_claim_encounters(
    es, claims_index, encounters_index, *, dry_run, organization_id=None
):
    """Recompute denial_code_items on each encounter as the union of its claims."""

    async def compute(source):
        """Union the encounter's claims' denial_code_items (same org)."""
        encounter_id = source.get("id")
        org_id = source.get("organization_id")
        if not encounter_id:
            return []
        # Union across the encounter's claims, scoped to the same org so a
        # business id that collides across orgs never merges another org's codes
        # (mirrors the ingest org-scoping). Reads the already-backfilled claims.
        resp = await es.search(
            index=claims_index,
            size=1000,
            _source=["denial_code_items"],
            query={
                "bool": {
                    "filter": [
                        {"term": {"encounter.id": encounter_id}},
                        *([{"term": {"organization_id": org_id}}] if org_id else []),
                    ]
                }
            },
        )
        lists = [
            h["_source"].get("denial_code_items") or [] for h in resp["hits"]["hits"]
        ]
        return _merge_denial_code_items(lists)

    return await _bulk_update(
        es,
        encounters_index,
        compute,
        dry_run=dry_run,
        query=_scan_query(organization_id),
    )


async def main():
    """Backfill all three claim-family indices (claims first)."""
    ap = argparse.ArgumentParser()
    ap.add_argument("--es-url", required=True)
    ap.add_argument("--claims", default="claims")
    ap.add_argument("--claim-services", default="claim_services")
    ap.add_argument("--claim-encounters", default="claim_encounters")
    ap.add_argument(
        "--organization-id",
        default=None,
        help=(
            "Scope the backfill to a single organization_id (all three indices). "
            "Use with --dry-run to validate against one org's data before a full run."
        ),
    )
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()

    es = AsyncElasticsearch(args.es_url)
    org = args.organization_id
    scope = f"organization_id={org}" if org else "whole corpus"
    try:
        log.info("Backfill scope: %s%s", scope, " [dry-run]" if args.dry_run else "")
        log.info("Phase 1/3: claims")
        await backfill_claims(
            es, args.claims, dry_run=args.dry_run, organization_id=org
        )
        if not args.dry_run:
            # The encounter union (phase 3) reads the claims just written in phase
            # 1. async_bulk does not refresh, and ES's default ~1s refresh interval
            # means a fast run (e.g. a single small org) would otherwise union
            # stale/absent claim values. Make the phase-1 writes searchable first.
            await es.indices.refresh(index=args.claims)
        log.info("Phase 2/3: claim_services")
        await backfill_claim_services(
            es, args.claim_services, dry_run=args.dry_run, organization_id=org
        )
        log.info("Phase 3/3: claim_encounters (union across claims)")
        await backfill_claim_encounters(
            es,
            args.claims,
            args.claim_encounters,
            dry_run=args.dry_run,
            organization_id=org,
        )
    finally:
        await es.close()


if __name__ == "__main__":
    asyncio.run(main())

"""Corpus reader/writer helpers for plan_corpus and plan_corpus_metadata.

Provides read access to the ``plan_corpus`` Elasticsearch index, used by
the build pipeline to diff against the existing corpus and by API
dependencies to verify the corpus is non-empty.

Also provides fire-and-forget write helpers for ``plan_corpus_metadata``,
used purely for operational visibility into corpus build runs.
"""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_logging.logging_config import setup_logging

from app.models.build_corpus import IndexingResult

logger = setup_logging()

PLAN_CORPUS_INDEX = "plan_corpus"
PLAN_CORPUS_METADATA_INDEX = "plan_corpus_metadata"


async def get_corpus_plan_ids(
    data_client: DataServiceClient,
) -> set[str]:
    """Return the set of ``original_id`` values already in ``plan_corpus``.

    Returns an empty set on any error so the caller treats the corpus as
    empty and re-processes all plans.
    """
    query: dict[str, Any] = {
        "query": {"match_all": {}},
        "_source": ["original_id"],
        "size": 10000,
    }
    try:
        response = await data_client.search_docs(PLAN_CORPUS_INDEX, query)
        hits = response.get("hits", {}).get("hits", [])
        return {
            h["_source"]["original_id"]
            for h in hits
            if "original_id" in h.get("_source", {})
        }
    except Exception:
        logger.error(
            "Failed to fetch existing corpus plan IDs — treating as empty",
            exc_info=True,
        )
        return set()


async def has_completed_corpus_build(data_client: DataServiceClient) -> bool:
    """Return True if at least one corpus build has status ``COMPLETE``.

    Queries ``plan_corpus_metadata`` for a single COMPLETE document.
    Returns False on any error so callers treat the corpus as not ready.
    """
    query: dict[str, Any] = {
        "query": {"term": {"status": "COMPLETE"}},
        "size": 1,
    }
    try:
        response = await data_client.search_docs(PLAN_CORPUS_METADATA_INDEX, query)
        total = response.get("hits", {}).get("total", {}).get("value", 0)
        return total > 0
    except Exception:
        logger.error(
            "Failed to check for completed corpus build — treating as not ready",
            exc_info=True,
        )
        return False


# ── plan_corpus_metadata write helpers (visibility only) ─────────────────────


async def resolve_stale_builds(data_client: DataServiceClient) -> None:
    """Mark any lingering IN_PROGRESS metadata docs as STALE.

    Called at the start of each build run so a prior crash doesn't leave
    phantom IN_PROGRESS entries.  Failures are swallowed.
    """
    try:
        response = await data_client.search_docs(
            PLAN_CORPUS_METADATA_INDEX,
            {
                "query": {"term": {"status": "IN_PROGRESS"}},
                "size": 100,
            },
        )
        hits = response.get("hits", {}).get("hits", [])
        for hit in hits:
            await data_client.update_document(
                index=PLAN_CORPUS_METADATA_INDEX,
                doc_id=hit["_id"],
                document_body={"status": "STALE"},
            )
        if hits:
            logger.warning(
                "Marked stale corpus build metadata docs",
                count=len(hits),
            )
    except Exception:
        logger.warning(
            "Failed to resolve stale corpus build metadata — skipping",
            exc_info=True,
        )


async def write_corpus_build_start(
    data_client: DataServiceClient,
    total_plans_to_process: int,
) -> str | None:
    """Write an IN_PROGRESS document to plan_corpus_metadata.

    Returns the newly created doc_id, or None if the write fails.
    Failures are swallowed — this index is purely for observability.
    """
    try:
        result = await data_client.create_document(
            PLAN_CORPUS_METADATA_INDEX,
            {
                "status": "IN_PROGRESS",
                "start_time": datetime.now(UTC).isoformat(),
                "total_plans_to_process": total_plans_to_process,
            },
        )
        return result.get("doc_id") or result.get("_id")
    except Exception:
        logger.warning(
            "Failed to write corpus build start metadata — skipping",
            exc_info=True,
        )
        return None


async def write_corpus_build_complete(
    data_client: DataServiceClient,
    doc_id: str | None,
    result: IndexingResult,
    start_time: datetime,
) -> None:
    """Update the IN_PROGRESS metadata doc to COMPLETE (or ERROR).

    No-ops silently if ``doc_id`` is None (start write failed).
    Failures are swallowed — this index is purely for observability.
    """
    if not doc_id:
        return
    end_time = datetime.now(UTC)
    duration_seconds = (end_time - start_time).total_seconds()
    final_status = "COMPLETE" if result.status == "SUCCESS" else "ERROR"
    try:
        await data_client.update_document(
            index=PLAN_CORPUS_METADATA_INDEX,
            doc_id=doc_id,
            document_body={
                "status": final_status,
                "end_time": end_time.isoformat(),
                "duration_seconds": duration_seconds,
                "total_plans_processed": result.indexed_count,
            },
        )
    except Exception:
        logger.warning(
            "Failed to write corpus build complete metadata — skipping",
            exc_info=True,
        )

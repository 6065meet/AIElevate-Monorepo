"""Operational metadata helpers for CMS coverage collection runs."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta

from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_logging.logging_config import setup_logging

from app.core.config import settings
from app.pipelines.cms_coverage_collection.models import CMSCollectionStats

logger = setup_logging()

CMS_COVERAGE_METADATA_INDEX = "cms_coverage_metadata"
CMS_COVERAGE_SCHEMA_REVISION = "1"
CMS_ELAPSED_TIME_RERUN_REASON = "elapsed_time"
CMS_SCHEMA_REVISION_RERUN_REASON = "schema_revision_changed"
CMS_MISSING_COMPLETED_BUILD_RERUN_REASON = "missing_completed_build"
CMS_MISSING_ACTIVE_DOCUMENTS_RERUN_REASON = "missing_active_documents"


def _parse_metadata_timestamp(value: str | None) -> datetime | None:
    if not value:
        return None
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return None
    if parsed.tzinfo is None:
        return parsed.replace(tzinfo=UTC)
    return parsed.astimezone(UTC)


def _completed_at(source: dict) -> datetime | None:
    return _parse_metadata_timestamp(
        source.get("end_time")
    ) or _parse_metadata_timestamp(source.get("start_time"))


async def resolve_stale_builds(data_client: DataServiceClient) -> None:
    """Mark lingering CMS in-progress metadata docs as stale."""
    try:
        response = await data_client.search_docs(
            CMS_COVERAGE_METADATA_INDEX,
            {
                "query": {"bool": {"filter": [{"term": {"status": "IN_PROGRESS"}}]}},
                "size": 100,
            },
        )
        for hit in response.get("hits", {}).get("hits", []):
            await data_client.update_document(
                index=CMS_COVERAGE_METADATA_INDEX,
                doc_id=hit["_id"],
                document_body={"status": "STALE"},
            )
    except Exception:
        logger.warning("Failed to resolve stale CMS coverage metadata", exc_info=True)


async def get_latest_completed_build(
    data_client: DataServiceClient,
) -> dict | None:
    """Return the newest completed CMS coverage metadata doc."""
    response = await data_client.search_docs(
        CMS_COVERAGE_METADATA_INDEX,
        {
            "query": {"bool": {"filter": [{"term": {"status": "COMPLETE"}}]}},
            "sort": [{"end_time": {"order": "desc"}}],
            "size": 1,
        },
    )
    hits = response.get("hits", {}).get("hits", [])
    return hits[0] if hits else None


def get_rerun_reason(source: dict, *, now: datetime | None = None) -> str | None:
    """Return why one completed CMS collection should be rebuilt."""
    if source.get("rerun_required"):
        return source.get("rerun_reason") or CMS_ELAPSED_TIME_RERUN_REASON
    if source.get("schema_revision") != CMS_COVERAGE_SCHEMA_REVISION:
        return CMS_SCHEMA_REVISION_RERUN_REASON

    completed_at = _completed_at(source)
    if completed_at is None:
        return None
    threshold = (now or datetime.now(UTC)) - timedelta(
        days=settings.CMS_COVERAGE_STALE_AFTER_DAYS
    )
    if completed_at < threshold:
        return CMS_ELAPSED_TIME_RERUN_REASON
    return None


async def has_active_cms_documents(data_client: DataServiceClient) -> bool:
    """Return whether active CMS article entrypoint docs exist."""
    response = await data_client.search_docs(
        "cms_local_coverage_articles",
        {
            "query": {"bool": {"filter": [{"term": {"is_active": True}}]}},
            "size": 1,
        },
    )
    return bool(response.get("hits", {}).get("hits", []))


async def get_collection_rerun_reason(
    data_client: DataServiceClient,
    *,
    now: datetime | None = None,
) -> str | None:
    """Return why CMS coverage data should be recollected, if needed."""
    latest_completed = await get_latest_completed_build(data_client)
    if latest_completed is None:
        return CMS_MISSING_COMPLETED_BUILD_RERUN_REASON
    rerun_reason = get_rerun_reason(latest_completed.get("_source", {}), now=now)
    if rerun_reason:
        return rerun_reason
    if not await has_active_cms_documents(data_client):
        return CMS_MISSING_ACTIVE_DOCUMENTS_RERUN_REASON
    return None


async def write_collection_start(
    data_client: DataServiceClient,
    *,
    run_id: str,
) -> str | None:
    """Write an IN_PROGRESS CMS collection metadata document."""
    try:
        result = await data_client.create_document(
            CMS_COVERAGE_METADATA_INDEX,
            {
                "pipeline": "cms_coverage_collection",
                "status": "IN_PROGRESS",
                "run_id": run_id,
                "schema_revision": CMS_COVERAGE_SCHEMA_REVISION,
                "rerun_required": False,
                "rerun_reason": None,
                "start_time": datetime.now(UTC).isoformat(),
            },
        )
        return result.get("doc_id") or result.get("_id")
    except Exception:
        logger.warning("Failed to write CMS collection start metadata", exc_info=True)
        return None


async def write_collection_complete(
    data_client: DataServiceClient,
    *,
    doc_id: str | None,
    run_id: str,
    success: bool,
    start_time: datetime,
    stats: CMSCollectionStats,
    error_message: str | None = None,
) -> None:
    """Update CMS collection metadata to COMPLETE or ERROR."""
    if not doc_id:
        return
    end_time = datetime.now(UTC)
    try:
        await data_client.update_document(
            index=CMS_COVERAGE_METADATA_INDEX,
            doc_id=doc_id,
            document_body={
                "status": "COMPLETE" if success else "ERROR",
                "run_id": run_id,
                "schema_revision": CMS_COVERAGE_SCHEMA_REVISION,
                "rerun_required": False,
                "rerun_reason": None,
                "end_time": end_time.isoformat(),
                "duration_seconds": (end_time - start_time).total_seconds(),
                "states_processed": stats.states_processed,
                "articles_written": stats.articles_written,
                "code_lookup_written": stats.code_lookup_written,
                "documents_written": stats.documents_written,
                "source_files": stats.source_files,
                "errors": stats.errors,
                "error_message": error_message,
            },
        )
    except Exception:
        logger.warning(
            "Failed to write CMS collection completion metadata",
            run_id=run_id,
            exc_info=True,
        )

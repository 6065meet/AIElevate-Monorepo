"""Operational metadata helpers for ICD-10 corpus build runs."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta

from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_logging.logging_config import setup_logging

from app.core.config import settings
from app.pipelines.icd10_collection.models import BuildStats

logger = setup_logging()

ICD10_CORPUS_METADATA_INDEX = "icd10_corpus_metadata"
ICD10_CORPUS_SCHEMA_REVISION = "2"
ICD10_ELAPSED_TIME_RERUN_REASON = "elapsed_time"
ICD10_SCHEMA_REVISION_RERUN_REASON = "schema_revision_changed"
ICD10_MISSING_COMPLETED_BUILD_RERUN_REASON = "missing_completed_build"
ICD10_MISSING_ACTIVE_DOCUMENTS_RERUN_REASON = "missing_active_documents"


def _parse_metadata_timestamp(value: str | None) -> datetime | None:
    """Parse an ISO timestamp from ICD-10 corpus metadata."""
    if not value:
        return None
    normalized = value.replace("Z", "+00:00")
    try:
        parsed = datetime.fromisoformat(normalized)
    except ValueError:
        return None
    if parsed.tzinfo is None:
        return parsed.replace(tzinfo=UTC)
    return parsed.astimezone(UTC)


def _completed_at(source: dict) -> datetime | None:
    """Return the best available completion timestamp for one metadata doc."""
    return _parse_metadata_timestamp(
        source.get("end_time")
    ) or _parse_metadata_timestamp(source.get("start_time"))


async def resolve_stale_builds(
    data_client: DataServiceClient,
    *,
    fiscal_year: str,
) -> None:
    """Mark lingering in-progress build records as stale for one fiscal year."""
    query = {
        "query": {
            "bool": {
                "filter": [
                    {"term": {"fiscal_year": fiscal_year}},
                    {"term": {"status": "IN_PROGRESS"}},
                ]
            }
        },
        "size": 100,
    }
    try:
        response = await data_client.search_docs(
            ICD10_CORPUS_METADATA_INDEX,
            query,
        )
        hits = response.get("hits", {}).get("hits", [])
        for hit in hits:
            await data_client.update_document(
                index=ICD10_CORPUS_METADATA_INDEX,
                doc_id=hit["_id"],
                document_body={"status": "STALE"},
            )
        if hits:
            logger.warning(
                "Marked stale ICD-10 corpus build metadata docs",
                fiscal_year=fiscal_year,
                count=len(hits),
            )
    except Exception:
        logger.warning(
            "Failed to resolve stale ICD-10 corpus build metadata",
            fiscal_year=fiscal_year,
            exc_info=True,
        )


async def mark_schema_outdated_builds(
    data_client: DataServiceClient,
    *,
    fiscal_year: str,
) -> None:
    """Mark completed builds as requiring rerun when schema revision changes."""
    query = {
        "query": {
            "bool": {
                "filter": [
                    {"term": {"fiscal_year": fiscal_year}},
                    {"term": {"status": "COMPLETE"}},
                ]
            }
        },
        "size": 100,
    }
    try:
        response = await data_client.search_docs(
            ICD10_CORPUS_METADATA_INDEX,
            query,
        )
        hits = response.get("hits", {}).get("hits", [])
        for hit in hits:
            source = hit.get("_source", {})
            if source.get("schema_revision") == ICD10_CORPUS_SCHEMA_REVISION:
                continue
            await data_client.update_document(
                index=ICD10_CORPUS_METADATA_INDEX,
                doc_id=hit["_id"],
                document_body={
                    "rerun_required": True,
                    "rerun_reason": ICD10_SCHEMA_REVISION_RERUN_REASON,
                },
            )
        if hits:
            logger.info(
                "Checked ICD-10 corpus metadata for schema drift",
                fiscal_year=fiscal_year,
                count=len(hits),
                schema_revision=ICD10_CORPUS_SCHEMA_REVISION,
            )
    except Exception:
        logger.warning(
            "Failed to mark schema-outdated ICD-10 corpus builds",
            fiscal_year=fiscal_year,
            exc_info=True,
        )


async def mark_elapsed_outdated_builds(
    data_client: DataServiceClient,
    *,
    fiscal_year: str,
    now: datetime | None = None,
) -> None:
    """Mark completed builds as requiring rerun when they exceed max age."""
    threshold = (now or datetime.now(UTC)) - timedelta(
        days=settings.ICD10_STALE_AFTER_DAYS
    )
    query = {
        "query": {
            "bool": {
                "filter": [
                    {"term": {"fiscal_year": fiscal_year}},
                    {"term": {"status": "COMPLETE"}},
                ]
            }
        },
        "size": 100,
    }
    try:
        response = await data_client.search_docs(
            ICD10_CORPUS_METADATA_INDEX,
            query,
        )
        hits = response.get("hits", {}).get("hits", [])
        for hit in hits:
            source = hit.get("_source", {})
            completed_at = _completed_at(source)
            if completed_at is None or completed_at >= threshold:
                continue
            await data_client.update_document(
                index=ICD10_CORPUS_METADATA_INDEX,
                doc_id=hit["_id"],
                document_body={
                    "rerun_required": True,
                    "rerun_reason": ICD10_ELAPSED_TIME_RERUN_REASON,
                },
            )
        if hits:
            logger.info(
                "Checked ICD-10 corpus metadata for elapsed-time staleness",
                fiscal_year=fiscal_year,
                count=len(hits),
                stale_after_days=settings.ICD10_STALE_AFTER_DAYS,
            )
    except Exception:
        logger.warning(
            "Failed to mark elapsed-time stale ICD-10 corpus builds",
            fiscal_year=fiscal_year,
            exc_info=True,
        )


async def get_latest_completed_build(
    data_client: DataServiceClient,
    *,
    fiscal_year: str,
) -> dict | None:
    """Return the newest completed metadata doc for one fiscal year."""
    response = await data_client.search_docs(
        ICD10_CORPUS_METADATA_INDEX,
        {
            "query": {
                "bool": {
                    "filter": [
                        {"term": {"fiscal_year": fiscal_year}},
                        {"term": {"status": "COMPLETE"}},
                    ]
                }
            },
            "sort": [{"end_time": {"order": "desc"}}],
            "size": 1,
        },
    )
    hits = response.get("hits", {}).get("hits", [])
    if not hits:
        return None
    return hits[0]


async def has_active_corpus_documents(
    data_client: DataServiceClient,
    *,
    fiscal_year: str,
) -> bool:
    """Return whether active ICD-10 code documents exist for one fiscal year."""
    response = await data_client.search_docs(
        "icd10_codes",
        {
            "query": {
                "bool": {
                    "filter": [
                        {"term": {"fiscal_year": fiscal_year}},
                        {"term": {"is_active": True}},
                    ]
                }
            },
            "size": 1,
        },
    )
    hits = response.get("hits", {}).get("hits", [])
    return bool(hits)


def get_rerun_reason(
    source: dict,
    *,
    now: datetime | None = None,
) -> str | None:
    """Return the rerun reason for one completed metadata source, if any."""
    if source.get("rerun_required"):
        return source.get("rerun_reason") or ICD10_ELAPSED_TIME_RERUN_REASON
    if source.get("schema_revision") != ICD10_CORPUS_SCHEMA_REVISION:
        return ICD10_SCHEMA_REVISION_RERUN_REASON

    completed_at = _completed_at(source)
    if completed_at is None:
        return None

    threshold = (now or datetime.now(UTC)) - timedelta(
        days=settings.ICD10_STALE_AFTER_DAYS
    )
    if completed_at < threshold:
        return ICD10_ELAPSED_TIME_RERUN_REASON
    return None


async def get_collection_rerun_reason(
    data_client: DataServiceClient,
    *,
    fiscal_year: str,
    now: datetime | None = None,
) -> str | None:
    """Return why one fiscal-year corpus should be recollected, if needed."""
    latest_completed_build = await get_latest_completed_build(
        data_client,
        fiscal_year=fiscal_year,
    )
    if latest_completed_build is None:
        return ICD10_MISSING_COMPLETED_BUILD_RERUN_REASON

    latest_source = latest_completed_build.get("_source", {})
    rerun_reason = get_rerun_reason(latest_source, now=now)
    if rerun_reason:
        return rerun_reason

    if not await has_active_corpus_documents(data_client, fiscal_year=fiscal_year):
        return ICD10_MISSING_ACTIVE_DOCUMENTS_RERUN_REASON
    return None


async def write_corpus_build_start(
    data_client: DataServiceClient,
    *,
    fiscal_year: str,
    run_id: str,
) -> str | None:
    """Write an IN_PROGRESS build metadata document."""
    try:
        await mark_schema_outdated_builds(
            data_client,
            fiscal_year=fiscal_year,
        )
        await mark_elapsed_outdated_builds(
            data_client,
            fiscal_year=fiscal_year,
        )
        result = await data_client.create_document(
            ICD10_CORPUS_METADATA_INDEX,
            {
                "pipeline": "icd10_collection",
                "status": "IN_PROGRESS",
                "fiscal_year": fiscal_year,
                "run_id": run_id,
                "schema_revision": ICD10_CORPUS_SCHEMA_REVISION,
                "rerun_required": False,
                "rerun_reason": None,
                "start_time": datetime.now(UTC).isoformat(),
            },
        )
        return result.get("doc_id") or result.get("_id")
    except Exception:
        logger.warning(
            "Failed to write ICD-10 corpus build start metadata",
            fiscal_year=fiscal_year,
            run_id=run_id,
            exc_info=True,
        )
        return None


async def write_corpus_build_complete(
    data_client: DataServiceClient,
    *,
    doc_id: str | None,
    fiscal_year: str,
    run_id: str,
    success: bool,
    start_time: datetime,
    stats: BuildStats,
    error_message: str | None = None,
) -> None:
    """Update the build metadata doc to COMPLETE or ERROR."""
    if not doc_id:
        return

    end_time = datetime.now(UTC)
    duration_seconds = (end_time - start_time).total_seconds()
    status = "COMPLETE" if success else "ERROR"

    try:
        await data_client.update_document(
            index=ICD10_CORPUS_METADATA_INDEX,
            doc_id=doc_id,
            document_body={
                "status": status,
                "fiscal_year": fiscal_year,
                "run_id": run_id,
                "schema_revision": ICD10_CORPUS_SCHEMA_REVISION,
                "rerun_required": False,
                "rerun_reason": None,
                "end_time": end_time.isoformat(),
                "duration_seconds": duration_seconds,
                "codes_written": stats.codes_written,
                "notes_written": stats.notes_written,
                "rules_written": stats.rules_written,
                "error_message": error_message,
            },
        )
    except Exception:
        logger.warning(
            "Failed to write ICD-10 corpus build completion metadata",
            fiscal_year=fiscal_year,
            run_id=run_id,
            exc_info=True,
        )

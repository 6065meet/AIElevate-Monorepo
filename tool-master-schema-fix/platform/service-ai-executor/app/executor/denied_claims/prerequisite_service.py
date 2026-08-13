"""Denied-claims prerequisite sweep and readiness status."""

from __future__ import annotations

import asyncio
from collections.abc import Awaitable, Callable
from typing import Any

from library_ai_api_client.api_client import APIClient
from library_ai_data_client.data_service_client import (
    DataServiceClient,
    DataServiceUnavailable,
)
from library_ai_logging.logging_config import setup_logging
from library_ai_redis_client import RedisManager
from library_ai_relational_data_client import RelationalDataServiceClient

from app.core.config import settings
from app.managers.corpus_manager import (
    recent_icd10_fiscal_years,
    trigger_build_corpus,
    trigger_cms_coverage_collection,
    trigger_icd10_collection,
)
from app.services.backend import use_relational_db

logger = setup_logging(__name__)

PLAN_CORPUS_INDEX = "plan_corpus"
PLAN_CORPUS_METADATA_INDEX = "plan_corpus_metadata"
ICD10_CORPUS_METADATA_INDEX = "icd10_corpus_metadata"
ICD10_CODES_INDEX = "icd10_codes"
ICD10_NOTES_INDEX = "icd10_notes"
ICD10_RULES_INDEX = "icd10_rules"
CMS_COVERAGE_METADATA_INDEX = "cms_coverage_metadata"
CMS_LOCAL_COVERAGE_ARTICLES_INDEX = "cms_local_coverage_articles"
CMS_ARTICLE_CODE_LOOKUP_INDEX = "cms_article_code_lookup"
CMS_COVERAGE_DOCUMENTS_INDEX = "cms_coverage_documents"


class DeniedClaimsPrerequisiteService:
    """Coordinate prerequisite checks used before denied-claims enqueue sweeps."""

    def __init__(
        self,
        *,
        data_service: DataServiceClient,
        relational_client: RelationalDataServiceClient | None = None,
        api_client: APIClient,
        redis_client: RedisManager | None = None,
    ) -> None:
        """Initialize prerequisite dependencies."""
        self._data_service = data_service
        self._relational_client = relational_client
        self._api_client = api_client
        self._redis_client = redis_client

    async def _use_relational(self) -> bool:
        """Centralized check for relational data enablement."""
        return await use_relational_db()

    @staticmethod
    def _relational_row_data(item: dict[str, Any]) -> dict[str, Any]:
        """Return relational row data from either flat rows or RowResponse envelopes."""
        data = dict(item.get("data") or item)
        row_id = item.get("id") or data.get("id")
        if row_id is not None:
            data["id"] = row_id
        return data

    async def run_prerequisite_sweep(
        self,
        *,
        phase_callback: Callable[[str], Awaitable[None]] | None = None,
    ) -> bool:
        """Run prerequisite work before queueing denied-claims orgs."""
        await self._notify_phase(phase_callback, "readiness_check")
        if not await self.is_data_service_ready():
            logger.warning(
                "Data service is not ready — skipping enqueue sweep prerequisites"
            )
            return False

        await self._notify_phase(phase_callback, "trigger_prerequisites")
        try:
            await self.trigger_corpus_builds()
        except Exception as e:  # noqa: BLE001
            logger.error("Corpus trigger failed — stopping enqueue sweep: %s", e)
            return False

        await self._notify_phase(phase_callback, "waiting")
        logger.info("Waiting 30 seconds before queue enqueue sweep")
        await asyncio.sleep(30)
        await self._notify_phase(phase_callback, "readiness_verify")
        statuses = await self.get_prerequisite_statuses()
        if not self._all_prerequisites_ready(statuses):
            logger.warning(
                "Denied-claims prerequisites are not ready after trigger",
                statuses=statuses,
            )
            return False
        return True

    async def get_prerequisite_statuses(self) -> dict[str, Any]:
        """Return executor-facing readiness details for prerequisite corpora."""
        fiscal_years = recent_icd10_fiscal_years()
        build_corpus = await self.get_build_corpus_status()
        icd10 = {
            fiscal_year: await self.get_icd10_fiscal_year_status(fiscal_year)
            for fiscal_year in fiscal_years
        }
        cms_coverage = await self.get_cms_coverage_status()
        return {
            "build_corpus": build_corpus,
            "icd10": icd10,
            "cms_coverage": cms_coverage,
        }

    @staticmethod
    def _all_prerequisites_ready(statuses: dict[str, Any]) -> bool:
        icd10_statuses = statuses.get("icd10") or {}
        return (
            bool((statuses.get("build_corpus") or {}).get("ready"))
            and bool((statuses.get("cms_coverage") or {}).get("ready"))
            and bool(icd10_statuses)
            and all(bool(status.get("ready")) for status in icd10_statuses.values())
        )

    async def is_data_service_ready(self) -> bool:
        """Return True only when data service is ready to serve requests."""
        if await self._use_relational():
            if self._relational_client is None:
                logger.error("Relational data client unavailable")
                return False
            try:
                status = await self._relational_client.get_status()
            except Exception:
                logger.error(
                    "Cannot reach relational data service for readiness check",
                    exc_info=True,
                )
                return False
            if status.get("status") != "ready":
                logger.warning("Relational data service is not ready: %s", status)
                return False
            return True

        try:
            status = await self._data_service.get_setup_status()
        except DataServiceUnavailable:
            logger.error("Cannot reach data service for readiness check", exc_info=True)
            return False

        if not status.get("elastic_connected"):
            logger.warning(
                "Data service ES not connected — bootstrap_status=%s",
                status.get("bootstrap_status"),
            )
            return False

        bootstrap_status = status.get("bootstrap_status")
        if bootstrap_status != "complete":
            logger.warning(
                "Data service bootstrap not complete: status=%s error=%s",
                bootstrap_status,
                status.get("bootstrap_error"),
            )
            return False

        return True

    async def trigger_corpus_builds(self) -> None:
        """Trigger prerequisite corpus builds via the workflow service."""
        logger.info("Triggering corpus build on workflow service")
        await trigger_build_corpus(self._api_client)
        for fiscal_year in recent_icd10_fiscal_years():
            logger.info(
                "Triggering ICD-10 collection on workflow service",
                fiscal_year=fiscal_year,
            )
            await trigger_icd10_collection(
                self._api_client,
                fiscal_year=fiscal_year,
            )
        logger.info("Triggering CMS coverage collection on workflow service")
        await trigger_cms_coverage_collection(self._api_client)

    async def get_build_corpus_status(self) -> dict[str, Any]:
        """Return status for build_corpus prerequisite indices."""
        if await self._use_relational():
            return await self._get_build_corpus_status_relational()

        latest_metadata = await self._get_latest_metadata_doc(
            PLAN_CORPUS_METADATA_INDEX,
            {"query": {"match_all": {}}, "sort": [{"start_time": {"order": "desc"}}]},
        )
        corpus_doc_count = await self._count_documents(PLAN_CORPUS_INDEX)
        in_progress = await self._is_workflow_lock_active("corpus_build")
        latest_source = latest_metadata.get("_source", {}) if latest_metadata else {}
        latest_status = latest_source.get("status")
        ready = (
            (not in_progress) and latest_status == "COMPLETE" and corpus_doc_count > 0
        )
        return {
            "ready": ready,
            "document_count": corpus_doc_count,
            "latest_metadata": self._serialize_hit(latest_metadata),
        }

    async def get_icd10_fiscal_year_status(self, fiscal_year: str) -> dict[str, Any]:
        """Return status for one ICD-10 fiscal-year corpus."""
        if await self._use_relational():
            return await self._get_icd10_fiscal_year_status_relational(fiscal_year)

        latest_metadata = await self._get_latest_metadata_doc(
            ICD10_CORPUS_METADATA_INDEX,
            {
                "query": {
                    "bool": {
                        "filter": [{"term": {"fiscal_year": fiscal_year}}],
                    }
                },
                "sort": [{"start_time": {"order": "desc"}}],
            },
        )
        active_counts = {
            ICD10_CODES_INDEX: await self._count_active_icd10_documents(
                ICD10_CODES_INDEX,
                fiscal_year,
            ),
            ICD10_NOTES_INDEX: await self._count_active_icd10_documents(
                ICD10_NOTES_INDEX,
                fiscal_year,
            ),
            ICD10_RULES_INDEX: await self._count_active_icd10_documents(
                ICD10_RULES_INDEX,
                fiscal_year,
            ),
        }
        in_progress = await self._is_workflow_lock_active(
            f"icd10_collection_build:{fiscal_year}"
        )
        latest_source = latest_metadata.get("_source", {}) if latest_metadata else {}
        latest_status = latest_source.get("status")
        rerun_required = bool(latest_source.get("rerun_required", False))
        ready = (
            (not in_progress)
            and latest_status == "COMPLETE"
            and (not rerun_required)
            and all(count > 0 for count in active_counts.values())
        )
        return {
            "ready": ready,
            "latest_metadata": self._serialize_hit(latest_metadata),
        }

    async def get_cms_coverage_status(self) -> dict[str, Any]:
        """Return status for CMS NCD/LCD/article prerequisite indices."""
        if await self._use_relational():
            return {
                "ready": True,
                "document_counts": {},
                "latest_metadata": None,
                "skipped": True,
                "skip_reason": "relational_path_not_applicable",
            }

        latest_metadata = await self._get_latest_metadata_doc(
            CMS_COVERAGE_METADATA_INDEX,
            {
                "query": {"match_all": {}},
                "sort": [{"start_time": {"order": "desc"}}],
            },
        )
        counts = {
            CMS_LOCAL_COVERAGE_ARTICLES_INDEX: await self._count_active_documents(
                CMS_LOCAL_COVERAGE_ARTICLES_INDEX,
            ),
            CMS_ARTICLE_CODE_LOOKUP_INDEX: await self._count_active_documents(
                CMS_ARTICLE_CODE_LOOKUP_INDEX,
            ),
            CMS_COVERAGE_DOCUMENTS_INDEX: await self._count_active_documents(
                CMS_COVERAGE_DOCUMENTS_INDEX,
            ),
        }
        in_progress = await self._is_workflow_lock_active(
            "cms_coverage_collection_build"
        )
        latest_source = latest_metadata.get("_source", {}) if latest_metadata else {}
        latest_status = latest_source.get("status")
        rerun_required = bool(latest_source.get("rerun_required", False))
        ready = (
            (not in_progress)
            and latest_status == "COMPLETE"
            and (not rerun_required)
            and all(count > 0 for count in counts.values())
        )
        return {
            "ready": ready,
            "document_counts": counts,
            "latest_metadata": self._serialize_hit(latest_metadata),
        }

    async def _get_build_corpus_status_relational(self) -> dict[str, Any]:
        latest_metadata = await self._query_latest_relational_row(
            "plan_corpus_metadata",
            order_field="start_time",
        )
        corpus_doc_count = await self._count_relational_rows("plan_corpus_document")
        in_progress = await self._is_workflow_lock_active("corpus_build")
        latest_status = (latest_metadata or {}).get("status")
        ready = (
            (not in_progress) and latest_status == "COMPLETE" and corpus_doc_count > 0
        )
        return {
            "ready": ready,
            "document_count": corpus_doc_count,
            "latest_metadata": self._serialize_relational_item(latest_metadata),
        }

    async def _get_icd10_fiscal_year_status_relational(
        self, fiscal_year: str
    ) -> dict[str, Any]:
        latest_metadata = await self._query_latest_relational_row(
            "icd10_corpus_metadata",
            filters=[{"field": "fiscal_year", "operator": "eq", "value": fiscal_year}],
            order_field="start_time",
        )
        active_counts = {
            index: await self._count_relational_rows(
                "icd10_corpus_document",
                filters=[
                    {"field": "fiscal_year", "operator": "eq", "value": fiscal_year},
                    {
                        "field": "corpus_type",
                        "operator": "eq",
                        "value": self._icd10_corpus_type(index),
                    },
                    {"field": "is_active", "operator": "eq", "value": True},
                ],
            )
            for index in (
                ICD10_CODES_INDEX,
                ICD10_NOTES_INDEX,
                ICD10_RULES_INDEX,
            )
        }
        in_progress = await self._is_workflow_lock_active(
            f"icd10_collection_build:{fiscal_year}"
        )
        latest_status = (latest_metadata or {}).get("status")
        rerun_required = bool((latest_metadata or {}).get("rerun_required", False))
        ready = (
            (not in_progress)
            and latest_status == "COMPLETE"
            and (not rerun_required)
            and all(count > 0 for count in active_counts.values())
        )
        return {
            "ready": ready,
            "latest_metadata": self._serialize_relational_item(latest_metadata),
        }

    @staticmethod
    def _icd10_corpus_type(index: str) -> str:
        return {
            ICD10_CODES_INDEX: "codes",
            ICD10_NOTES_INDEX: "notes",
            ICD10_RULES_INDEX: "rules",
        }[index]

    async def _query_latest_relational_row(
        self,
        table: str,
        *,
        filters: list[dict[str, Any]] | None = None,
        order_field: str,
    ) -> dict[str, Any] | None:
        if self._relational_client is None:
            return None
        response = await self._relational_client.query_table(
            table,
            filters=filters or [],
            order_by=[{"field": order_field, "direction": "desc"}],
            page=1,
            page_size=1,
        )
        items = response.get("items", [])
        return self._relational_row_data(items[0]) if items else None

    async def _count_relational_rows(
        self,
        table: str,
        *,
        filters: list[dict[str, Any]] | None = None,
    ) -> int:
        if self._relational_client is None:
            return 0
        response = await self._relational_client.query_table(
            table,
            filters=filters or [],
            page=1,
            page_size=1,
            select=["id"],
        )
        return int(response.get("total", 0))

    async def _get_latest_metadata_doc(
        self,
        index: str,
        query: dict[str, Any],
    ) -> dict[str, Any] | None:
        response = await self._data_service.search_docs(
            index,
            {**query, "size": 1},
        )
        hits = response.get("hits", {}).get("hits", [])
        return hits[0] if hits else None

    async def _count_documents(
        self,
        index: str,
        query: dict[str, Any] | None = None,
    ) -> int:
        response = await self._data_service.search_docs(
            index,
            {
                "query": query or {"match_all": {}},
                "size": 0,
            },
        )
        return int(response.get("hits", {}).get("total", {}).get("value", 0))

    async def _count_active_icd10_documents(
        self,
        index: str,
        fiscal_year: str,
    ) -> int:
        return await self._count_documents(
            index,
            {
                "bool": {
                    "filter": [
                        {"term": {"fiscal_year": fiscal_year}},
                        {"term": {"is_active": True}},
                    ]
                }
            },
        )

    async def _count_active_documents(self, index: str) -> int:
        return await self._count_documents(
            index,
            {"bool": {"filter": [{"term": {"is_active": True}}]}},
        )

    async def _is_workflow_lock_active(self, lock_name: str) -> bool:
        if not self._redis_client:
            return False
        return (
            await self._redis_client.client.get(self._workflow_lock_key(lock_name))
        ) is not None

    def _workflow_lock_key(self, lock_name: str) -> str:
        return f"{settings.WORKFLOW_REDIS_KEY_PREFIX}:{lock_name}"

    def _serialize_hit(self, hit: dict[str, Any] | None) -> dict[str, Any] | None:
        if hit is None:
            return None
        return {
            "id": hit.get("_id"),
            "source": hit.get("_source", {}),
        }

    def _serialize_relational_item(
        self, item: dict[str, Any] | None
    ) -> dict[str, Any] | None:
        if item is None:
            return None
        return {
            "id": item.get("id"),
            "source": {k: v for k, v in item.items() if k != "id"},
        }

    async def _notify_phase(
        self,
        phase_callback: Callable[[str], Awaitable[None]] | None,
        phase: str,
    ) -> None:
        if phase_callback is None:
            return
        await phase_callback(phase)

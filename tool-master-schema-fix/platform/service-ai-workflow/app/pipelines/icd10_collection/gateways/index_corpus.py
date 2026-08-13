"""Write ICD-10 collection artifacts through the data service client."""

from __future__ import annotations

from collections.abc import Callable
from typing import Any

from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_logging.logging_config import setup_logging

from app.pipelines.icd10_collection.models import ICD10Code, ICD10Note, ICD10Rule

logger = setup_logging()


class IndexCorpusWriter:
    """Persist ICD-10 corpus artifacts into stable service-owned indices."""

    CODES_INDEX = "icd10_codes"
    NOTES_INDEX = "icd10_notes"
    RULES_INDEX = "icd10_rules"
    _PAGE_SIZE = 1000
    _SORT_FIELDS = {
        CODES_INDEX: "code_normalized",
        NOTES_INDEX: "note_id",
        RULES_INDEX: "rule_id",
    }

    def __init__(self, data_client: DataServiceClient | None = None) -> None:
        """Initialize the data service client used for corpus writes."""
        self.data_client = data_client or DataServiceClient(timeout=60)

    async def validate_target_indices(self) -> None:
        """Fail fast if the service-owned ICD-10 indices do not exist yet."""
        for index_name in self._SORT_FIELDS:
            try:
                await self.data_client.search_docs(
                    index_name,
                    {"query": {"match_all": {}}, "size": 0},
                )
            except Exception as exc:
                if self._is_missing_index_error(exc):
                    raise RuntimeError(
                        "ICD-10 target index "
                        f"'{index_name}' is missing in service-ai-data. "
                        "Run service-ai-data bootstrap so the ICD-10 mappings are "
                        "created before running icd10_collection."
                    ) from exc
                raise

    async def write_codes(self, *, codes: list[ICD10Code], run_id: str) -> None:
        """Write one batch of code documents as inactive run-scoped records."""
        if not codes:
            return
        await self._write_documents(
            index_name=self.CODES_INDEX,
            documents=self._build_documents(
                codes,
                run_id=run_id,
                raw_id_factory=lambda code: code.code_normalized,
            ),
        )

    async def write_notes(self, *, notes: list[ICD10Note], run_id: str) -> None:
        """Write one batch of note documents as inactive run-scoped records."""
        if not notes:
            return
        await self._write_documents(
            index_name=self.NOTES_INDEX,
            documents=self._build_documents(
                notes,
                run_id=run_id,
                raw_id_factory=lambda note: note.note_id,
            ),
        )

    async def write_rules(self, *, rules: list[ICD10Rule], run_id: str) -> None:
        """Write one batch of rule documents as inactive run-scoped records."""
        if not rules:
            return
        await self._write_documents(
            index_name=self.RULES_INDEX,
            documents=self._build_documents(
                rules,
                run_id=run_id,
                raw_id_factory=lambda rule: rule.rule_id,
            ),
        )

    async def activate_run(self, *, fiscal_year: str, run_id: str) -> None:
        """Promote one completed run to active status across all corpus indices."""
        for index_name in self._SORT_FIELDS:
            await self._set_documents_active(
                index_name=index_name,
                query=self._active_fiscal_year_query(fiscal_year=fiscal_year),
                is_active=False,
            )
            await self._set_documents_active(
                index_name=index_name,
                query=self._run_query(fiscal_year=fiscal_year, run_id=run_id),
                is_active=True,
            )

    async def cleanup_run(self, *, fiscal_year: str, run_id: str) -> None:
        """Delete all documents for one failed or superseded run."""
        query = self._run_query(fiscal_year=fiscal_year, run_id=run_id)
        for index_name in self._SORT_FIELDS:
            try:
                await self.data_client.delete_by_query(
                    index=index_name,
                    query_body=query,
                )
            except Exception as exc:
                if self._is_missing_index_error(exc):
                    logger.warning(
                        "Skipping ICD-10 cleanup for missing index",
                        index=index_name,
                        fiscal_year=fiscal_year,
                        run_id=run_id,
                    )
                    continue
                raise

    async def cleanup_inactive_runs(
        self,
        *,
        fiscal_year: str,
        keep_run_id: str,
    ) -> None:
        """Delete inactive documents from older runs for one fiscal year."""
        query = {
            "query": {
                "bool": {
                    "filter": [
                        {"term": {"fiscal_year": fiscal_year}},
                        {"term": {"is_active": False}},
                    ],
                    "must_not": [{"term": {"run_id": keep_run_id}}],
                }
            }
        }
        for index_name in self._SORT_FIELDS:
            try:
                await self.data_client.delete_by_query(
                    index=index_name,
                    query_body=query,
                )
            except Exception as exc:
                if self._is_missing_index_error(exc):
                    logger.warning(
                        "Skipping inactive ICD-10 cleanup for missing index",
                        index=index_name,
                        fiscal_year=fiscal_year,
                        keep_run_id=keep_run_id,
                    )
                    continue
                raise

    async def close(self) -> None:
        """Close the underlying data client."""
        await self.data_client.close()

    async def _set_documents_active(
        self,
        *,
        index_name: str,
        query: dict[str, Any],
        is_active: bool,
    ) -> None:
        """Update one query-matched document set to the requested active flag."""
        sort_field = self._SORT_FIELDS[index_name]
        search_after: list[Any] | None = None

        while True:
            page = await self._search_documents_page(
                index_name=index_name,
                query=query,
                sort_field=sort_field,
                search_after=search_after,
            )
            hits = page.get("hits", {}).get("hits", [])
            if not hits:
                return

            await self._write_documents(
                index_name=index_name,
                documents=[
                    {
                        "_id": hit["_id"],
                        "body": {
                            **hit.get("_source", {}),
                            "is_active": is_active,
                        },
                    }
                    for hit in hits
                ],
            )

            if len(hits) < self._PAGE_SIZE:
                return
            search_after = hits[-1].get("sort")

    async def _search_documents_page(
        self,
        *,
        index_name: str,
        query: dict[str, Any],
        sort_field: str,
        search_after: list[Any] | None,
    ) -> dict[str, Any]:
        query_body: dict[str, Any] = {
            **query,
            "size": self._PAGE_SIZE,
            "sort": [{sort_field: "asc"}],
        }
        if search_after:
            query_body["search_after"] = search_after
        return await self.data_client.search_docs(index_name, query_body)

    async def _write_documents(
        self,
        *,
        index_name: str,
        documents: list[dict[str, Any]],
    ) -> None:
        """Bulk upsert documents into one ICD-10 corpus index."""
        response = await self.data_client.bulk_update_documents(
            index=index_name,
            documents=documents,
        )
        failed_count = 0
        if isinstance(response, dict):
            failed_count = int(response.get("failed") or 0)
        if failed_count:
            raise RuntimeError(
                f"Bulk write reported {failed_count} failed document(s) for "
                f"{index_name}"
            )

    def _build_documents(
        self,
        entities: list[ICD10Code] | list[ICD10Note] | list[ICD10Rule],
        *,
        run_id: str,
        raw_id_factory: Callable[[Any], str],
    ) -> list[dict[str, Any]]:
        """Convert Pydantic entities to run-scoped bulk-update documents."""
        documents: list[dict[str, Any]] = []
        for entity in entities:
            body = entity.model_dump(mode="json")
            body["run_id"] = run_id
            body["is_active"] = False
            documents.append(
                {
                    "_id": self._prefixed_id(
                        fiscal_year=entity.fiscal_year,
                        run_id=run_id,
                        raw_id=raw_id_factory(entity),
                    ),
                    "body": body,
                }
            )
        return documents

    @staticmethod
    def _active_fiscal_year_query(*, fiscal_year: str) -> dict[str, Any]:
        return {
            "query": {
                "bool": {
                    "filter": [
                        {"term": {"fiscal_year": fiscal_year}},
                        {"term": {"is_active": True}},
                    ]
                }
            }
        }

    @staticmethod
    def _run_query(*, fiscal_year: str, run_id: str) -> dict[str, Any]:
        return {
            "query": {
                "bool": {
                    "filter": [
                        {"term": {"fiscal_year": fiscal_year}},
                        {"term": {"run_id": run_id}},
                    ]
                }
            }
        }

    @staticmethod
    def _fiscal_year_prefix(fiscal_year: str) -> str:
        """Build the short fiscal-year prefix used in stable document IDs."""
        return f"F{fiscal_year[-2:]}"

    def _prefixed_id(self, *, fiscal_year: str, run_id: str, raw_id: str) -> str:
        """Prefix a raw entity identifier with fiscal-year and run namespaces."""
        return f"{self._fiscal_year_prefix(fiscal_year)}-{run_id}-{raw_id}"

    @staticmethod
    def _is_missing_index_error(exc: Exception) -> bool:
        """Return True when the data service error represents a missing index."""
        message = str(exc)
        return "Index not found" in message or "404 Not Found" in message

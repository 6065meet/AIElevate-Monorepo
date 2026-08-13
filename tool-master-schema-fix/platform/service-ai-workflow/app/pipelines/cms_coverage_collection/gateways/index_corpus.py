"""Read and write CMS coverage corpus artifacts through service-ai-data."""

from __future__ import annotations

from collections.abc import Callable
from datetime import datetime
from typing import Any

from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_logging.logging_config import setup_logging

from app.pipelines.cms_coverage_collection.models import (
    CMSArticleCodeLookup,
    CMSCoverageDocument,
    CMSLocalCoverageArticle,
)

logger = setup_logging()


class CMSCoverageCorpusWriter:
    """Persist CMS coverage collection artifacts into stable indices."""

    ARTICLES_INDEX = "cms_local_coverage_articles"
    CODE_LOOKUP_INDEX = "cms_article_code_lookup"
    DOCUMENTS_INDEX = "cms_coverage_documents"
    _PAGE_SIZE = 1000
    _BULK_SIZE = 250
    _SORT_FIELDS = {
        ARTICLES_INDEX: "article_key",
        CODE_LOOKUP_INDEX: "article_key",
        DOCUMENTS_INDEX: "document_key",
    }

    def __init__(self, data_client: DataServiceClient | None = None) -> None:
        """Initialize the data-service client."""
        self.data_client = data_client or DataServiceClient(timeout=60)

    async def validate_target_indices(self) -> None:
        """Fail fast if service-ai-data has not bootstrapped CMS mappings."""
        for index_name in self._SORT_FIELDS:
            try:
                await self.data_client.search_docs(
                    index_name,
                    {"query": {"match_all": {}}, "size": 0},
                )
            except Exception as exc:
                if self._is_missing_index_error(exc):
                    raise RuntimeError(
                        "CMS coverage target index "
                        f"'{index_name}' is missing in service-ai-data. "
                        "Run service-ai-data bootstrap before "
                        "cms_coverage_collection."
                    ) from exc
                raise

    async def write_articles(
        self,
        *,
        articles: list[CMSLocalCoverageArticle],
        run_id: str,
    ) -> None:
        """Write local article/state rows for one collection run."""
        await self._write_entities(
            index_name=self.ARTICLES_INDEX,
            entities=articles,
            run_id=run_id,
            raw_id_factory=lambda row: _article_key(
                row.article_id,
                row.article_version,
                row.state_abbrev or row.state_id,
            ),
        )

    async def write_code_lookup(
        self,
        *,
        code_lookup: list[CMSArticleCodeLookup],
        run_id: str,
    ) -> None:
        """Write article CPT/HCPCS and ICD lookup rows for one run."""
        await self._write_entities(
            index_name=self.CODE_LOOKUP_INDEX,
            entities=code_lookup,
            run_id=run_id,
            raw_id_factory=lambda row: _article_key(
                row.article_id,
                row.article_version,
            ),
        )

    async def write_documents(
        self,
        *,
        documents: list[CMSCoverageDocument],
        run_id: str,
    ) -> None:
        """Write hydrated article, LCD, and NCD documents for one run."""
        await self._write_entities(
            index_name=self.DOCUMENTS_INDEX,
            entities=documents,
            run_id=run_id,
            raw_id_factory=lambda row: _document_key(
                row.document_type,
                row.document_id,
                row.document_version,
            ),
        )

    async def activate_run(self, *, run_id: str) -> None:
        """Promote one completed CMS collection run to active."""
        for index_name in self._SORT_FIELDS:
            await self._set_documents_active(
                index_name=index_name,
                query={"query": {"bool": {"filter": [{"term": {"is_active": True}}]}}},
                is_active=False,
            )
            await self._set_documents_active(
                index_name=index_name,
                query={"query": {"bool": {"filter": [{"term": {"run_id": run_id}}]}}},
                is_active=True,
            )

    async def cleanup_run(self, *, run_id: str) -> None:
        """Delete documents from one failed or superseded run."""
        query = {"query": {"bool": {"filter": [{"term": {"run_id": run_id}}]}}}
        for index_name in self._SORT_FIELDS:
            try:
                await self.data_client.delete_by_query(
                    index=index_name,
                    query_body=query,
                )
            except Exception as exc:
                if self._is_missing_index_error(exc):
                    continue
                raise

    async def cleanup_inactive_runs(self, *, keep_run_id: str) -> None:
        """Delete inactive CMS documents not belonging to the kept run."""
        query = {
            "query": {
                "bool": {
                    "filter": [{"term": {"is_active": False}}],
                    "must_not": [{"term": {"run_id": keep_run_id}}],
                }
            }
        }
        for index_name in self._SORT_FIELDS:
            await self.data_client.delete_by_query(index=index_name, query_body=query)

    async def close(self) -> None:
        """Close the underlying data-service client."""
        await self.data_client.close()

    async def _write_entities(
        self,
        *,
        index_name: str,
        entities: list[Any],
        run_id: str,
        raw_id_factory: Callable[[Any], str],
    ) -> None:
        if not entities:
            return
        documents = []
        for entity in entities:
            body = entity.model_dump(mode="json", exclude_none=True)
            body["run_id"] = run_id
            body["is_active"] = False
            raw_id = raw_id_factory(entity)
            if index_name in {self.ARTICLES_INDEX, self.CODE_LOOKUP_INDEX}:
                body["article_key"] = raw_id
            else:
                body["document_key"] = raw_id
            documents.append({"_id": f"{run_id}-{raw_id}", "body": body})

        for start in range(0, len(documents), self._BULK_SIZE):
            response = await self.data_client.bulk_update_documents(
                index=index_name,
                documents=documents[start : start + self._BULK_SIZE],
            )
            failed_count = int((response or {}).get("failed") or 0)
            if failed_count:
                errors = (response or {}).get("errors") or []
                sample_errors = errors[:5] if isinstance(errors, list) else []
                raise RuntimeError(
                    f"Bulk write reported {failed_count} failed document(s) for "
                    f"{index_name}: {sample_errors}"
                )

    async def _set_documents_active(
        self,
        *,
        index_name: str,
        query: dict[str, Any],
        is_active: bool,
    ) -> None:
        sort_field = self._SORT_FIELDS[index_name]
        search_after: list[Any] | None = None
        while True:
            query_body = {
                **query,
                "size": self._PAGE_SIZE,
                "sort": [{sort_field: "asc"}],
            }
            if search_after:
                query_body["search_after"] = search_after
            response = await self.data_client.search_docs(index_name, query_body)
            hits = response.get("hits", {}).get("hits", [])
            if not hits:
                return
            await self.data_client.bulk_update_documents(
                index=index_name,
                documents=[
                    {
                        "_id": hit["_id"],
                        "body": {**hit.get("_source", {}), "is_active": is_active},
                    }
                    for hit in hits
                ],
            )
            if len(hits) < self._PAGE_SIZE:
                return
            search_after = hits[-1].get("sort")

    @staticmethod
    def _is_missing_index_error(exc: Exception) -> bool:
        message = str(exc)
        return "Index not found" in message or "404 Not Found" in message


class CMSCoverageCorpusReader:
    """Query active CMS coverage corpus documents for claim-time matching."""

    def __init__(self, data_client: DataServiceClient | None = None) -> None:
        """Initialize the data-service client."""
        self.data_client = data_client or DataServiceClient(timeout=30)

    async def search_article_code_rows(
        self,
        *,
        state_abbrev: str,
        procedure_code: str,
        service_date: str | None,
    ) -> list[dict[str, Any]]:
        """Find active article code rows by state, CPT/HCPCS, and service date."""
        response = await self.data_client.search_docs(
            CMSCoverageCorpusWriter.CODE_LOOKUP_INDEX,
            {
                "query": {
                    "bool": {
                        "filter": [
                            {"term": {"is_active": True}},
                            {"term": {"state_abbrevs": state_abbrev.upper()}},
                            {"term": {"hcpcs_codes": procedure_code}},
                        ]
                    }
                },
                "size": 1000,
                "sort": [{"article_key": "asc"}],
            },
        )
        rows = [
            hit.get("_source", {})
            for hit in response.get("hits", {}).get("hits", [])
        ]
        return [
            row
            for row in rows
            if _is_service_date_applicable(
                row,
                service_date,
                start_fields=("effective_start",),
                end_fields=("effective_end",),
            )
        ]

    async def search_documents(
        self,
        *,
        document_keys: list[tuple[str, str, str | None]],
        service_date: str | None,
    ) -> dict[tuple[str, str, str], dict[str, Any]]:
        """Fetch active CMS documents by stable document keys."""
        if not document_keys:
            return {}
        keys = [
            _document_key(kind, doc_id, version)
            for kind, doc_id, version in document_keys
        ]
        response = await self.data_client.search_docs(
            CMSCoverageCorpusWriter.DOCUMENTS_INDEX,
            {
                "query": {
                    "bool": {
                        "filter": [
                            {"term": {"is_active": True}},
                            {"terms": {"document_key": keys}},
                        ]
                    }
                },
                "size": 1000,
            },
        )
        result = {}
        for hit in response.get("hits", {}).get("hits", []):
            source = hit.get("_source", {})
            if not _document_applies(source, service_date):
                continue
            doc = {
                key: value
                for key, value in source.items()
                if key
                not in {
                    "document_key",
                    "run_id",
                    "is_active",
                    "related_ncd_documents",
                }
            }
            if source.get("related_ncd_documents"):
                doc["_cms_related_ncd_documents"] = source.get(
                    "related_ncd_documents"
                )
            key = (
                str(source.get("document_type") or ""),
                str(source.get("document_id") or ""),
                str(source.get("document_version") or ""),
            )
            result[key] = doc
        return result

    async def close(self) -> None:
        """Close the underlying data-service client."""
        await self.data_client.close()


def _article_key(
    article_id: Any,
    article_version: Any | None = None,
    state_id: Any | None = None,
) -> str:
    parts = [str(article_id), str(article_version or "")]
    if state_id not in (None, ""):
        parts.append(str(state_id))
    return "::".join(parts)


def _document_key(kind: Any, doc_id: Any, version: Any | None = None) -> str:
    return "::".join([str(kind), str(doc_id), str(version or "")])


def _document_applies(source: dict[str, Any], service_date: str | None) -> bool:
    kind = source.get("document_type")
    if kind == "article":
        return _is_service_date_applicable(
            source,
            service_date,
            start_fields=("effective_start",),
            end_fields=(
                "effective_end",
            ),
        )
    if kind == "lcd":
        return _is_service_date_applicable(
            source,
            service_date,
            start_fields=("effective_start",),
            end_fields=(
                "effective_end",
            ),
        )
    return _is_service_date_applicable(
        source,
        service_date,
        start_fields=("effective_start",),
        end_fields=("effective_end",),
    )


def _parse_cms_date(value: Any):
    if value is None:
        return None
    text = str(value).strip()
    if not text or text.upper() in {"N/A", "NA", "NONE", "NULL"}:
        return None
    for fmt in ("%Y-%m-%d", "%Y-%m-%d %H:%M:%S", "%m/%d/%Y", "%m/%d/%y"):
        try:
            return datetime.strptime(text, fmt).date()
        except ValueError:
            continue
    return None


def _is_service_date_applicable(
    row: dict[str, Any],
    service_date: str | None,
    *,
    start_fields,
    end_fields,
) -> bool:
    service_dt = _parse_cms_date(service_date)
    if service_dt is None:
        return True

    start_dt = _first_parsed_date(row, start_fields)
    end_dt = _first_parsed_date(row, end_fields)
    if start_dt and service_dt < start_dt:
        return False
    return not (end_dt and service_dt > end_dt)


def _first_parsed_date(row: dict[str, Any], fields) -> Any:
    for field in fields:
        parsed = _parse_cms_date(row.get(field))
        if parsed:
            return parsed
    return None

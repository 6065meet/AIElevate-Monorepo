"""Data-service reader for the service-owned ICD-10 corpus."""

from __future__ import annotations

from typing import Any

from library_ai_data_client.data_service_client import DataServiceClient


class ICD10CorpusGateway:
    """Read active fiscal-year ICD-10 corpus documents through the data service."""

    def __init__(self, data_client: DataServiceClient | None = None) -> None:
        """Initialize the reusable data-service client."""
        self.data_client = data_client or DataServiceClient(timeout=30)

    async def has_active_corpus(self, *, fiscal_year: str) -> bool:
        """Return whether any active ICD-10 code document exists for the FY."""
        response = await self.data_client.search_docs(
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
        return bool(response.get("hits", {}).get("hits", []))

    async def fetch_codes(
        self,
        *,
        fiscal_year: str,
        normalized_codes: list[str],
    ) -> dict[str, dict[str, Any]]:
        """Fetch active code documents by normalized code."""
        if not normalized_codes:
            return {}
        response = await self.data_client.search_docs(
            "icd10_codes",
            {
                "query": {
                    "bool": {
                        "filter": [
                            {"term": {"fiscal_year": fiscal_year}},
                            {"term": {"is_active": True}},
                            {"terms": {"code_normalized": normalized_codes}},
                        ]
                    }
                },
                "size": max(len(normalized_codes), 1),
            },
        )
        return {
            hit["_source"]["code_normalized"]: hit["_source"]
            for hit in response.get("hits", {}).get("hits", [])
            if hit.get("_source", {}).get("code_normalized")
        }

    async def fetch_rules(
        self,
        *,
        fiscal_year: str,
        category3_values: list[str],
        rule_types: list[str] | None = None,
    ) -> list[dict[str, Any]]:
        """Fetch active rule documents narrowed by category and optional type."""
        if not category3_values:
            return []
        filters: list[dict[str, Any]] = [
            {"term": {"fiscal_year": fiscal_year}},
            {"term": {"is_active": True}},
            {"terms": {"category3": category3_values}},
        ]
        if rule_types:
            filters.append({"terms": {"rule_type": rule_types}})
        response = await self.data_client.search_docs(
            "icd10_rules",
            {
                "query": {"bool": {"filter": filters}},
                "size": 500,
            },
        )
        return [
            hit["_source"]
            for hit in response.get("hits", {}).get("hits", [])
            if hit.get("_source")
        ]

    async def fetch_notes(
        self,
        *,
        fiscal_year: str,
        note_ids: list[str],
    ) -> dict[str, dict[str, Any]]:
        """Fetch active note documents by note_id."""
        if not note_ids:
            return {}
        response = await self.data_client.search_docs(
            "icd10_notes",
            {
                "query": {
                    "bool": {
                        "filter": [
                            {"term": {"fiscal_year": fiscal_year}},
                            {"term": {"is_active": True}},
                            {"terms": {"note_id": note_ids}},
                        ]
                    }
                },
                "size": max(len(note_ids), 1),
            },
        )
        return {
            hit["_source"]["note_id"]: hit["_source"]
            for hit in response.get("hits", {}).get("hits", [])
            if hit.get("_source", {}).get("note_id")
        }

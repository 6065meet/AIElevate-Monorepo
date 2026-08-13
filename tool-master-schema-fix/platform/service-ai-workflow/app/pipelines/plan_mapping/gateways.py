"""Workflow-owned gateways for the plan-mapping pipeline.

These components encapsulate plan-mapping-specific Elasticsearch indexes,
queries, and retrieval behavior. They remain separate from shared gateway
infrastructure because they encode workflow-specific semantics.
"""

import re
from typing import Any

from haystack.dataclasses import Document
from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_logging.logging_config import setup_logging

from app.models.plan_mapping import AugmentedQuery, MappingResult
from app.observability import described_component as component

logger = setup_logging()

PLAN_MAPPINGS_INDEX = "plan_mappings"
PLAN_CORPUS_INDEX = "plan_corpus"


def normalize_plan_name(name: str) -> str:
    """Normalize a plan name for cache lookup."""
    if not name:
        return ""
    name = name.lower()
    name = re.sub(r"[^a-z0-9 ]", "", name)
    return " ".join(name.split())


@component
class MappingCacheReaderNode:
    """Check the plan_mappings ES index for an existing cached result."""

    def __init__(
        self,
        index: str = PLAN_MAPPINGS_INDEX,
        data_client: DataServiceClient | None = None,
    ) -> None:
        """Initialize the cache reader with index name and optional client."""
        self.index = index
        self.data_client = data_client

    @component.output_types(hit=MappingResult, miss=str)
    def run(
        self,
        raw_plan_name: str,
        payer_number_id: str | None = None,
    ) -> dict[str, Any]:
        """Sync stub that enforces async execution."""
        raise NotImplementedError(
            "MappingCacheReaderNode only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(hit=MappingResult, miss=str)
    async def run_async(
        self,
        raw_plan_name: str,
        payer_number_id: str | None = None,
    ) -> dict[str, Any]:
        """Look up the normalized plan name in the cache index."""
        normalized_name = normalize_plan_name(raw_plan_name)

        must_clauses: list[dict[str, Any]] = [
            {"term": {"normalized_plan_name": normalized_name}},
        ]
        if payer_number_id:
            must_clauses.append({"term": {"payer_number_id": payer_number_id}})

        query_body: dict[str, Any] = {
            "query": {"bool": {"must": must_clauses}},
            "size": 1,
        }

        es = self.data_client or DataServiceClient()
        try:
            resp = await es.search_docs(index=self.index, query_body=query_body)
            hits = resp.get("hits", {}).get("hits", [])

            if hits:
                source = hits[0].get("_source", {})
                logger.info(f"Cache hit for '{raw_plan_name}'")
                return {
                    "hit": MappingResult(
                        plan_id=source.get("plan_id"),
                        plan_name=source.get("plan_name"),
                        score=source.get("score", 1.0),
                        status=source.get("status", "SUCCESS"),
                        raw_plan_name=raw_plan_name,
                        payer_number_id=payer_number_id,
                        cached=True,
                    )
                }
        except Exception as exc:
            logger.error(f"Cache lookup failed: {exc}")
        finally:
            if not self.data_client:
                await es.close()

        return {"miss": raw_plan_name}


@component
class MappingCacheWriterNode:
    """Persist a successful mapping result into the cache index."""

    def __init__(
        self,
        index: str = PLAN_MAPPINGS_INDEX,
        data_client: DataServiceClient | None = None,
    ) -> None:
        """Initialize the cache writer with index name and optional client."""
        self.index = index
        self.data_client = data_client

    @component.output_types(result=MappingResult)
    def run(self, result: MappingResult) -> dict[str, Any]:
        """Sync stub that enforces async execution."""
        raise NotImplementedError(
            "MappingCacheWriterNode only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(result=MappingResult)
    async def run_async(self, result: MappingResult) -> dict[str, Any]:
        """Write a successful mapping result to the cache index."""
        if result.status != "SUCCESS":
            logger.debug(
                f"Skipping cache write for '{result.raw_plan_name}' "
                f"(status={result.status})"
            )
            return {"result": result}

        if not result.plan_id:
            return {"result": result}

        doc = {
            "normalized_plan_name": normalize_plan_name(result.raw_plan_name or ""),
            "payer_number_id": result.payer_number_id,
            "plan_id": result.plan_id,
            "plan_name": result.plan_name,
            "score": result.score,
            "status": result.status,
        }

        es = self.data_client or DataServiceClient()
        try:
            await es.create_document(index=self.index, document_body=doc)
            logger.info(f"Saved mapping for '{result.raw_plan_name}' to cache.")
        except Exception as exc:
            logger.error(f"Failed to save mapping to cache: {exc}")
        finally:
            if not self.data_client:
                await es.close()

        return {"result": result}


@component
class CARRetrieverNode:
    """Execute hybrid search against the plan corpus via DataServiceClient."""

    def __init__(
        self,
        index: str = PLAN_CORPUS_INDEX,
        top_k: int = 5,
        data_client: DataServiceClient | None = None,
    ) -> None:
        """Initialize the retriever with index name, top-k, and client."""
        self.index = index
        self.top_k = top_k
        self.data_client = data_client

    @component.output_types(documents=list[Document])
    def run(
        self,
        augmented_query: AugmentedQuery | None = None,
        raw_plan_name: str | None = None,
        payer_number_id: str | None = None,
    ) -> dict[str, Any]:
        """Sync stub that enforces async execution."""
        raise NotImplementedError(
            "CARRetrieverNode only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(documents=list[Document])
    async def run_async(
        self,
        augmented_query: AugmentedQuery | None = None,
        raw_plan_name: str | None = None,
        payer_number_id: str | None = None,
    ) -> dict[str, Any]:
        """Perform hybrid retrieval against the plan corpus."""
        if not raw_plan_name or not augmented_query:
            return {"documents": []}

        query_text = (
            f"{raw_plan_name} "
            f"{payer_number_id or ''} "
            f"{augmented_query.definition} "
            f"{' '.join(augmented_query.keywords)}"
        ).strip()

        must_clauses: list[dict[str, Any]] = [
            {"match": {"doc_text": {"query": query_text, "boost": 0.7}}},
        ]

        should_clauses: list[dict[str, Any]] = []
        if augmented_query.regex_positive:
            should_clauses.append(
                {
                    "regexp": {
                        "doc_text": {
                            "value": augmented_query.regex_positive.lower(),
                            "boost": 0.3,
                            "case_insensitive": True,
                        }
                    }
                }
            )

        query_body: dict[str, Any] = {
            "size": self.top_k,
            "query": {
                "bool": {
                    "must": must_clauses,
                    "should": should_clauses,
                }
            },
        }

        es = self.data_client or DataServiceClient()
        try:
            try:
                resp = await es.search_docs(index=self.index, query_body=query_body)
            except Exception as regex_err:
                logger.warning(
                    f"Hybrid search failed, retrying semantic-only: {regex_err}"
                )
                query_body["query"]["bool"].pop("should", None)
                resp = await es.search_docs(index=self.index, query_body=query_body)

            hits = resp.get("hits", {}).get("hits", [])

            documents: list[Document] = []
            for hit in hits:
                source = hit.get("_source", {})
                documents.append(
                    Document(
                        id=hit["_id"],
                        content=source.get("doc_text", ""),
                        meta={
                            "plan_name": source.get("original_name"),
                            "plan_id": source.get("original_id"),
                            "score": hit.get("_score", 0.0),
                        },
                        score=hit.get("_score", 0.0),
                    )
                )

            return {"documents": documents}
        except Exception as exc:
            logger.error(f"CARRetrieverNode.run_async failed: {exc}")
            return {"documents": []}
        finally:
            if not self.data_client:
                await es.close()

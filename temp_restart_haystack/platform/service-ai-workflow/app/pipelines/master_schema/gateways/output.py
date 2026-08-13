"""Output persistence gateway nodes for master schema."""

import json
from typing import Any

from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_logging.logging_config import setup_logging

from app.observability import described_component as component

logger = setup_logging()


def normalize_nulls_to_empty_strings(obj: Any) -> Any:
    """Recursively convert None/null values to empty strings for ES indexing.

    This ensures consistency with the original workflow output which
    uses "" instead of null for empty string fields.

    Args:
        obj: Any object (dict, list, scalar value)

    Returns:
        The same object with all None values replaced by ""

    """
    if obj is None:
        return ""
    elif isinstance(obj, dict):
        return {k: normalize_nulls_to_empty_strings(v) for k, v in obj.items()}
    elif isinstance(obj, list):
        return [normalize_nulls_to_empty_strings(item) for item in obj]
    else:
        return obj


@component
class ElasticsearchPusherNode:
    """Stage 9: Persist master schema document to Elasticsearch.

    This component takes the final JSON payload from Stage 8 and indexes it
    into the master_schema Elasticsearch index. Each document is auto-assigned
    a unique ID by Elasticsearch.

    Inputs:
        master_schema_json: JSON string from MasterSchemaAssemblerNode

    Outputs:
        save_result: Elasticsearch indexing result containing document ID and status
    """

    def __init__(
        self,
        index: str = "master_schema",
        data_client: DataServiceClient | None = None,
    ) -> None:
        """Initialize the Elasticsearch pusher node.

        Args:
            index: Elasticsearch index name for master schema documents.
            data_client: Optional DataServiceClient instance.
                         If not provided, a new instance will be created.

        """
        self.index = index
        self.data_client = data_client or DataServiceClient()

    @component.output_types(save_result=dict[str, Any], master_schema_json=str)
    def run(self, master_schema_json: str) -> dict[str, Any]:
        """Sync wrapper for run_async."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(save_result=dict[str, Any], master_schema_json=str)
    async def run_async(
        self,
        master_schema_json: str,
    ) -> dict[str, Any]:
        """Persist master schema JSON to Elasticsearch via upsert (async version).

        Searches for an existing document by claim_id and org_id. If found,
        updates it in place; otherwise creates a new document.

        Args:
            master_schema_json: JSON string containing the complete master schema.

        Returns:
            Dictionary with save result under "save_result" key containing:
                - doc_id: Document ID
                - index: Index name
                - result: "created" or "updated"

        Raises:
            RuntimeError: If save fails.

        """
        try:
            # Parse JSON string to dict for indexing
            document_body = json.loads(master_schema_json)

            # Normalize null values to empty strings for consistency with
            # original output
            document_body = normalize_nulls_to_empty_strings(document_body)

            claim_id = document_body.get("claim_id")
            org_id = document_body.get("org_id")

            logger.info(
                f"Upserting master schema to {self.index}: "
                f"claim_id={claim_id}, org_id={org_id}"
            )

            # Search for an existing document with the same claim_id and org_id
            query = {
                "query": {
                    "bool": {
                        "must": [
                            {"term": {"claim_id.keyword": claim_id}},
                            {"term": {"org_id.keyword": org_id}},
                        ]
                    }
                },
                "size": 1,
            }
            search_result = await self.data_client.search_docs(
                index=self.index, query_body=query
            )
            hits = search_result.get("hits", {}).get("hits", [])

            if hits:
                existing_id = hits[0]["_id"]
                await self.data_client.update_document(
                    index=self.index,
                    doc_id=existing_id,
                    document_body=document_body,
                )
                result = {
                    "doc_id": existing_id,
                    "result": "updated",
                    "_index": self.index,
                }
                logger.info(
                    f"Master schema updated: "
                    f"doc_id={existing_id}, es_result=updated"
                )
            else:
                result = await self.data_client.create_document(
                    index=self.index,
                    document_body=document_body,
                )
                doc_id = result.get("doc_id")
                logger.info(
                    f"Master schema created: "
                    f"doc_id={doc_id}, es_result={result.get('result')}"
                )

            return {"save_result": result, "master_schema_json": master_schema_json}
        except Exception as e:
            logger.error(f"Failed to index master schema: {e}")
            raise RuntimeError(f"Failed to save master schema: {e}") from e

"""Output persistence gateway nodes for master schema."""

import json
import types
from typing import Any, get_args, get_origin

from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_logging.logging_config import setup_logging
from pydantic import BaseModel

from app.observability import described_component as component

logger = setup_logging()


def _model_from_annotation(annotation: Any | None) -> type[BaseModel] | None:
    """Resolve a BaseModel type from an annotation, including Optional/Union."""
    if annotation is None:
        return None

    if isinstance(annotation, type) and issubclass(annotation, BaseModel):
        return annotation

    origin = get_origin(annotation)
    if origin is types.UnionType or str(origin) == "typing.Union":
        for arg in get_args(annotation):
            if arg is type(None):
                continue
            model_type = _model_from_annotation(arg)
            if model_type is not None:
                return model_type

    return None


def _field_annotation_for_key(model_type: type[BaseModel], key: str) -> Any | None:
    """Find field annotation by field name or alias."""
    model_fields = model_type.model_fields
    if key in model_fields:
        return model_fields[key].annotation

    for field_name, field_info in model_fields.items():
        if field_info.alias == key:
            return model_fields[field_name].annotation

    return None


def _annotation_supports_empty_string(annotation: Any | None) -> bool:
    """Return True if annotation can safely represent missing as empty string."""
    if annotation is None:
        return False

    origin = get_origin(annotation)
    if origin is None:
        return annotation is str

    if origin is types.UnionType or str(origin) == "typing.Union":
        return any(
            _annotation_supports_empty_string(arg)
            for arg in get_args(annotation)
            if arg is not type(None)
        )

    return False


def _strip_optional(annotation: Any | None) -> Any | None:
    """Return non-None inner annotation when Optional/Union wraps one type."""
    if annotation is None:
        return None

    origin = get_origin(annotation)
    if origin is types.UnionType or str(origin) == "typing.Union":
        non_none_args = [arg for arg in get_args(annotation) if arg is not type(None)]
        if len(non_none_args) == 1:
            return non_none_args[0]

    return annotation


def _sequence_item_annotation(annotation: Any | None) -> Any | None:
    annotation = _strip_optional(annotation)
    origin = get_origin(annotation)
    if origin in {list, tuple}:
        args = get_args(annotation)
        if args:
            return args[0]
    return None


def _mapping_value_annotation(annotation: Any | None) -> Any | None:
    annotation = _strip_optional(annotation)
    origin = get_origin(annotation)
    if origin is dict:
        args = get_args(annotation)
        if len(args) == 2:
            return args[1]
    return None


def normalize_nulls_to_empty_strings(obj: Any, annotation: Any | None = None) -> Any:
    """Recursively normalize nulls with schema-aware type handling.

    Missing values are converted to empty strings only for string-typed fields.
    For non-string types (lists, objects, numerics, bool), null values are
    preserved to avoid type corruption in Elasticsearch documents.

    Args:
        obj: Any object (dict, list, scalar value).
        annotation: Optional type annotation for schema-aware normalization.

    Returns:
        The normalized object with type-safe null handling.

    """
    if obj is None:
        return "" if _annotation_supports_empty_string(annotation) else None

    if isinstance(obj, dict):
        model_type = _model_from_annotation(annotation)
        if model_type is not None:
            return {
                key: normalize_nulls_to_empty_strings(
                    value, _field_annotation_for_key(model_type, key)
                )
                for key, value in obj.items()
            }

        value_annotation = _mapping_value_annotation(annotation)
        return {
            key: normalize_nulls_to_empty_strings(value, value_annotation)
            for key, value in obj.items()
        }

    if isinstance(obj, list):
        item_annotation = _sequence_item_annotation(annotation)
        return [normalize_nulls_to_empty_strings(item, item_annotation) for item in obj]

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
                            {"term": {"claim_id": claim_id}},
                            {"term": {"org_id": org_id}},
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
                    f"Master schema updated: doc_id={existing_id}, es_result=updated"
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

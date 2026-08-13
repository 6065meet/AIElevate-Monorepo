"""Data service reader and writer components for Elasticsearch."""

import uuid
from typing import Annotated, Any

from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_logging.logging_config import setup_logging
from pydantic import BaseModel

from app.observability import described_component as component

logger = setup_logging()


@component
class DataServicePydanticReader:
    """Node to read records from Elasticsearch."""

    def __init__(
        self,
        index: str,
        model_class: type[BaseModel],
    ) -> None:
        """Initialize the reader node."""
        self.index = index
        self.model_class = model_class

    @component.output_types(results=list[BaseModel])
    def run(
        self, query: Annotated[dict[str, Any], "Elasticsearch query body"]
    ) -> dict[str, list[BaseModel]]:
        """Throw error to enforce async usage for reading from Elasticsearch."""
        raise NotImplementedError("Use run_async for asynchronous execution.")

    @component.output_types(results=list[BaseModel])
    async def run_async(
        self, query: Annotated[dict[str, Any], "Elasticsearch query body"]
    ) -> dict[str, list[BaseModel]]:
        """Read records from Elasticsearch via DataServiceClient."""
        es = DataServiceClient()
        results: list[BaseModel] = []

        try:
            # Search documents in Elasticsearch
            response = await es.search_docs(index=self.index, query_body=query)

            # Parse response and convert to Pydantic models
            if response and "hits" in response and "hits" in response["hits"]:
                for hit in response["hits"]["hits"]:
                    try:
                        source = hit.get("_source", {})
                        model_instance = self.model_class.model_validate(source)
                        results.append(model_instance)
                    except Exception as e:
                        logger.warn(
                            f"Failed to convert to {self.model_class.__name__}: {e}"
                        )
                        continue

            return {"results": results}

        except Exception as e:
            error_msg = (
                f"Failed to read documents from Elasticsearch index '{self.index}': {e}"
            )
            raise RuntimeError(error_msg) from e
        finally:
            # Close the client connection
            await es.close()


@component
class DataServicePydanticBulkUpdater:
    """Node to write records to Elasticsearch."""

    def __init__(
        self,
        index: str,
    ) -> None:
        """Initialize the writer node."""
        self.index = index

    @component.output_types(success=list[BaseModel], failed=list[BaseModel])
    def run(self, entities: list[BaseModel]) -> dict[str, list[BaseModel]]:
        """Throw error to enforce async usage for writing to Elasticsearch."""
        raise NotImplementedError("Use run_async for asynchronous execution.")

    @component.output_types(success=list[BaseModel], failed=list[BaseModel])
    async def run_async(self, entities: list[BaseModel]) -> dict[str, list[BaseModel]]:
        """Write records to Elasticsearch via DataServiceClient."""
        if not entities:
            return {"success": [], "failed": []}

        es = DataServiceClient()
        success: list[BaseModel] = []
        failed: list[BaseModel] = []

        try:
            # Convert records to documents for bulk indexing
            documents = []
            entity_map = {}  # Map document ID to entity for tracking
            for ent in entities:
                # Convert Pydantic model to dict for Elasticsearch
                # Use mode='json' to properly serialize Enums and other complex types
                ent_dict = ent.model_dump(mode="json")
                id = ent_dict.get("id", str(uuid.uuid4()))
                # Add _id field for Elasticsearch document ID
                documents.append({"body": ent_dict, "_id": id})
                entity_map[id] = ent

            # Bulk create/update documents in Elasticsearch
            response = await es.bulk_update_documents(
                index=self.index, documents=documents
            )

            # Parse bulk response to separate successes from failures
            if response and "items" in response:
                for item in response["items"]:
                    # Check if the operation succeeded
                    operation = item.get("index") or item.get("update")
                    if operation:
                        doc_id = operation.get("_id")
                        status = operation.get("status")

                        if doc_id and doc_id in entity_map:
                            if status in [200, 201]:
                                success.append(entity_map[doc_id])
                            else:
                                failed.append(entity_map[doc_id])
            else:
                # If no detailed response, assume all succeeded
                success = entities

            output = {}

            if len(success) > 0:
                output["success"] = success
            if len(failed) > 0:
                output["failed"] = failed

            return output

        except Exception as e:
            # Log and re-raise the error for pipeline visibility
            error_msg = (
                f"Failed to update {len(entities)} documents in Elasticsearch: {e}"
            )
            raise RuntimeError(error_msg) from e
        finally:
            # Close the client connection
            await es.close()


@component
class DataServicePydanticUpdater:
    """Node to write single record to Elasticsearch."""

    def __init__(
        self,
        index: str,
    ) -> None:
        """Initialize the writer node."""
        self.index = index

    @component.output_types(entity=BaseModel)
    def run(self, id: str | None, entity: BaseModel) -> dict[str, BaseModel]:
        """Throw error to enforce async usage for writing to Elasticsearch."""
        raise NotImplementedError("Use run_async for asynchronous execution.")

    @component.output_types(entity=BaseModel)
    async def run_async(
        self, id: str | None, entity: BaseModel
    ) -> dict[str, BaseModel]:
        """Write records to Elasticsearch via DataServiceClient."""
        if not entity:
            return {}

        es = DataServiceClient()

        try:
            # Convert Pydantic model to dict for Elasticsearch
            # Use mode='json' to properly serialize Enums and other complex types
            ent_dict = entity.model_dump(mode="json", exclude_unset=True)

            update_id = ent_dict.get("id") if id is None else id

            if update_id is None:
                raise ValueError("Document ID is required for update.")

            # Bulk create/update documents in Elasticsearch
            await es.update_document(
                index=self.index, doc_id=update_id, document_body=ent_dict
            )

            return {"entity": entity}

        except Exception as e:
            # Log and re-raise the error for pipeline visibility
            error_msg = f"Failed to update document in Elasticsearch: {e}"
            raise RuntimeError(error_msg) from e
        finally:
            # Close the client connection
            await es.close()

"""Nodes to compute standard charges."""

from typing import Any

from haystack import component
from haystack.dataclasses import ChatMessage
from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_logging.logging_config import setup_logging
from pydantic_generated_models.contract_standard_charge import ContractStandardCharge

from app.models.chargemaster import StandardChargeList

logger = setup_logging("service-ai-workflow")


@component
class StandardChargeConverterNode:
    """Node to convert raw LLM output to ContractStandardCharge models."""

    @component.output_types(standard_charges=list[ContractStandardCharge])
    def run(
        self, messages: list[ChatMessage]
    ) -> dict[str, list[ContractStandardCharge]]:
        """Convert raw data dicts to ContractStandardCharge Pydantic models."""
        standard_charges: list[ContractStandardCharge] = []
        for entry in messages:
            try:
                if not entry.text:
                    continue
                charges = StandardChargeList.model_validate_json(entry.text).charges
                standard_charges += charges
            except Exception as e:
                # Log and skip invalid entries
                logger.error(f"Failed to convert entry to ContractStandardCharge: {e}")
                continue

        return {"standard_charges": standard_charges}


@component
class StandardChargeWriterNode:
    """Node to write standard charges to Elasticsearch."""

    def __init__(
        self,
        index: str,
    ) -> None:
        """Initialize the writer node."""
        self.index = index

    @component.output_types(write_results=dict[str, Any])
    def run(self, standard_charges: list[ContractStandardCharge]) -> dict[str, Any]:
        """Throw error to enforce async usage for writing to Elasticsearch."""
        raise NotImplementedError("Use run_async for asynchronous execution.")

    @component.output_types(write_results=dict[str, Any])
    async def run_async(
        self, standard_charges: list[ContractStandardCharge]
    ) -> dict[str, Any]:
        """Write standard charges to Elasticsearch via DataServiceClient."""
        if not standard_charges:
            return {"write_results": {"documents_written": 0, "doc_ids": []}}

        es = DataServiceClient()
        successful_updates = 0
        failed_updates = 0
        doc_ids = []

        try:
            # Convert standard charges to documents for bulk indexing
            documents = []
            for charge in standard_charges:
                # Convert Pydantic model to dict for Elasticsearch
                # Use mode='json' to properly serialize Enums and other complex types
                charge_dict = charge.model_dump(mode="json")
                # Add _id field for Elasticsearch document ID
                documents.append({"body": charge_dict, "_id": charge.id})
                doc_ids.append(charge.id)

            # Bulk create/update documents in Elasticsearch
            response = await es.bulk_update_documents(
                index=self.index, documents=documents
            )

            # Parse bulk response to count successes/failures
            if response and "items" in response:
                for item in response["items"]:
                    # Check if the operation succeeded
                    operation = item.get("index") or item.get("update")
                    if operation and operation.get("status") in [200, 201]:
                        successful_updates += 1
                    else:
                        failed_updates += 1
            else:
                # If no detailed response, assume all succeeded
                successful_updates = len(documents)

            return {
                "write_results": {
                    "documents_written": successful_updates,
                    "documents_failed": failed_updates,
                    "doc_ids": doc_ids,
                    "total_processed": len(standard_charges),
                }
            }

        except Exception as e:
            # Log and re-raise the error for pipeline visibility
            error_msg = (
                f"Failed to update {len(standard_charges)} documents in "
                f"Elasticsearch: {e}"
            )
            raise RuntimeError(error_msg) from e
        finally:
            # Close the client connection
            await es.close()

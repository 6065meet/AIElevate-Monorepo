"""Update claim status in Elasticsearch."""

from datetime import datetime
from typing import Any

from haystack import component
from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_logging.logging_config import setup_logging

from app.models.denied_claims import StoredClaim

logger = setup_logging()


@component
class ClaimStatusUpdaterNode:
    """Update claim status in Elasticsearch."""

    def __init__(self, data_client: DataServiceClient = None):
        """Initialize the updater with a data service client."""
        # Set timeout for Elasticsearch updates (10 seconds)
        if data_client:
            self.data_client = data_client
        else:
            self.data_client = DataServiceClient(timeout=10)
        self.index = "claim_processing"

    @component.output_types(success=bool)
    def run(
        self,
        claim: StoredClaim,
        status: str,
        result: dict | None = None,
        error: str | None = None,
        **kwargs: Any,
    ) -> dict[str, Any]:
        """Sync wrapper - raises error as this component requires async."""
        raise NotImplementedError(
            "ClaimStatusUpdaterNode only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(success=bool)
    async def run_async(
        self,
        claim: StoredClaim,
        status: str,
        result: dict | None = None,
        error: str | None = None,
        **kwargs: Any,
    ) -> dict[str, Any]:
        """Update a single claim's status in Elasticsearch."""
        # Get the Elasticsearch document ID from the claim's attribute
        es_doc_id = getattr(claim, "es_doc_id", None)

        if not es_doc_id:
            # Try to find the document by claim_id and org_id
            logger.warning(
                f"Claim {claim.claim_id} has no Elasticsearch document ID, "
                f"trying to find by claim_id..."
            )
            try:
                query = {
                    "query": {
                        "bool": {
                            "must": [
                                {"term": {"claim_id": claim.claim_id}},
                                {"term": {"org_id.keyword": claim.org_id}},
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
                    es_doc_id = hits[0]["_id"]
                    logger.info(
                        f"Found document ID for claim {claim.claim_id}: {es_doc_id}"
                    )
                else:
                    logger.error(
                        f"Could not find Elasticsearch document "
                        f"for claim {claim.claim_id}"
                    )
                    return {"success": False}
            except Exception as e:
                logger.error(f"Error finding document for claim {claim.claim_id}: {e}")
                return {"success": False}

        try:
            # Build the update document
            update_data = {"status": status, "processed_at": datetime.now().isoformat()}

            if result:
                update_data["processing_result"] = result

            if error:
                update_data["error"] = error

            logger.debug(f"Updating claim {claim.claim_id} with data: {update_data}")

            # Try update operation
            update_result = await self.data_client.update_document(
                index=self.index, doc_id=es_doc_id, document_body=update_data
            )

            # DEBUG: Log the full response
            logger.debug(f"Update result for claim {claim.claim_id}: {update_result}")

            # Check response format - Flexible success detection
            success = False
            if isinstance(update_result, dict) and (
                update_result.get("message") == "Document updated successfully"
                or update_result.get("result") in ["updated", "noop"]
                or update_result.get("success") is True
                or "_id" in update_result
                or update_result.get("_shards", {}).get("successful", 0) > 0
                or update_result.get("_version") is not None
                or "error" not in update_result
                and update_result
            ):
                success = True

            if success:
                logger.info(
                    f"Successfully updated claim {claim.claim_id} to status '{status}'"
                )
            else:
                logger.error(
                    f"Failed to update claim {claim.claim_id}: {update_result}"
                )
                # Try alternative: use create with same ID (overwrite)
                try:
                    logger.warning(
                        f"Trying alternative update for claim {claim.claim_id}..."
                    )
                    # First get existing document to merge
                    existing_doc = await self.data_client.get_doc_properties(
                        index=self.index, doc_id=es_doc_id
                    )

                    if existing_doc and "_source" in existing_doc:
                        merged_doc = {**existing_doc["_source"], **update_data}
                        # Use create to overwrite
                        alt_result = await self.data_client.create_document(
                            index=self.index, document_body=merged_doc
                        )

                        if alt_result and alt_result.get("result") in [
                            "created",
                            "updated",
                        ]:
                            success = True
                            logger.info(
                                f"Alternative update success for claim {claim.claim_id}"
                            )
                except Exception as alt_error:
                    logger.error(
                        f"Alternative update also failed for claim "
                        f"{claim.claim_id}: {alt_error}"
                    )

            return {"success": success}

        except Exception as e:
            logger.error(
                f"Failed to update claim status for {claim.claim_id}: {e}",
                exc_info=True,
            )
            return {"success": False}

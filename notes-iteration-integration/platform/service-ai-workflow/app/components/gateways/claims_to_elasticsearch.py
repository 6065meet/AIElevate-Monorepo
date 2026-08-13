# app/components/gateways/claims_to_elasticsearch.py
"""Store claims in Elasticsearch with 'not_started' status."""

from datetime import datetime
from typing import Any

from haystack import component
from library_ai_data_client.data_service_client import (
    DataServiceClient,
)
from library_ai_logging.logging_config import setup_logging

from app.models.denied_claims import DeniedClaim, StoredClaim

logger = setup_logging()


@component
class ClaimsToElasticsearchNode:
    """Store claims in Elasticsearch with 'not_started' status."""

    def __init__(self, data_client: DataServiceClient = None):
        """Initialize the storer with a data service client."""
        # Set timeout for Elasticsearch bulk operations (30 seconds)
        if data_client:
            self.data_client = data_client
        else:
            self.data_client = DataServiceClient(timeout=30)
        self.index = "haystack_claim_processing"

    @component.output_types(stored_claims=list[StoredClaim])
    async def run(self, claims: list[DeniedClaim]) -> dict[str, Any]:
        """Store claims in Elasticsearch."""
        if not claims:
            logger.info("No claims to store in Elasticsearch")
            return {"stored_claims": []}

        logger.info(f"Storing {len(claims)} claims in Elasticsearch")

        try:
            # Prepare documents in the format expected by the Data Service
            # The API expects: [{"body": {...}}, {"body": {...}}]
            documents = []
            stored_claims = []

            for claim in claims:
                # Convert DeniedClaim to StoredClaim
                stored_claim = StoredClaim(
                    **claim.model_dump(), status="not_started", stored_at=datetime.now()
                )

                # Get JSON-serializable dictionary
                claim_dict = stored_claim.model_dump_jsonable()

                # Wrap in "body" field as the API expects for bulk create
                documents.append({"body": claim_dict})
                stored_claims.append(stored_claim)

            # Try bulk operation with correct format
            logger.debug(f"Attempting bulk create with {len(documents)} documents")

            try:
                # Send with the correct format [{"body": {...}}, {"body": {...}}]
                result = await self.data_client.bulk_create(
                    index=self.index, documents=documents
                )

                # Parse the response
                if isinstance(result, dict):
                    # Check if bulk operation was successful
                    if result.get("success", 0) > 0:
                        logger.info(
                            f"Bulk create successful: {result.get('created', 0)} "
                            f"created, {result.get('failed', 0)} failed"
                        )

                    else:
                        logger.warning(
                            f"Bulk create partially or fully failed: {result}"
                        )
                        # Fall back to individual creation
                        return await self._fallback_create_claims(claims)
                else:
                    logger.warning(f"Unexpected response from bulk create: {result}")
                    return await self._fallback_create_claims(claims)

                return {"stored_claims": stored_claims}

            except Exception as bulk_error:
                error_str = str(bulk_error)
                if "422" in error_str or "Unprocessable Content" in error_str:
                    logger.warning(
                        "Bulk create failed with 422, "
                        "falling back to individual creation..."
                    )
                    return await self._fallback_create_claims(claims)
                else:
                    logger.error(f"Bulk create failed: {bulk_error}")
                    return await self._fallback_create_claims(claims)

        except Exception as e:
            logger.error(f"Failed to store claims in Elasticsearch: {e}")
            # Try individual creation as fallback
            return await self._fallback_create_claims(claims)

    async def _fallback_create_claims(
        self, claims: list[DeniedClaim]
    ) -> dict[str, Any]:
        """Fallback method to create claims individually if bulk fails."""
        logger.warning("Using individual claim creation...")

        stored_claims = []
        success_count = 0

        for claim in claims:
            try:
                # Convert DeniedClaim to StoredClaim
                stored_claim = StoredClaim(
                    **claim.model_dump(), status="not_started", stored_at=datetime.now()
                )

                document_body = stored_claim.model_dump_jsonable()

                # Create document individually
                result = await self.data_client.create_document(
                    index=self.index, document_body=document_body
                )

                # Check response - Data Service returns 'doc_id' and 'result'
                if result and result.get("result") == "created":
                    # Store the Elasticsearch document ID as an attribute
                    doc_id = result.get("doc_id")
                    if doc_id:
                        # Set as attribute on the object (not part of the model fields)
                        stored_claim.es_doc_id = doc_id

                    stored_claims.append(stored_claim)
                    success_count += 1
                    logger.info(
                        f"Successfully created claim {claim.claim_id} with "
                        f"document ID: {doc_id}"
                    )
                else:
                    # Try to be flexible with response format
                    if result:
                        # Check if there's any indication of success
                        if "doc_id" in result or "_id" in result:
                            doc_id = result.get("doc_id") or result.get("_id")
                            stored_claim.es_doc_id = doc_id
                            stored_claims.append(stored_claim)
                            success_count += 1
                            logger.info(
                                f"Claim {claim.claim_id} created with ID {doc_id}"
                            )
                        else:
                            logger.warning(
                                f"Unexpected response format for claim "
                                f"{claim.claim_id}: {result}"
                            )
                    else:
                        logger.warning(
                            f"Failed to create claim {claim.claim_id}: "
                            "No response from API"
                        )

            except Exception as e:
                logger.error(f"Error creating claim {claim.claim_id}: {e}")
                # Continue with next claim

        logger.info(
            f"Individual creation completed:{success_count}/{len(claims)} claims stored"
        )
        return {"stored_claims": stored_claims}

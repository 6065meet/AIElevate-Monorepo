# app/components/gateways/claim_processing.py
"""Manage claim processing documents in Elasticsearch."""

from datetime import datetime
from typing import Any

from haystack import component
from library_ai_data_client.data_service_client import (
    DataServiceClient,
    DataServiceUnavailable,
)
from library_ai_logging.logging_config import setup_logging
from library_ai_relational_data_client import RelationalDataServiceClient

from app.models.denied_claims import DeniedClaim, StoredClaim
from app.runtime.data_client_runtime import get_relational_data_client_instance
from app.services.feature_flag_service import use_relational_db

logger = setup_logging()


CLAIM_PROCESSING_TABLE = "claim_processing"


def _relational_client(
    relational_client: RelationalDataServiceClient | None = None,
) -> RelationalDataServiceClient:
    return relational_client or get_relational_data_client_instance()


def _stored_claim_payload(row: dict[str, Any]) -> dict[str, Any]:
    data = dict(row.get("data") or row)
    payload = {k: v for k, v in data.items() if k != "payload"}
    row_id = row.get("id") or data.get("id")
    if row_id:
        payload["es_doc_id"] = str(row_id)
    return payload


def _claim_processing_row(payload: dict[str, Any]) -> dict[str, Any]:
    return {
        "claim_id": payload.get("claim_id"),
        "org_id": payload.get("org_id"),
        "claim_create_timestamp": payload.get("claim_create_timestamp"),
        "denial_timestamp": payload.get("denial_timestamp"),
        "trans_id": payload.get("trans_id"),
        "status": payload.get("status"),
        "stored_at": payload.get("stored_at"),
        "processed_at": payload.get("processed_at"),
        "processing_result": payload.get("processing_result"),
        "error": payload.get("error"),
    }


async def _find_claim_processing_row(
    client: RelationalDataServiceClient,
    *,
    claim_id: str,
    org_id: str,
) -> dict[str, Any] | None:
    result = await client.query_table(
        CLAIM_PROCESSING_TABLE,
        filters=[
            {"field": "claim_id", "operator": "eq", "value": claim_id},
            {"field": "org_id", "operator": "eq", "value": org_id},
        ],
        page=1,
        page_size=1,
    )
    items = result.get("items", [])
    return items[0] if items else None


@component
class ClaimProcessingElasticPusherNode:
    """Store claims in Elasticsearch with 'not_started' status."""

    def __init__(
        self,
        data_client: DataServiceClient = None,
        relational_client: RelationalDataServiceClient | None = None,
    ):
        """Initialize the storer with a data service client."""
        # Set timeout for Elasticsearch bulk operations (30 seconds)
        if data_client:
            self.data_client = data_client
        else:
            self.data_client = DataServiceClient(timeout=30)
        self.relational_client = relational_client
        self.index = "claim_processing"

    @component.output_types(stored_claims=list[StoredClaim])
    async def run(self, claims: list[DeniedClaim]) -> dict[str, Any]:
        """Store claims in Elasticsearch."""
        if not claims:
            logger.info("No claims to store in Elasticsearch")
            return {"stored_claims": []}

        if await use_relational_db():
            return await self._create_claims_relational(claims)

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

    async def _create_claims_relational(
        self, claims: list[DeniedClaim]
    ) -> dict[str, Any]:
        """Create claim-processing rows in PostgreSQL."""
        client = _relational_client(self.relational_client)
        stored_claims = [
            StoredClaim(
                **claim.model_dump(),
                status="not_started",
                stored_at=datetime.now(),
            )
            for claim in claims
        ]
        rows = [
            _claim_processing_row(stored_claim.model_dump_jsonable())
            for stored_claim in stored_claims
        ]
        try:
            result = await client.bulk_create(CLAIM_PROCESSING_TABLE, rows)
            ids = result.get("ids") if isinstance(result, dict) else None
            if ids:
                for stored_claim, row_id in zip(stored_claims, ids, strict=False):
                    stored_claim.es_doc_id = str(row_id)
            return {"stored_claims": stored_claims}
        except Exception as bulk_error:
            logger.warning(
                "Relational claim_processing bulk create failed; falling back to "
                "individual creates: %s",
                bulk_error,
            )

        created_claims = []
        for stored_claim, row in zip(stored_claims, rows, strict=False):
            try:
                result = await client.create_row(CLAIM_PROCESSING_TABLE, row)
                if result and result.get("id"):
                    stored_claim.es_doc_id = str(result["id"])
                created_claims.append(stored_claim)
            except Exception as exc:
                logger.error(
                    "Failed to create claim_processing row for claim %s: %s",
                    stored_claim.claim_id,
                    exc,
                )
        return {"stored_claims": created_claims}


@component
class ClaimProcessingStatusElasticUpdateNode:
    """Update claim processing document status in Elasticsearch."""

    def __init__(
        self,
        data_client: DataServiceClient = None,
        relational_client: RelationalDataServiceClient | None = None,
    ):
        """Initialize the updater with a data service client."""
        # Set timeout for Elasticsearch updates (10 seconds)
        if data_client:
            self.data_client = data_client
        else:
            self.data_client = DataServiceClient(timeout=10)
        self.relational_client = relational_client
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
            "ClaimProcessingStatusElasticUpdateNode only supports async execution. "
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
        if await use_relational_db():
            return await self._run_relational(claim, status, result, error)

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

            logger.info(
                f"Status updater received: claim_id={claim.claim_id}, "
                f"status={status}, result={result is not None}, "
                f"error={error is not None}"
            )

            if result is not None:
                update_data["processing_result"] = result
                logger.info(
                    f"Added processing_result to update for claim {claim.claim_id}: "
                    f"keys={list(result.keys()) if isinstance(result, dict) else 'N/A'}"
                )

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

            return {"success": success}

        except Exception as e:
            logger.error(
                f"Failed to update claim status for {claim.claim_id}: {e}",
                exc_info=True,
            )
            return {"success": False}

    async def _run_relational(
        self,
        claim: StoredClaim,
        status: str,
        result: dict | None = None,
        error: str | None = None,
    ) -> dict[str, Any]:
        """Update a claim-processing row in PostgreSQL."""
        client = _relational_client(self.relational_client)
        row_id = getattr(claim, "es_doc_id", None)
        row: dict[str, Any] | None = None

        try:
            if row_id:
                row = await client.get_row(CLAIM_PROCESSING_TABLE, str(row_id))
            else:
                row = await _find_claim_processing_row(
                    client, claim_id=claim.claim_id, org_id=claim.org_id
                )
                row_id = row.get("id") if row else None

            if not row or not row_id:
                logger.error(
                    "Could not find claim_processing row for %s", claim.claim_id
                )
                return {"success": False}

            update_data = {"status": status, "processed_at": datetime.now().isoformat()}
            if result is not None:
                update_data["processing_result"] = result
            if error:
                update_data["error"] = error

            await client.update_row(
                CLAIM_PROCESSING_TABLE,
                str(row_id),
                update_data,
            )
            return {"success": True}
        except Exception as exc:
            logger.error(
                "Failed to update relational claim_processing status for %s: %s",
                claim.claim_id,
                exc,
                exc_info=True,
            )
            return {"success": False}


@component
class ClaimProcessingElasticFilterNode:
    """Filter out claims that already exist in Elasticsearch."""

    def __init__(
        self,
        data_client: DataServiceClient = None,
        relational_client: RelationalDataServiceClient | None = None,
    ):
        """Initialize the filter with a data service client."""
        # Set timeout for Elasticsearch queries (30 seconds)
        if data_client:
            self.data_client = data_client
        else:
            self.data_client = DataServiceClient(timeout=30)
        self.relational_client = relational_client
        self.index = "claim_processing"

    @component.output_types(filtered_claims=list[DeniedClaim])
    async def run(self, claims: list[DeniedClaim], org_id: str) -> dict[str, Any]:
        """Filter out claims that already exist for this org."""
        if not claims:
            return {"filtered_claims": []}

        if await use_relational_db():
            return await self._run_relational(claims, org_id)

        logger.info(f"Checking {len(claims)} claims against existing index")

        # Get all existing claim_ids for this org from Elasticsearch
        try:
            query = {
                "_source": ["claim_id"],
                "query": {"bool": {"must": [{"term": {"org_id.keyword": org_id}}]}},
                "size": 10000,
            }

            result = await self.data_client.search_docs(
                index=self.index, query_body=query
            )

            existing_ids = {
                hit["_source"]["claim_id"]
                for hit in result.get("hits", {}).get("hits", [])
                if hit.get("_source", {}).get("claim_id")
            }

            # Filter claims
            filtered_claims = [
                claim for claim in claims if claim.claim_id not in existing_ids
            ]

            logger.info(
                f"Filtered to {len(filtered_claims)} new claims "
                f"(removed {len(claims) - len(filtered_claims)} duplicates)"
            )

            return {"filtered_claims": filtered_claims}

        except DataServiceUnavailable as e:
            # Handle case where index doesn't exist (first run)
            error_msg = str(e).lower()
            if "404" in error_msg or "not found" in error_msg:
                logger.warning(
                    f"Index '{self.index}' not found, treating all claims as new"
                )
                # Return all claims as filtered (no existing claims)
                return {"filtered_claims": claims}
            else:
                logger.error(f"Data service unavailable: {e}")
                raise
        except Exception as e:
            logger.error(f"Failed to check existing claims: {e}")
            raise

    async def _run_relational(
        self, claims: list[DeniedClaim], org_id: str
    ) -> dict[str, Any]:
        """Filter out claims that already exist in PostgreSQL."""
        client = _relational_client(self.relational_client)
        existing_ids: set[str] = set()
        page = 1
        page_size = 1000

        while True:
            result = await client.query_table(
                CLAIM_PROCESSING_TABLE,
                filters=[{"field": "org_id", "operator": "eq", "value": org_id}],
                page=page,
                page_size=page_size,
                select=["claim_id"],
            )
            items = result.get("items", [])
            existing_ids.update(
                item["claim_id"] for item in items if item.get("claim_id")
            )
            if len(items) < page_size:
                break
            page += 1

        return {
            "filtered_claims": [
                claim for claim in claims if claim.claim_id not in existing_ids
            ]
        }


@component
class ClaimProcessingElasticRetrieverNode:
    """Retrieve unprocessed claim processing documents with pagination support."""

    def __init__(
        self,
        data_client: DataServiceClient = None,
        relational_client: RelationalDataServiceClient | None = None,
    ):
        """Initialize the retriever with a data service client."""
        # Set timeout for Elasticsearch queries (30 seconds)
        if data_client:
            self.data_client = data_client
        else:
            self.data_client = DataServiceClient(timeout=30)
        self.relational_client = relational_client
        self.index = "claim_processing"

    @component.output_types(claims=list[StoredClaim], has_more=bool, total_count=int)
    async def run(
        self, org_id: str, batch_size: int = 100, offset: int = 0
    ) -> dict[str, Any]:
        """Retrieve unprocessed claims for processing with pagination.

        Retrieves claims with status "not_started", "in_progress", or "failed"
        using pagination for efficient memory usage.

        Args:
            org_id: Organization ID
            batch_size: Number of claims to retrieve per page
            offset: Starting position for pagination (0-indexed)

        Returns:
            Dictionary with:
                - claims: List of StoredClaim objects for this page
                - has_more: Whether more pages exist
                - total_count: Total number of unprocessed claims

        """
        if await use_relational_db():
            return await self._run_relational(org_id, batch_size, offset)

        try:
            # Query for all unprocessed claims with pagination
            query = {
                "size": batch_size,
                "from": offset,
                "query": {
                    "bool": {
                        "filter": [
                            {
                                "terms": {
                                    "status.keyword": [
                                        "not_started",
                                        "failed",
                                    ]
                                }
                            },
                            {"term": {"org_id.keyword": org_id}},
                        ]
                    }
                },
                "sort": [{"claim_create_timestamp": {"order": "asc"}}],
            }

            result = await self.data_client.search_docs(
                index=self.index, query_body=query
            )

            # Get total count
            total_count = result.get("hits", {}).get("total", {}).get("value", 0)

            # Parse the response into StoredClaim objects
            page_claims = []
            for hit in result.get("hits", {}).get("hits", []):
                try:
                    claim_data = hit["_source"]
                    claim = StoredClaim(**claim_data)

                    claim.es_doc_id = hit["_id"]

                    page_claims.append(claim)
                except (KeyError, ValueError) as e:
                    logger.warning(f"Skipping malformed claim: {e}")
                    continue

            # Determine if more pages exist
            has_more = (offset + batch_size) < total_count

            logger.info(
                f"Retrieved {len(page_claims)} claims from offset {offset}, "
                f"total_count={total_count}, has_more={has_more}"
            )

            return {
                "claims": page_claims,
                "has_more": has_more,
                "total_count": total_count,
            }

        except DataServiceUnavailable as e:
            # Handle case where index doesn't exist or is empty
            error_msg = str(e).lower()
            if "404" in error_msg or "not found" in error_msg:
                logger.info("Index not found or empty, no claims to process")
                return {"claims": [], "has_more": False, "total_count": 0}
            else:
                logger.error(f"Data service unavailable: {e}")
                raise
        except Exception as e:
            logger.error(f"Failed to retrieve unprocessed claims: {e}")
            raise

    async def _run_relational(
        self, org_id: str, batch_size: int = 100, offset: int = 0
    ) -> dict[str, Any]:
        """Retrieve unprocessed claim-processing rows from PostgreSQL."""
        client = _relational_client(self.relational_client)
        page = (offset // batch_size) + 1 if batch_size else 1
        result = await client.query_table(
            CLAIM_PROCESSING_TABLE,
            filters=[
                {
                    "field": "status",
                    "operator": "in",
                    "value": ["not_started", "failed"],
                },
                {"field": "org_id", "operator": "eq", "value": org_id},
            ],
            order_by=[{"field": "claim_create_timestamp", "direction": "asc"}],
            page=page,
            page_size=batch_size,
        )

        page_claims: list[StoredClaim] = []
        for row in result.get("items", []):
            try:
                claim = StoredClaim(**_stored_claim_payload(row))
                if row.get("id"):
                    claim.es_doc_id = str(row["id"])
                page_claims.append(claim)
            except (KeyError, ValueError) as exc:
                logger.warning("Skipping malformed claim_processing row: %s", exc)

        total_count = result.get("total", 0)
        return {
            "claims": page_claims,
            "has_more": (offset + batch_size) < total_count,
            "total_count": total_count,
        }


async def reset_stale_in_progress_claims(
    data_client: DataServiceClient | None = None,
    relational_client: RelationalDataServiceClient | None = None,
) -> int:
    """Reset any in_progress claims to not_started at service startup.

    Called during lifespan startup to recover claims that were left in
    in_progress state due to a pod restart or crash.  Because the service
    runs as a single replica, any in_progress document at startup belongs
    to a previous, now-dead pod and is safe to reset.

    Args:
        data_client: Optional pre-constructed DataServiceClient. When omitted
            a new client is created and closed on return (owned lifecycle).
        relational_client: Optional pre-constructed RelationalDataServiceClient.
            Used only when relational mode is enabled.

    Returns:
        Number of claims successfully reset to not_started.

    """
    if await use_relational_db():
        return await _reset_stale_in_progress_claims_relational(relational_client)

    owned = data_client is None
    client = data_client or DataServiceClient(timeout=30)
    index = "claim_processing"
    page_size = 500
    reset_count = 0
    seen_ids: set[str] = set()

    try:
        while True:
            query = {
                "size": page_size,
                "from": 0,
                "query": {"term": {"status.keyword": "in_progress"}},
                "_source": ["claim_id", "org_id"],
            }

            result = await client.search_docs(index=index, query_body=query)
            all_hits = result.get("hits", {}).get("hits", [])
            new_hits = [h for h in all_hits if h["_id"] not in seen_ids]

            if not new_hits:
                if not seen_ids:
                    logger.info("Startup recovery: no stale in_progress claims found")
                break

            if not seen_ids:
                total_count = result.get("hits", {}).get("total", {}).get("value", 0)
                logger.warning(
                    "Startup recovery: found %s stale in_progress claim(s); "
                    "resetting to not_started",
                    total_count,
                )

            for hit in new_hits:
                doc_id = hit["_id"]
                seen_ids.add(doc_id)
                claim_id = hit.get("_source", {}).get("claim_id", "unknown")
                try:
                    await client.update_document(
                        index=index,
                        doc_id=doc_id,
                        document_body={"status": "not_started"},
                    )
                    reset_count += 1
                    logger.info(
                        "Startup recovery: reset claim %s (doc_id=%s) to not_started",
                        claim_id,
                        doc_id,
                    )
                except Exception as update_exc:
                    logger.error(
                        "Startup recovery: failed to reset claim %s (doc_id=%s): %s",
                        claim_id,
                        doc_id,
                        update_exc,
                    )

        if not seen_ids:
            return 0

        logger.info(
            "Startup recovery: reset %s/%s stale in_progress claims",
            reset_count,
            len(seen_ids),
        )
        return reset_count

    except Exception as e:
        logger.error("Startup in_progress recovery scan failed: %s", e)
        return 0
    finally:
        if owned:
            await client.close()


async def _reset_stale_in_progress_claims_relational(
    relational_client: RelationalDataServiceClient | None = None,
) -> int:
    """Reset any in-progress claim-processing rows in PostgreSQL."""
    client = _relational_client(relational_client)
    page_size = 500
    reset_count = 0
    seen_ids: set[str] = set()

    try:
        while True:
            result = await client.query_table(
                CLAIM_PROCESSING_TABLE,
                filters=[{"field": "status", "operator": "eq", "value": "in_progress"}],
                page=1,
                page_size=page_size,
                select=["claim_id"],
            )
            rows = result.get("items", [])
            new_rows = [row for row in rows if str(row.get("id")) not in seen_ids]
            if not new_rows:
                break

            for row in new_rows:
                row_id = str(row["id"])
                seen_ids.add(row_id)
                await client.update_row(
                    CLAIM_PROCESSING_TABLE,
                    row_id,
                    {"status": "not_started"},
                )
                reset_count += 1

        if reset_count:
            logger.info(
                "Startup recovery: reset %s stale relational in_progress claims",
                reset_count,
            )
        return reset_count
    except Exception as exc:
        logger.error("Relational startup in_progress recovery scan failed: %s", exc)
        return 0

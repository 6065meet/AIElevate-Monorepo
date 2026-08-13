"""Manager for stubbed workflow activity trace summaries and details."""

import httpx
from httpx import RequestError, TimeoutException
from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_dify_client.dify_service_client import DifyServiceClient
from library_ai_logging.logging_config import setup_logging

from app.core.config import settings
from app.utils.data_transformers import DataTransformer

try:
    from pydantic_generated_models.claim_log_event import ClaimLogEvent
except ImportError as e:
    raise ImportError(
        "Generated models not found. "
        "Please run 'poetry run generate-pydantic-models' first."
    ) from e


class ActivityManager:
    """Orchestrates and manages everything around Trace Activities."""

    def __init__(self):
        """Initialize ActivityManager."""
        self.index_name = "claim_log_events"
        self.data = DataServiceClient(
            base_url=settings.DATA_SERVICE_URL, service_name="service-ai-dify-manager"
        )
        self.client = DifyServiceClient(service_name="service-ai-dify-manager")

        self.logger = setup_logging("service-ai-dify-manager")
        self.logger.info("ActivityManager initialized")

    def _build_claim_id_query(self, claim_id: str, size: int = 1000) -> dict:
        """Build Elasticsearch query to find traces by claim_id.

        Args:
            claim_id: The claim ID to search for
            size: Maximum number of results to return

        Returns:
            dict: Elasticsearch query body

        """
        return {
            "query": {"term": {"claim_id": claim_id}},
            "size": size,
            "sort": [{"started_at": {"order": "asc"}}],
        }

    def _normalize_status(self, status: str) -> str:
        """Normalize status values to match ClaimLogEvent enum.
        
        Args:
            status: Raw status value from source data
            
        Returns:
            str: Normalized status ('succeeded', 'success', 'failed', or 'running')

        """
        status_lower = status.lower() if status else ""
        
        # Map various status values to valid enum values
        status_mapping = {
            "succeeded": "succeeded",
            "success": "success",
            "failed": "failed",
            "running": "running",
            "retry": "running",  # Treat retry as running
            "pending": "running",  # Treat pending as running
            "unknown": "failed",  # Treat unknown as failed
        }
        
        return status_mapping.get(status_lower, "failed")

    def _build_claim_log_event(
        self, it: dict, log_workflow_id: str, claim_id: str, inputs: dict, outputs: dict
    ) -> ClaimLogEvent:
        """Build a ClaimLogEvent object from raw data."""
        # For now, use empty objects to avoid field mapping conflicts
        # TODO: Implement proper data processing once field mapping is resolved

        return ClaimLogEvent(
            id=str(it.get("id") or ""),
            workflow_id=str(log_workflow_id or ""),
            claim_id=str(claim_id or ""),
            status=self._normalize_status(str(it.get("status") or "unknown")),
            started_at=DataTransformer.to_iso_utc(
                it.get("created_at")
            ),  # epoch -> ISO8601
            ended_at=DataTransformer.to_iso_utc(
                it.get("finished_at")
            ),  # epoch -> ISO8601 or None
            input_output=(
                {
                    "inputs": {},
                    "outputs": {},
                }
                if (inputs is not None or outputs is not None)
                else None
            ),
            triggered_from=None,
            index=(
                float(it.get("index"))
                if isinstance(it.get("index"), (int, float))
                else None
            ),
            node_type=it.get("node_type"),
            title=str(it.get("title") or "Untitled"),
            process_data=(
                it.get("process_data")
                if isinstance(it.get("process_data"), dict)
                else None
            ),
            error=it.get("error") if isinstance(it.get("error"), str) else None,
            elapsed_time=(
                float(it.get("elapsed_time"))
                if isinstance(it.get("elapsed_time"), (int, float))
                else None
            ),
            execution_metadata=(
                it.get("execution_metadata")
                if isinstance(it.get("execution_metadata"), dict)
                else None
            ),
            created_by_role=it.get("created_by_role"),
            created_by=(
                (it.get("created_by_account") or {}).get("id")
                if isinstance(it.get("created_by_account"), dict)
                else None
            ),
        )

    def _transform_log_event(
        self, body: dict, log_workflow_id: str, claim_id: str = ""
    ) -> list[ClaimLogEvent]:
        """Transform node execution data into ClaimLogEvent objects."""
        # Extract the data array from the body
        items = body.get("data", [])
        if not isinstance(items, list):
            items = []

        claim_log_events = []

        for it in items:
            if not isinstance(it, dict):
                continue

            # Prepare inputs/outputs
            inputs = it.get("inputs") if isinstance(it.get("inputs"), dict) else None
            outputs = it.get("outputs") if isinstance(it.get("outputs"), dict) else None

            # Create ClaimLogEvent object using the builder method
            try:
                claim_log_event = self._build_claim_log_event(
                    it, log_workflow_id, claim_id, inputs, outputs
                )
                claim_log_events.append(claim_log_event)
            except Exception as e:
                item_id = it.get("id", "unknown")
                self.logger.warning(
                    f"Failed to create ClaimLogEvent for item {item_id}: {e}"
                )
                continue

        return claim_log_events

    async def get_trace_details_by_claim_id(self, claim_id: str) -> list[ClaimLogEvent]:
        """Return all trace details for a given claim ID."""
        try:
            # Build the query using private method
            query_body = self._build_claim_id_query(claim_id)

            self.logger.info(f"Querying activities index for claim_id: {claim_id}")
            response = await self.data.search_docs(self.index_name, query_body)

            # Extract hits from the Elasticsearch response
            hits = response.get("hits", {}).get("hits", [])

            if not hits:
                self.logger.warning(f"No traces found for claim_id: {claim_id}")
                raise ValueError(f"No trace details found for claim_id: {claim_id}")

            # Convert Elasticsearch hits to ClaimLogEvent objects
            claim_log_events = []
            for hit in hits:
                source = hit["_source"]
                # Use the document ID from Elasticsearch if not present in source
                if "id" not in source:
                    source["id"] = hit["_id"]

                try:
                    claim_log_event = ClaimLogEvent(**source)
                    claim_log_events.append(claim_log_event)
                except Exception as e:
                    self.logger.warning(
                        f"Failed to parse trace detail from document {hit['_id']}: {e}"
                    )
                    # Skip this document and continue with others
                    continue

            self.logger.info(
                f"Found {len(claim_log_events)} trace details for claim_id: {claim_id}"
            )
            return claim_log_events

        except ValueError:
            # Re-raise ValueError for proper 404 handling
            raise
        except Exception as e:
            self.logger.error(
                f"Error querying trace details for claim_id {claim_id}: {e}"
            )
            raise

    async def create_activity_logs(
        self, claim_id: str, workflow_id: str, run_id: str
    ) -> dict:
        """Persist a new activity log to the data service."""
        try:
            self.logger.info(
                f"Creating activity logs for claim_id: {claim_id}, "
                f"workflow_id: {workflow_id}, run_id: {run_id}"
            )

            # First get the workflow node executions from Dify
            node_executions = await self.client.get_workflow_node_executions(
                workflow_id, run_id
            )

            # Transform node executions into ClaimLogEvent objects
            claim_log_events = self._transform_log_event(
                node_executions, workflow_id, claim_id
            )

            self.logger.info(f"Transformed {len(claim_log_events)} claim log events")

            # Prepare documents for bulk creation
            # Each ClaimLogEvent wrapped in {"body": ...}
            bulk_documents = []
            for claim_log_event in claim_log_events:
                document = {
                    "body": claim_log_event.model_dump(mode="json", exclude_none=True)
                }
                bulk_documents.append(document)

            # Only call bulk_create if there are documents to create
            if bulk_documents:
                self.logger.info(
                    f"Bulk creating {len(bulk_documents)} documents "
                    f"to index {self.index_name}"
                )
                await self.data.bulk_create(self.index_name, bulk_documents)
                self.logger.info(
                    f"Successfully created {len(bulk_documents)} documents"
                )

            return {"success": True}

        except (ConnectionError, RequestError, TimeoutException) as e:
            self.logger.error(
                f"Dify service connection error for claim {claim_id}: {e}"
            )
            raise ValueError(f"Dify service is currently unavailable: {e}") from e

        except httpx.HTTPStatusError as e:
            if e.response.status_code == 401:
                # Convert 401 errors to ValueError for proper HTTP 404 response
                self.logger.warning(
                    f"Workflow or run not found - workflow_id: {workflow_id}, "
                    f"run_id: {run_id}"
                )
                raise ValueError(
                    f"Workflow {workflow_id} or run {run_id} not found"
                ) from e
            # Re-raise other HTTP errors
            self.logger.error(
                f"HTTP error creating activity log for claim_id {claim_id}: {e}"
            )
            raise

        except Exception as e:
            self.logger.error(
                f"Failed to create activity log for claim_id {claim_id}: {e}"
            )
            raise

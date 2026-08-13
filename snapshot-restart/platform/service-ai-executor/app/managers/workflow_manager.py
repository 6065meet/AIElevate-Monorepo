"""Haystack workflow manager for connection processing."""

import asyncio
from datetime import datetime, timedelta, timezone
from typing import Any

from httpx import Timeout
from library_ai_api_client.api_client import APIClient
from library_ai_connections_client.connections_service_client import (
    ConnectionsServiceClient,
)
from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_executions.execution_recorder import (
    ExecutionContext,
    ExecutionRecorder,
    ExecutionStepStatus,
)
from library_ai_feature_flags.feature_flags import FeatureFlagService
from library_ai_logging.logging_config import setup_logging
from library_ai_redis_client import (
    KeyBuilder,
    KeyNamespace,
    RedisManager,
    RedisUnavailableError,
)

from app.core.config import settings
from app.runtime.redis_runtime import get_redis_manager
from app.utils.retry import build_retry

logger = setup_logging(__name__)

# Constants for unified pipeline feature flag
UNIFIED_PIPELINE_FLAG = "release-plat-ai-11010-use-unified-pipeline"
UNIFIED_PIPELINE_CLAIM_ID = "BDCEC235-0104-4FDD-8B1F-B3DEFCE8F101"
UNIFIED_PIPELINE_TRANS_ID = "750AF959-617E-4B80-A995-72272B2D1F3F"


class WorkflowManager:
    """Manager for Haystack workflow execution."""

    _instance = None
    _initialized = False

    def __new__(cls):
        """Ensure singleton pattern."""
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance

    def __init__(self):
        """Initialize the workflow manager (only once)."""
        if not self._initialized:
            self.data_service = None
            self.connections_service = None
            self.api_client = None
            self.feature_flag_service = None
            self.redis_client = None
            self.pipeline_running_namespace: KeyNamespace | None = None
            self._initialized = True
            self.workflow_service_url = settings.WORKFLOW_SERVICE_URL

    async def initialize(self, redis_client: RedisManager | None = None):
        """Initialize the services."""
        if self.data_service is None:
            self.data_service = DataServiceClient()
        if self.connections_service is None:
            self.connections_service = ConnectionsServiceClient()
        if self.api_client is None:
            # Initialize APIClient for Haystack pipeline calls
            self.api_client = APIClient(base_url=settings.WORKFLOW_SERVICE_URL)
        if self.feature_flag_service is None:
            # Initialize feature flag service
            self.feature_flag_service = FeatureFlagService(
                sdk_key=settings.LAUNCHDARKLY_SDK_KEY,
                environment=settings.AILEVATE_CUSTOMER_ENVIRONMENT,
            )
        if redis_client is not None:
            self.redis_client = redis_client
        elif self.redis_client is None:
            try:
                self.redis_client = get_redis_manager()
            except RuntimeError:
                logger.warning(
                    "Redis runtime not initialized; running-state checks disabled"
                )
                self.redis_client = None

        self._ensure_pipeline_running_namespace()

    async def cleanup(self):
        """Clean up resources."""
        if self.data_service:
            await self.data_service.close()
            self.data_service = None
        if self.connections_service:
            await self.connections_service.close()
            self.connections_service = None
        if self.api_client:
            await self.api_client.close()
            self.api_client = None
        # Redis is process-owned by startup and injected into this manager.
        self.redis_client = None

    def _ensure_pipeline_running_namespace(self) -> None:
        """Initialize running-state key namespace if needed."""
        if self.pipeline_running_namespace is not None:
            return
        self.pipeline_running_namespace = KeyBuilder(
            prefix=settings.WORKFLOW_REDIS_KEY_PREFIX
        ).ns("pipeline-running", version=1)

    def _pipeline_running_key(self, org_id: str) -> str:
        """Redis key for organization-level running pipeline state."""
        self._ensure_pipeline_running_namespace()
        return self.pipeline_running_namespace.key(org_id)

    async def _mark_pipeline_running(self, org_id: str, execution_id: str) -> None:
        """Set organization-level running state in Redis."""
        if not self.redis_client:
            return
        await self.redis_client.client.set(
            self._pipeline_running_key(org_id),
            execution_id,
            ex=settings.PIPELINE_RUNNING_TTL_SECONDS,
        )

    async def _clear_pipeline_running(self, org_id: str) -> None:
        """Clear organization-level running state in Redis."""
        if not self.redis_client:
            return
        await self.redis_client.client.delete(self._pipeline_running_key(org_id))

    async def _fetch_connections(self) -> list[dict[str, Any]]:
        """Fetch connections from organizations index using pagination."""
        connections = []
        page_size = 1000
        from_index = 0

        while True:
            query = {
                "_source": ["connection_id", "notes"],
                "size": page_size,
                "from": from_index,
                "query": {"match_all": {}},
            }

            response = await self.data_service.search_docs("organizations", query)
            hits = response.get("hits", {}).get("hits", [])
            total_hits = response.get("hits", {}).get("total", {}).get("value", 0)

            if not hits:
                break

            for hit in hits:
                connection_id = hit["_source"].get("connection_id")
                if not connection_id:
                    continue

                # Get connection details including frequency
                connection_details = await self._get_connection_details(connection_id)

                connections.append(
                    {
                        # Elasticsearch doc ID from organizations index
                        "org_id": hit["_id"],
                        "connection_id": connection_id,
                        "is_notes": hit["_source"].get("notes", False),
                        "frequency": connection_details.get("frequency"),
                        "last_processed_at": connection_details.get(
                            "last_processed_at"
                        ),
                    }
                )

            # Check if we've fetched all documents
            from_index += len(hits)
            if from_index >= total_hits:
                break

            # Small delay to avoid overwhelming the service
            await asyncio.sleep(0.1)

        return connections

    async def _get_connection_details(self, connection_id: str) -> dict:
        """Get connection details by searching the connections index."""
        try:
            query = {"query": {"term": {"_id": connection_id}}}
            response = await self.data_service.search_docs("connections", query)
            hits = response.get("hits", {}).get("hits", [])
            if hits:
                return hits[0].get("_source", {})
            return {}
        except Exception as e:
            logger.warning(
                f"Error fetching connection details for {connection_id}: {e}"
            )
            return {}

    async def _fetch_latest_organization(self) -> dict | None:
        """Fetch the latest organization from the organizations index.

        Returns the most recently created organization document.
        """
        try:
            query = {
                "query": {"match_all": {}},
                "sort": [{"created_at": {"order": "desc"}}],
                "size": 1,
            }
            response = await self.data_service.search_docs("organizations", query)
            hits = response.get("hits", {}).get("hits", [])
            if hits:
                org_doc = hits[0]
                return {
                    "org_id": org_doc.get("_id"),
                    "connection_id": org_doc.get("_source", {}).get("connection_id"),
                    "is_notes": org_doc.get("_source", {}).get("notes", False),
                }
            return None
        except Exception as e:
            logger.error(f"Error fetching latest organization: {e}")
            return None

    def _parse_datetime(self, datetime_str: str) -> datetime:
        """Parse datetime string from Elasticsearch responses."""
        if not datetime_str:
            return datetime.now(timezone.utc)

        if "T" in datetime_str:
            if "+" in datetime_str:
                datetime_str = datetime_str.split("+")[0]
            if datetime_str.endswith("Z"):
                datetime_str = datetime_str[:-1]
            if "." in datetime_str:
                date_part, ms = datetime_str.split(".")
                ms = ms[:6].ljust(6, "0")
                datetime_str = f"{date_part}.{ms}"
                fmt = "%Y-%m-%dT%H:%M:%S.%f"
            else:
                fmt = "%Y-%m-%dT%H:%M:%S"
        else:
            fmt = "%Y-%m-%d %H:%M:%S"

        parsed = datetime.strptime(datetime_str, fmt)
        return parsed.replace(tzinfo=timezone.utc)

    async def _is_pipeline_running_for_org(self, org_id: str) -> bool:
        """Check if a pipeline is already running for the organization via Redis."""
        try:
            if not self.redis_client:
                logger.warning(
                    f"[org_id:{org_id}] Redis unavailable for running-state check"
                )
                return False

            running_execution = await self.redis_client.client.get(
                self._pipeline_running_key(org_id)
            )
            if running_execution:
                logger.info(
                    f"[org_id:{org_id}] Pipeline is already running "
                    f"(execution_id: {running_execution})"
                )
                return True

            logger.info(f"[org_id:{org_id}] No running pipeline found in Redis")
            return False

        except RedisUnavailableError as e:
            logger.error(f"[org_id:{org_id}] Redis unavailable: {e}")
            return False
        except Exception as e:
            logger.error(
                f"[org_id:{org_id}] Error checking if pipeline is running: {e}"
            )
            # On error, assume pipeline is not running to allow execution to proceed
            return False

    async def _should_skip_due_to_frequency(
        self, last_processed_str: str, frequency: str, org_id: str = None
    ) -> bool:
        """Check if connection should be skipped based on frequency rules.

        Handles:
        - "hourly": Skip if processed in the same hour
        - "daily": Skip if processed on the same day
        - "every 12 hours": Skip if processed within last 12 hours
        """
        if not last_processed_str or not frequency:
            return False

        last_processed = self._parse_datetime(last_processed_str)
        now = datetime.now(timezone.utc)

        time_since_last = now - last_processed

        if frequency == "hourly":
            return (
                last_processed.date() == now.date() and last_processed.hour == now.hour
            )
        elif frequency == "daily":
            return last_processed.date() == now.date()
        elif frequency == "every 12 hours":
            # Skip if processed within the last 12 hours
            return time_since_last < timedelta(hours=12)

        # Default: if frequency not recognized, don't skip
        return False

    @build_retry(max_attempts=3)
    async def _test_connection(self, org_id: str, connection_id: str) -> bool:
        """Test database connection."""
        try:
            response = await self.connections_service.test_connection(
                org_id, connection_id
            )

            if response.get("success") is True:
                message = response.get("message")
                logger.info(
                    f"[org_id:{org_id}] Connection test successful for "
                    f"{connection_id}: {message}"
                )
                return True
            else:
                warning_msg = (
                    f"[org_id:{org_id}] Connection test failed for "
                    f"{connection_id}: {response}"
                )
                logger.warning(warning_msg)
                return False
        except Exception as e:
            logger.error(
                f"[org_id:{org_id}] Connection test failed for {connection_id}: {e}"
            )
            return False

    @build_retry(max_attempts=3)
    async def _update_last_processed(self, connection_id: str, org_id: str = None):
        """Update last_processed_at timestamp for connection."""
        current_time = datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")

        update_data = {"last_processed_at": current_time}

        await self.data_service.update_document(
            "connections", connection_id, update_data
        )

    async def _get_run_by_timestamp(
        self, last_processed_str: str, org_id: str = None
    ) -> str:
        """Determine run_by_timestamp based on claims count."""
        org_prefix = f"[org_id:{org_id}] " if org_id else ""

        try:
            # Check claims count in the claims index
            claims_query = {"query": {"match_all": {}}}
            claims_response = await self.data_service.search_docs(
                "claims", claims_query
            )
            claims_count = (
                claims_response.get("hits", {}).get("total", {}).get("value", 0)
            )

            if claims_count <= 10:
                return "2025-06-01 00:00:00.000"

            # Use last_processed timestamp if available
            if last_processed_str:
                parsed_dt = self._parse_datetime(last_processed_str)
                return parsed_dt.strftime("%Y-%m-%d %H:%M:%S.%f")[:-3]

            return "2025-06-01 00:00:00.000"

        except Exception as e:
            logger.error(f"{org_prefix}Error getting run_by_timestamp: {e}")
            return "2025-06-01 00:00:00.000"

    @build_retry(max_attempts=3)
    async def _trigger_haystack_pipeline(
        self,
        connection_id: str,
        org_id: str,
        is_notes: bool,
        run_by_timestamp: str,
    ) -> bool:
        """Trigger the Haystack denied claims remediation pipeline."""
        try:
            context = ExecutionContext(
                organization_id=org_id, pipeline_name="denied_claims_remediation"
            )

            exec_recorder = ExecutionRecorder(
                data_client=self.data_service, context=context
            )
            execution_id = await exec_recorder.start_execution()
            await self._mark_pipeline_running(org_id, execution_id)

            request_body = {
                "connection_id": connection_id,
                "org_id": org_id,
                "run_by_timestamp": run_by_timestamp,
                "is_notes": str(is_notes).lower(),
                "execution_id": execution_id,
            }

            logger.info(
                f"[org_id:{org_id}] Triggering Haystack pipeline for connection: "
                f"{connection_id} with body: {request_body}"
            )

            # Use APIClient to make the request
            response = await self.api_client.post(
                "/api/v1/workflows/compute/denied_claims_remediation",
                data=request_body,
            )

            await exec_recorder.record_step(
                step_name="trigger_haystack_pipeline",
                step_uuid="dispatch_to_workflow_service",
                component_name="ExecutionService",
                component_description=(
                    "Executor dispatched denied_claims_remediation to "
                    "service-ai-workflow"
                ),
                status=ExecutionStepStatus.SUCCESS,
            )

            logger.info(
                f"[org_id:{org_id}] Successfully triggered Haystack pipeline "
                f"for connection {connection_id}, "
                f"response status: {response.status_code}"
            )
            return True

        except Exception as e:
            await self._clear_pipeline_running(org_id)
            logger.error(
                f"[org_id:{org_id}] Error triggering Haystack pipeline for "
                f"{connection_id}: {e}"
            )
            return False

    @build_retry(max_attempts=3)
    async def _trigger_unified_pipeline(
        self,
        org_id: str,
        connection_id: str,
        is_notes: bool,
    ) -> bool:
        """Trigger the unified single claim processing pipeline.

        This is used when the unified pipeline feature flag is enabled.
        """
        try:
            request_body = {
                "claim_id": UNIFIED_PIPELINE_CLAIM_ID,
                "org_id": org_id,
                "trans_id": UNIFIED_PIPELINE_TRANS_ID,
                "connection_id": connection_id,
                "is_notes": str(is_notes).lower(),
            }

            logger.info(
                f"[org_id:{org_id}] Triggering unified pipeline for claim: "
                f"{UNIFIED_PIPELINE_CLAIM_ID} with body: {request_body}"
            )

            # Use APIClient to make the request with extended timeout
            response = await self.api_client.post(
                "/api/v1/workflows/compute/unified_claim_process",
                data=request_body,
                timeout=Timeout(timeout=300.0),  # 5-minute timeout for workflow ops
            )

            logger.info(
                f"[org_id:{org_id}] Successfully triggered unified pipeline "
                f"for claim {UNIFIED_PIPELINE_CLAIM_ID}, "
                f"response status: {response.status_code}"
            )
            return True

        except Exception as e:
            logger.error(
                f"[org_id:{org_id}] Error triggering unified pipeline for "
                f"claim {UNIFIED_PIPELINE_CLAIM_ID}: {e}"
            )
            return False

    async def _process_connection(
        self,
        connection: dict[str, Any],
        semaphore: asyncio.Semaphore,
    ) -> bool:
        """Process a single connection for Haystack pipeline."""
        async with semaphore:
            connection_id = connection["connection_id"]
            org_id = connection["org_id"]
            is_notes = connection["is_notes"]
            frequency = connection.get("frequency")
            last_processed_at = connection.get("last_processed_at")

            try:
                logger.info(f"[org_id:{org_id}] Processing connection: {connection_id}")

                # CHECK 1: Frequency check
                if await self._should_skip_due_to_frequency(
                    last_processed_at, frequency, org_id
                ):
                    logger.info(
                        f"[org_id:{org_id}] Skipping connection {connection_id} "
                        f"due to frequency check (frequency: {frequency})"
                    )
                    return False

                # CHECK 2: Test connection
                if not await self._test_connection(org_id, connection_id):
                    logger.warning(
                        f"[org_id:{org_id}] Connection test failed for "
                        f"{connection_id}"
                    )
                    return False

                # Get run_by_timestamp
                run_by_timestamp = await self._get_run_by_timestamp(
                    last_processed_at, org_id
                )

                # Trigger Haystack pipeline
                success = await self._trigger_haystack_pipeline(
                    connection_id=connection_id,
                    org_id=org_id,
                    is_notes=is_notes,
                    run_by_timestamp=run_by_timestamp,
                )

                if success:
                    logger.info(
                        f"[org_id:{org_id}] Successfully triggered Haystack "
                        f"pipeline for connection: {connection_id}"
                    )
                    # Update last processed timestamp
                    await self._update_last_processed(connection_id, org_id)
                    return True
                else:
                    logger.error(
                        f"[org_id:{org_id}] Failed to trigger Haystack pipeline "
                        f"for connection: {connection_id}"
                    )
                    return False

            except Exception as e:
                logger.error(
                    f"[org_id:{org_id}] Failed to process connection "
                    f"{connection_id}: {e}"
                )
                return False

    async def run_workflows(self, redis_client: RedisManager | None = None):
        """Run the main workflow execution for all connections."""
        logger.info("Starting workflow execution")

        try:
            if redis_client is not None:
                redis_dep = redis_client
            else:
                try:
                    redis_dep = get_redis_manager()
                except RuntimeError:
                    logger.warning(
                        "Redis runtime not initialized; running-state checks disabled"
                    )
                    redis_dep = None
            await self.initialize(redis_client=redis_dep)

            # Check if unified pipeline feature flag is enabled
            use_unified_pipeline = self.feature_flag_service.is_enabled(
                UNIFIED_PIPELINE_FLAG,
                default=False,
                service_name=settings.SERVICE_NAME,
            )

            if use_unified_pipeline:
                logger.info(f"Unified pipeline flag '{UNIFIED_PIPELINE_FLAG}' enabled")
                await self._run_unified_pipeline_workflow()
            else:
                logger.info(
                    f"Unified pipeline flag '{UNIFIED_PIPELINE_FLAG}' disabled, "
                    "using normal workflow"
                )
                await self._run_normal_workflow()

        except Exception as e:
            logger.error(f"Error in workflow execution: {e}")
            raise

    async def _run_unified_pipeline_workflow(self):
        """Run workflow using unified pipeline for single claim processing."""
        logger.info("Starting unified pipeline workflow")

        try:
            # Fetch the latest organization
            latest_org = await self._fetch_latest_organization()

            if not latest_org:
                logger.warning("No organization found for unified pipeline execution")
                return

            org_id = latest_org.get("org_id")
            connection_id = latest_org.get("connection_id")
            is_notes = latest_org.get("is_notes", False)

            logger.info(
                f"[org_id:{org_id}] Processing with unified pipeline for claim: "
                f"{UNIFIED_PIPELINE_CLAIM_ID}"
            )

            # PRE-CHECK: Pipeline running check
            logger.info(f"[org_id:{org_id}] Checking if pipeline is running...")
            if await self._is_pipeline_running_for_org(org_id):
                logger.info(
                    f"[org_id:{org_id}] Skipping unified pipeline execution - "
                    f"pipeline is already running for this organization"
                )
                return

            # Trigger unified pipeline
            success = await self._trigger_unified_pipeline(
                org_id=org_id,
                connection_id=connection_id,
                is_notes=is_notes,
            )

            if success:
                logger.info(f"[org_id:{org_id}] Completed unified pipeline workflow")
            else:
                logger.error(f"[org_id:{org_id}] Failed to trigger unified pipeline")

        except Exception as e:
            logger.error(f"Error in unified pipeline workflow: {e}")
            raise

    async def _run_normal_workflow(self):
        """Run the normal workflow execution for all connections."""
        logger.info("Starting normal workflow execution")

        try:
            connections = await self._fetch_connections()

            if not connections:
                logger.info("No connections found for processing")
                return

            logger.info(f"Found {len(connections)} connections to process")

            # PRE-CHECK: Filter out organizations with running pipelines
            # according to Redis running-state keys.
            filtered_connections = []
            for connection in connections:
                org_id = connection["org_id"]
                logger.info(f"[org_id:{org_id}] Checking if pipeline is running...")
                if await self._is_pipeline_running_for_org(org_id):
                    logger.info(
                        f"[org_id:{org_id}] Skipping all connections for this "
                        f"organization - pipeline is already running"
                    )
                    continue
                filtered_connections.append(connection)

            if not filtered_connections:
                logger.info("No connections to process after pipeline running checks")
                return

            logger.info(
                f"Processing {len(filtered_connections)} connections after "
                f"pipeline running checks"
            )

            semaphore = asyncio.Semaphore(5)
            tasks = [
                self._process_connection(connection, semaphore)
                for connection in filtered_connections
            ]

            results = await asyncio.gather(*tasks, return_exceptions=True)

            successful = sum(1 for r in results if not isinstance(r, Exception) and r)
            failed = len(results) - successful
            logger.info(
                f"Workflow execution completed: {successful} successful, "
                f"{failed} failed"
            )

        except Exception as e:
            logger.error(f"Error in normal workflow execution: {e}")
            raise


# Create singleton instance
workflow_manager = WorkflowManager()

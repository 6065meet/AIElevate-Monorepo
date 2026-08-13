"""Haystack workflow manager for connection processing."""

import asyncio
from datetime import datetime, timedelta, timezone
from typing import Any

from library_ai_api_client.api_client import APIClient
from library_ai_connections_client.connections_service_client import (
    ConnectionsServiceClient,
)
from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_executions.execution_recorder import ExecutionContext, ExecutionRecorder
from library_ai_logging.logging_config import setup_logging

from app.core.config import settings
from app.utils.retry import build_retry

logger = setup_logging(__name__)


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
            self._initialized = True
            self.workflow_service_url = settings.WORKFLOW_SERVICE_URL

    async def initialize(self):
        """Initialize the services."""
        if self.data_service is None:
            self.data_service = DataServiceClient()
        if self.connections_service is None:
            self.connections_service = ConnectionsServiceClient()
        if self.api_client is None:
            # Initialize APIClient for Haystack pipeline calls
            self.api_client = APIClient(base_url=settings.WORKFLOW_SERVICE_URL)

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
            await exec_recorder.record_step_started(
                step_name="trigger_haystack_pipeline",
                step_uuid="None",
                component_name="ExecutionService",
                execution_status="dispatched",
            )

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

            logger.info(
                f"[org_id:{org_id}] Successfully triggered Haystack pipeline "
                f"for connection {connection_id}, "
                f"response status: {response.status_code}"
            )
            return True

        except Exception as e:
            logger.error(
                f"[org_id:{org_id}] Error triggering Haystack pipeline for "
                f"{connection_id}: {e}"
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

    async def run_workflows(self):
        """Run the main workflow execution for all connections."""
        logger.info("Starting workflow execution")

        try:
            await self.initialize()

            connections = await self._fetch_connections()

            if not connections:
                logger.info("No connections found for processing")
                return

            logger.info(f"Found {len(connections)} connections to process")

            semaphore = asyncio.Semaphore(5)
            tasks = [
                self._process_connection(connection, semaphore)
                for connection in connections
            ]

            results = await asyncio.gather(*tasks, return_exceptions=True)

            successful = sum(1 for r in results if not isinstance(r, Exception) and r)
            failed = len(results) - successful
            logger.info(
                f"Workflow execution completed: {successful} successful, "
                f"{failed} failed"
            )

        except Exception as e:
            logger.error(f"Error in workflow execution: {e}")
            raise


# Create singleton instance
workflow_manager = WorkflowManager()

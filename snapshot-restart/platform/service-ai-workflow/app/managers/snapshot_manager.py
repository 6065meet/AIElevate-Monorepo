"""Manager for execution snapshot operations."""

import hashlib
import json
from datetime import UTC, datetime, timedelta
from typing import Any

import anyio
from library_ai_data_client.data_service_client import (
    DataServiceClient,
    DataServiceUnavailable,
)
from library_ai_logging.logging_config import setup_logging
from prometheus_client import Counter, Histogram

from app.models.executions import ExecutionSnapshot, SnapshotMetadata

logger = setup_logging()

# Elasticsearch index for snapshots
EXECUTION_SNAPSHOTS_INDEX = "execution_snapshots"

# Prometheus metrics
SNAPSHOT_OPERATIONS = Counter(
    "workflow_snapshot_operations_total",
    "Total snapshot operations",
    ["operation", "status"],
)

SNAPSHOT_OPERATION_LATENCY = Histogram(
    "workflow_snapshot_operation_seconds",
    "Snapshot operation latency",
    ["operation"],
)


class SnapshotManager:
    """Manages execution snapshots for resume capability.

    Provides operations for:
    - Creating snapshots from pipeline state
    - Retrieving snapshots by execution_id
    - Validating snapshot compatibility for resume
    - Managing snapshot lifecycle (expiry)
    """

    def __init__(
        self,
        data_client: DataServiceClient,
        snapshot_ttl_days: int = 7,
        snapshot_version: str = "1.0.0",
    ):
        """Initialize snapshot manager.

        Args:
            data_client: Data service client for Elasticsearch operations
            snapshot_ttl_days: Number of days before snapshot expires
            snapshot_version: Current snapshot schema version

        """
        self.data_client = data_client
        self.snapshot_ttl_days = snapshot_ttl_days
        self.snapshot_version = snapshot_version
        logger.info(
            "SnapshotManager initialized",
            snapshot_ttl_days=snapshot_ttl_days,
            snapshot_version=snapshot_version,
        )

    def _calculate_pipeline_hash(
        self, completed_components: list[str]
    ) -> str:
        """Calculate hash of pipeline topology for compatibility checking.

        Uses completed_components from the snapshot. In future, could derive
        full topology from haystack_native_snapshot.ordered_component_names.

        Args:
            completed_components: List of completed component names

        Returns:
            SHA256 hash of the component order

        """
        topology_str = json.dumps(completed_components, sort_keys=False)
        return hashlib.sha256(topology_str.encode()).hexdigest()[:16]

    def _calculate_data_size(self, data: dict[str, Any]) -> int:
        """Estimate size of data in bytes.

        Args:
            data: Data dictionary to measure

        Returns:
            Approximate size in bytes

        """
        try:
            return len(json.dumps(data).encode("utf-8"))
        except Exception as e:
            logger.warning(f"Failed to calculate data size: {e}")
            return 0

    async def create_snapshot(
        self,
        execution_id: str,
        organization_id: str,
        pipeline_name: str,
        completed_components: list[str],
        component_outputs: dict[str, Any],
        pipeline_inputs: dict[str, Any],
        interrupt_reason: str,
        claim_id: str | None = None,
        last_completed_component: str | None = None,
        resumable: bool = True,
        haystack_native_snapshot: dict[str, Any] | None = None,
    ) -> tuple[bool, str | None]:
        """Create a new execution snapshot.

        Args:
            execution_id: Unique identifier of the execution
            organization_id: Organization identifier
            pipeline_name: Name of the pipeline
            completed_components: List of component names that completed
            component_outputs: Map of component names to their outputs
            pipeline_inputs: Original pipeline inputs
            interrupt_reason: Reason for interruption
            claim_id: Optional claim identifier
            last_completed_component: Name of last completed component
            resumable: Whether this snapshot can be resumed
            haystack_native_snapshot: Native Haystack pipeline snapshot object

        Returns:
            Tuple of (success, snapshot_document_id)

        """
        try:
            with SNAPSHOT_OPERATION_LATENCY.labels(operation="create").time():
                # Calculate pipeline topology hash
                topology_hash = self._calculate_pipeline_hash(
                    completed_components
                )

                # Calculate metadata
                data_size = self._calculate_data_size(component_outputs)
                # Get total nodes from native snapshot if available
                total_nodes = len(completed_components)
                if haystack_native_snapshot:
                    total_nodes = len(
                        haystack_native_snapshot.get("ordered_component_names", [])
                    )
                metadata = SnapshotMetadata(
                    nodes_completed=len(completed_components),
                    total_nodes=total_nodes,
                    data_size_bytes=data_size,
                    compressed=False,  # TODO: Implement compression for large snapshots
                )

                # Create snapshot
                snapshot = ExecutionSnapshot(
                    execution_id=execution_id,
                    organization_id=organization_id,
                    pipeline_name=pipeline_name,
                    claim_id=claim_id,
                    snapshot_version=self.snapshot_version,
                    snapshot_timestamp=datetime.now(UTC),
                    interrupt_reason=interrupt_reason,
                    resumable=resumable,
                    pipeline_topology_hash=topology_hash,
                    last_completed_component=last_completed_component,
                    haystack_native_snapshot=haystack_native_snapshot,
                    completed_components=completed_components,
                    component_outputs=component_outputs,
                    pipeline_inputs=pipeline_inputs,
                    metadata=metadata,
                    resume_attempts=0,
                    last_resume_attempt=None,
                    expires_at=datetime.now(UTC)
                    + timedelta(days=self.snapshot_ttl_days),
                )

                # Save to Elasticsearch
                result = await anyio.to_thread.run_sync(
                    self.data_client.create_document,
                    EXECUTION_SNAPSHOTS_INDEX,
                    snapshot.model_dump(mode="json"),
                )

                snapshot_id = result.get("doc_id") or result.get("_id")

                SNAPSHOT_OPERATIONS.labels(operation="create", status="success").inc()
                logger.info(
                    "Snapshot created successfully",
                    execution_id=execution_id,
                    snapshot_id=snapshot_id,
                    data_size_bytes=data_size,
                    topology_hash=topology_hash,
                )

                return True, snapshot_id

        except DataServiceUnavailable as e:
            SNAPSHOT_OPERATIONS.labels(operation="create", status="unavailable").inc()
            logger.error(
                "Data service unavailable for snapshot creation",
                execution_id=execution_id,
                error=str(e),
            )
            return False, None
        except Exception as e:
            SNAPSHOT_OPERATIONS.labels(operation="create", status="error").inc()
            logger.error(
                "Failed to create snapshot",
                execution_id=execution_id,
                error=str(e),
                exc_info=True,
            )
            return False, None

    async def get_snapshot(
        self, execution_id: str, organization_id: str
    ) -> ExecutionSnapshot | None:
        """Retrieve snapshot by execution ID.

        Args:
            execution_id: Unique identifier of the execution
            organization_id: Organization identifier for security check

        Returns:
            ExecutionSnapshot if found, None otherwise

        """
        try:
            with SNAPSHOT_OPERATION_LATENCY.labels(operation="get").time():
                # Query for snapshot by execution_id and org_id
                query = {
                    "query": {
                        "bool": {
                            "must": [
                                {"term": {"execution_id": execution_id}},
                                {"term": {"organization_id": organization_id}},
                            ]
                        }
                    },
                    "size": 1,
                    "sort": [{"snapshot_timestamp": {"order": "desc"}}],
                }

                result = await anyio.to_thread.run_sync(
                    self.data_client.search_docs, EXECUTION_SNAPSHOTS_INDEX, query
                )

                hits = result.get("hits", {}).get("hits", [])
                if not hits:
                    SNAPSHOT_OPERATIONS.labels(operation="get", status="notfound").inc()
                    logger.warning(
                        "Snapshot not found",
                        execution_id=execution_id,
                        organization_id=organization_id,
                    )
                    return None

                snapshot_data = hits[0]["_source"]
                SNAPSHOT_OPERATIONS.labels(operation="get", status="success").inc()
                logger.info(
                    "Snapshot retrieved",
                    execution_id=execution_id,
                    snapshot_id=hits[0]["_id"],
                )

                return ExecutionSnapshot(**snapshot_data)

        except DataServiceUnavailable as e:
            SNAPSHOT_OPERATIONS.labels(operation="get", status="unavailable").inc()
            logger.error(
                "Data service unavailable for snapshot retrieval",
                execution_id=execution_id,
                error=str(e),
            )
            return None
        except Exception as e:
            SNAPSHOT_OPERATIONS.labels(operation="get", status="error").inc()
            logger.error(
                "Failed to retrieve snapshot",
                execution_id=execution_id,
                error=str(e),
                exc_info=True,
            )
            return None

    async def validate_snapshot_compatibility(
        self,
        snapshot: ExecutionSnapshot,
        current_pipeline_components: list[str] | None = None,
    ) -> tuple[bool, str]:
        """Validate if snapshot can be safely resumed.

        Args:
            snapshot: Snapshot to validate
            current_pipeline_components: Optional list of current pipeline components
                for topology validation

        Returns:
            Tuple of (is_valid, error_message)

        """
        try:
            # Check if snapshot is resumable
            if not snapshot.resumable:
                return False, "Snapshot is marked as non-resumable"

            # Check if snapshot has expired
            if datetime.now(UTC) > snapshot.expires_at.replace(tzinfo=UTC):
                return False, "Snapshot has expired"

            # Check version compatibility
            if snapshot.snapshot_version != self.snapshot_version:
                logger.warning(
                    "Snapshot version mismatch",
                    snapshot_version=snapshot.snapshot_version,
                    current_version=self.snapshot_version,
                )
                # Allow resume if major version matches
                snapshot_major = snapshot.snapshot_version.split(".")[0]
                current_major = self.snapshot_version.split(".")[0]
                if snapshot_major != current_major:
                    return (
                        False,
                        f"Incompatible snapshot version: {snapshot.snapshot_version} "
                        f"(current: {self.snapshot_version})",
                    )

            # Validate pipeline topology if current components provided
            if current_pipeline_components:
                # Use completed_components from snapshot
                # (or could use haystack_native_snapshot.ordered_component_names)
                current_hash = self._calculate_pipeline_hash(
                    current_pipeline_components
                )
                snapshot_hash = self._calculate_pipeline_hash(
                    snapshot.completed_components
                )

                if current_hash != snapshot_hash:
                    return (
                        False,
                        "Pipeline topology has changed since snapshot was created. "
                        "Use force=true to resume anyway.",
                    )

            logger.info(
                "Snapshot validation passed",
                execution_id=snapshot.execution_id,
            )
            return True, ""

        except Exception as e:
            logger.error(
                "Snapshot validation failed",
                execution_id=snapshot.execution_id,
                error=str(e),
                exc_info=True,
            )
            return False, f"Validation error: {str(e)}"

    async def increment_resume_attempts(
        self, execution_id: str, organization_id: str
    ) -> bool:
        """Increment resume attempt counter for a snapshot.

        Args:
            execution_id: Unique identifier of the execution
            organization_id: Organization identifier for security check

        Returns:
            True if successful, False otherwise

        """
        try:
            with SNAPSHOT_OPERATION_LATENCY.labels(operation="update").time():
                # First get the snapshot to get its document ID
                snapshot = await self.get_snapshot(execution_id, organization_id)
                if not snapshot:
                    return False

                # Query to find document ID
                query = {
                    "query": {
                        "bool": {
                            "must": [
                                {"term": {"execution_id": execution_id}},
                                {"term": {"organization_id": organization_id}},
                            ]
                        }
                    },
                    "size": 1,
                }

                result = await anyio.to_thread.run_sync(
                    self.data_client.search_docs, EXECUTION_SNAPSHOTS_INDEX, query
                )

                hits = result.get("hits", {}).get("hits", [])
                if not hits:
                    return False

                doc_id = hits[0]["_id"]

                # Update resume attempts
                update_data = {
                    "resume_attempts": snapshot.resume_attempts + 1,
                    "last_resume_attempt": datetime.now(UTC).isoformat(),
                }

                await anyio.to_thread.run_sync(
                    self.data_client.update_document,
                    EXECUTION_SNAPSHOTS_INDEX,
                    doc_id,
                    update_data,
                )

                SNAPSHOT_OPERATIONS.labels(operation="update", status="success").inc()
                logger.info(
                    "Snapshot resume attempts incremented",
                    execution_id=execution_id,
                    new_count=snapshot.resume_attempts + 1,
                )
                return True

        except Exception as e:
            SNAPSHOT_OPERATIONS.labels(operation="update", status="error").inc()
            logger.error(
                "Failed to increment resume attempts",
                execution_id=execution_id,
                error=str(e),
                exc_info=True,
            )
            return False

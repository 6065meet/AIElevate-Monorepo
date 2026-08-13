"""Haystack workflow manager for connection processing."""

from collections.abc import Awaitable, Callable
from datetime import datetime
from typing import Any

from library_ai_api_client.api_client import APIClient
from library_ai_connections_client.connections_service_client import (
    ConnectionsServiceClient,
)
from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_executions.core.config import EXECUTIONS_INDEX
from library_ai_executions.execution_recorder import (
    ExecutionContext,
    ExecutionRecorder,
    ExecutionStatus,
    ExecutionStepStatus,
)
from library_ai_logging.logging_config import setup_logging
from library_ai_redis_client import (
    ExecutionRuntimeCoordinator,
    RedisManager,
)
from library_ai_relational_data_client import RelationalDataServiceClient

from app.core.config import settings
from app.executor.denied_claims.prerequisite_service import (
    DeniedClaimsPrerequisiteService,
)
from app.executor.denied_claims.readiness_service import (
    DeniedClaimsReadinessService,
    frequency_skip_context,
    parse_datetime,
)
from app.executor.denied_claims.workflow_gateway import DeniedClaimsWorkflowGateway
from app.managers.organization_manager import OrganizationManager
from app.models.denied_claims import ConnectionRunResult
from app.runtime.redis_runtime import build_key_builder, get_redis_manager
from app.services.backend import use_relational_db
from app.services.execution_repository import RelationalExecutionRepository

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

    def __init__(
        self,
        *,
        data_service: DataServiceClient | None = None,
        relational_client: RelationalDataServiceClient | None = None,
        connections_service: ConnectionsServiceClient | None = None,
        api_client: APIClient | None = None,
        redis_client: RedisManager | None = None,
        runtime_coordinator: ExecutionRuntimeCoordinator | None = None,
    ):
        """Initialize the workflow manager (only once)."""
        if not self._initialized:
            self.data_service = None
            self.relational_client = None
            self.connections_service = None
            self.api_client = None
            self.redis_client = None
            self.runtime_coordinator: ExecutionRuntimeCoordinator | None = None
            self._initialized = True
            self.workflow_service_url = settings.WORKFLOW_SERVICE_URL
        self.configure(
            data_service=data_service,
            relational_client=relational_client,
            connections_service=connections_service,
            api_client=api_client,
            redis_client=redis_client,
            runtime_coordinator=runtime_coordinator,
        )

    def configure(
        self,
        *,
        data_service: DataServiceClient | None = None,
        relational_client: RelationalDataServiceClient | None = None,
        connections_service: ConnectionsServiceClient | None = None,
        api_client: APIClient | None = None,
        redis_client: RedisManager | None = None,
        runtime_coordinator: ExecutionRuntimeCoordinator | None = None,
    ) -> None:
        """Inject concrete service dependencies into the singleton."""
        if data_service is not None:
            self.data_service = data_service
        if relational_client is not None:
            self.relational_client = relational_client
        if connections_service is not None:
            self.connections_service = connections_service
        if api_client is not None:
            self.api_client = api_client
        if redis_client is not None:
            self.redis_client = redis_client
        if runtime_coordinator is not None:
            self.runtime_coordinator = runtime_coordinator

    async def initialize(self, redis_client: RedisManager | None = None):
        """Ensure runtime-owned dependencies are attached before use."""
        if self.data_service is None:
            self.data_service = DataServiceClient()
        if self.relational_client is None:
            self.relational_client = RelationalDataServiceClient(
                base_url=settings.RELATIONAL_DATA_SERVICE_URL
            )
        if self.connections_service is None:
            self.connections_service = ConnectionsServiceClient()
        if self.api_client is None:
            # Initialize APIClient for Haystack pipeline calls
            self.api_client = APIClient(base_url=settings.WORKFLOW_SERVICE_URL)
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

        if self.redis_client is not None and self.runtime_coordinator is None:
            self.runtime_coordinator = ExecutionRuntimeCoordinator(
                self.redis_client,
                pipeline=settings.DENIED_CLAIMS_PIPELINE_SLUG,
                subject_type="org",
                key_builder=build_key_builder(
                    prefix=settings.EXECUTION_RUNTIME_REDIS_KEY_PREFIX
                ),
                ttl_s=settings.DENIED_CLAIMS_RUNTIME_TTL_SECONDS,
                fail_open=False,
            )

    async def cleanup(self):
        """Clean up resources."""
        if self.data_service:
            await self.data_service.close()
            self.data_service = None
        if self.relational_client:
            await self.relational_client.close()
            self.relational_client = None
        if self.connections_service:
            await self.connections_service.close()
            self.connections_service = None
        if self.api_client:
            await self.api_client.close()
            self.api_client = None
        # Redis is process-owned by startup and injected into this manager.
        self.redis_client = None
        self.runtime_coordinator = None

    async def _fetch_connections(self) -> list[dict[str, Any]]:
        """Fetch connections from organizations index using pagination."""
        return await OrganizationManager(
            self.data_service,
            relational_client=self.relational_client,
        ).list_candidate_connections()

    async def _get_connection_details(self, connection_id: str) -> dict:
        """Get connection details by searching the connections index."""
        return await OrganizationManager(
            self.data_service,
            relational_client=self.relational_client,
        ).get_connection_details(connection_id)

    async def get_connection_by_org_id(self, org_id: str) -> dict[str, Any] | None:
        """Fetch one organization and its connection details by organization ID."""
        return await OrganizationManager(
            self.data_service,
            relational_client=self.relational_client,
        ).get_connection_by_org_id(org_id)

    async def lookup_connection_by_org_id(self, org_id: str) -> dict[str, Any]:
        """Fetch one organization connection and return a precise lookup result."""
        return await OrganizationManager(
            self.data_service,
            relational_client=self.relational_client,
        ).lookup_connection_by_org_id(org_id)

    def _parse_datetime(self, datetime_str: str) -> datetime:
        """Parse datetime string from Elasticsearch responses."""
        return parse_datetime(datetime_str)

    def _frequency_skip_context(
        self,
        *,
        last_processed: datetime,
        frequency: str,
        now: datetime,
    ) -> tuple[bool, datetime | None, str | None]:
        """Return frequency skip decision, next eligible time, and policy label."""
        return frequency_skip_context(
            last_processed=last_processed,
            frequency=frequency,
            now=now,
        )

    async def _should_skip_due_to_frequency(
        self, last_processed_str: str, frequency: str, org_id: str | None = None
    ) -> bool:
        """Check if connection should be skipped based on frequency rules."""
        return await self._readiness().should_skip_due_to_frequency(
            last_processed_str,
            frequency,
            org_id,
        )

    async def _test_connection(self, org_id: str, connection_id: str) -> bool:
        """Test database connection."""
        return await self._readiness().test_connection(org_id, connection_id)

    async def _record_terminal_execution(
        self,
        *,
        org_id: str,
        step_name: str,
        step_uuid: str,
        status: ExecutionStatus,
        step_status: ExecutionStepStatus,
        component_name: str,
        component_description: str,
        error_type: str | None = None,
        error_message: str | None = None,
    ) -> None:
        """Create a lightweight terminal execution record for non-dispatched work."""
        try:
            context = ExecutionContext(
                organization_id=org_id,
                pipeline_name="denied_claims_remediation",
            )
            exec_recorder = ExecutionRecorder(
                data_client=self.data_service,
                relational_client=(
                    self.relational_client
                    if await use_relational_db() and self.relational_client
                    else None
                ),
                context=context,
            )
            await exec_recorder.start_execution(initial_status=status)
            error = None
            errors = None
            if error_type or error_message:
                error = {
                    "type": error_type or "ExecutionError",
                    "message": error_message or "",
                }
                errors = {
                    "count": 1,
                    "errored_steps": [step_uuid],
                }
            await exec_recorder.record_step(
                step_name=step_name,
                step_uuid=step_uuid,
                component_name=component_name,
                component_description=component_description,
                status=step_status,
                error=error,
            )
            await exec_recorder.end_execution(
                status=status,
                errors=errors,
            )
        except Exception as exc:  # noqa: BLE001
            logger.error(
                "[org_id:%s] Failed to record terminal execution with status %s: %s",
                org_id,
                status.value,
                exc,
            )

    async def evaluate_connection_readiness(
        self,
        connection: dict[str, Any],
        redis_client: RedisManager | None = None,
    ) -> ConnectionRunResult:
        """Return whether one connection is ready for denied-claims dispatch."""
        await self.initialize(redis_client=redis_client)
        return await self._readiness().evaluate_connection_readiness(connection)

    async def dispatch_ready_connection(
        self,
        connection: dict[str, Any],
        redis_client: RedisManager | None = None,
    ) -> ConnectionRunResult:
        """Dispatch one pre-validated denied-claims connection to workflow."""
        await self.initialize(redis_client=redis_client)

        connection_id = connection["connection_id"]
        org_id = connection["org_id"]
        is_notes = connection["is_notes"]

        gateway = DeniedClaimsWorkflowGateway(
            api_client=self.api_client,
            runtime_coordinator=self.runtime_coordinator,
            record_terminal_execution=self._record_terminal_execution,
        )
        dispatch_result = await gateway.dispatch_remediation(
            connection_id=connection_id,
            org_id=org_id,
            is_notes=is_notes,
        )

        if dispatch_result.accepted:
            execution_id = dispatch_result.execution_id
            runtime_record = None
            if execution_id is None and self.runtime_coordinator is not None:
                try:
                    runtime_record = await self.runtime_coordinator.get(org_id)
                except Exception:  # noqa: BLE001
                    runtime_record = None
            if runtime_record is not None:
                execution_id = runtime_record.execution_id
            logger.info(
                "[org_id:%s] Successfully triggered Haystack pipeline for "
                "connection: %s, execution_id=%s",
                org_id,
                connection_id,
                execution_id,
            )
            return ConnectionRunResult(outcome="success", execution_id=execution_id)

        logger.error(
            f"[org_id:{org_id}] Failed to trigger Haystack pipeline "
            f"for connection: {connection_id}"
        )
        return ConnectionRunResult(
            outcome="failed",
            reason="downstream_dispatch_failed",
        )

    async def _is_data_service_ready(self) -> bool:
        """Return True only when data service is ready to serve requests."""
        return await self._prerequisites().is_data_service_ready()

    async def _trigger_corpus_builds(self) -> None:
        """Trigger prerequisite corpus builds via the workflow service."""
        await self._prerequisites().trigger_corpus_builds()

    async def run_prerequisite_sweep(
        self,
        redis_client: RedisManager | None = None,
        phase_callback: Callable[[str], Awaitable[None]] | None = None,
    ) -> bool:
        """Run the prerequisite sweep used by queue-service enqueue operations."""
        await self.initialize(redis_client=redis_client)
        return await self._prerequisites().run_prerequisite_sweep(
            phase_callback=phase_callback,
        )

    async def list_candidate_orgs(
        self,
        redis_client: RedisManager | None = None,
    ) -> list[dict[str, Any]]:
        """Return the current candidate organizations using legacy selection logic."""
        await self.initialize(redis_client=redis_client)
        connections = await self._fetch_connections()
        logger.info(
            "Denied-claims candidate discovery returned %s organizations",
            len(connections),
        )
        return connections

    async def get_prerequisite_statuses(
        self,
        redis_client: RedisManager | None = None,
    ) -> dict[str, Any]:
        """Return executor-facing readiness details for prerequisite corpora."""
        await self.initialize(redis_client=redis_client)
        return await self._prerequisites().get_prerequisite_statuses()

    async def get_latest_denied_claims_execution_state(
        self,
        org_id: str,
        redis_client: RedisManager | None = None,
        execution_id: str | None = None,
    ) -> dict[str, Any] | None:
        """Return the latest denied-claims execution status for one org."""
        await self.initialize(redis_client=redis_client)
        pipeline_name = "denied_claims_remediation"
        filters: list[dict[str, Any]] = [
            {"term": {"organization_id.keyword": org_id}},
            {
                "term": {
                    "pipeline_name.keyword": pipeline_name,
                }
            },
        ]
        if execution_id:
            filters.append({"ids": {"values": [execution_id]}})
        try:
            if await use_relational_db():
                repository = RelationalExecutionRepository(self.relational_client)
                if execution_id:
                    source = await repository.get_execution(execution_id)
                else:
                    source = await repository.get_latest_execution_for_org_and_pipeline(
                        org_id,
                        pipeline_name,
                    )
                if source is not None and (
                    source.get("organization_id") != org_id
                    or source.get("pipeline_name") != pipeline_name
                ):
                    source = None
                hit = {"_id": source.get("id"), "_source": source} if source else None
            else:
                response = await self.data_service.search_docs(
                    EXECUTIONS_INDEX,
                    {
                        "query": {
                            "bool": {
                                "filter": filters,
                            }
                        },
                        "sort": [{"start_time": {"order": "desc"}}],
                        "size": 1,
                    },
                )
                hits = (response or {}).get("hits", {}).get("hits", [])
                hit = hits[0] if hits else None
        except Exception as exc:  # noqa: BLE001
            logger.warning(
                "[org_id:%s] Failed to read latest denied-claims execution: %s",
                org_id,
                exc,
            )
            return None

        if not hit:
            return None
        source = hit.get("_source", {}) or {}
        return {
            "execution_id": hit.get("_id"),
            "workflow_status": source.get("status"),
            "workflow_start_time": source.get("start_time"),
            "workflow_end_time": source.get("end_time"),
            "workflow_errors": source.get("errors"),
        }

    async def _notify_phase(
        self,
        phase_callback: Callable[[str], Awaitable[None]] | None,
        phase: str,
    ) -> None:
        """Invoke the optional sweep phase callback."""
        await self._prerequisites()._notify_phase(phase_callback, phase)

    async def _get_build_corpus_status(self) -> dict[str, Any]:
        """Return status for build_corpus prerequisite indices."""
        return await self._prerequisites().get_build_corpus_status()

    async def _get_icd10_fiscal_year_status(self, fiscal_year: str) -> dict[str, Any]:
        """Return status for one ICD-10 fiscal-year corpus."""
        return await self._prerequisites().get_icd10_fiscal_year_status(fiscal_year)

    async def _get_latest_metadata_doc(
        self,
        index: str,
        query: dict[str, Any],
    ) -> dict[str, Any] | None:
        """Return the most recent metadata document for one index query."""
        return await self._prerequisites()._get_latest_metadata_doc(index, query)

    async def _count_documents(
        self,
        index: str,
        query: dict[str, Any] | None = None,
    ) -> int:
        """Count documents for one index with an optional query clause."""
        return await self._prerequisites()._count_documents(index, query)

    async def _count_active_icd10_documents(
        self,
        index: str,
        fiscal_year: str,
    ) -> int:
        """Count active ICD-10 documents for one fiscal year and index."""
        return await self._prerequisites()._count_active_icd10_documents(
            index,
            fiscal_year,
        )

    async def _is_workflow_lock_active(self, lock_name: str) -> bool:
        """Return whether a workflow prerequisite lock is currently held."""
        return await self._prerequisites()._is_workflow_lock_active(lock_name)

    def _workflow_lock_key(self, lock_name: str) -> str:
        """Return the fully-qualified workflow lock key."""
        return self._prerequisites()._workflow_lock_key(lock_name)

    def _serialize_hit(self, hit: dict[str, Any] | None) -> dict[str, Any] | None:
        """Return a lightweight serializable hit payload for status responses."""
        return self._prerequisites()._serialize_hit(hit)

    def _prerequisites(self) -> DeniedClaimsPrerequisiteService:
        """Return a prerequisite service bound to current manager dependencies."""
        return DeniedClaimsPrerequisiteService(
            data_service=self.data_service,
            relational_client=self.relational_client,
            api_client=self.api_client,
            redis_client=self.redis_client,
        )

    def _readiness(self) -> DeniedClaimsReadinessService:
        """Return a readiness service bound to current manager dependencies."""
        return DeniedClaimsReadinessService(
            connections_service=self.connections_service,
            record_terminal_execution=self._record_terminal_execution,
        )


# Create singleton instance
workflow_manager = WorkflowManager()

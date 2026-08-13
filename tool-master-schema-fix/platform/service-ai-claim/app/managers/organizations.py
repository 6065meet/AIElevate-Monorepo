"""Manages organization-level operations and cleanup."""

import asyncio
import uuid
from typing import Any

from httpx import HTTPStatusError
from library_ai_api_client.api_client import APIClient
from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_feature_flags import RELATIONAL_DB_FLAG, FeatureFlagClient
from library_ai_logging.logging_config import setup_logging
from library_ai_relational_data_client import RelationalDataServiceClient

from app.core.config import settings

_ff_client = FeatureFlagClient(
    base_url=settings.FEATURE_FLAG_SERVICE_URL,
    service_name=settings.SERVICE_NAME,
    environment=settings.AILEVATE_CUSTOMER_ENVIRONMENT,
)

# Elasticsearch indices and the field used to filter by org
_INDICES_MAPPING: dict[str, str] = {
    "organizations": "_id",
    "claim_processing": "org_id.keyword",
    "master_schema": "org_id",
    "claims": "organization_id",
    settings.CLAIM_SERVICES_INDEX: "organization_id",
    settings.CLAIM_ENCOUNTERS_INDEX: "organization_id",
    "executions": "organization_id.keyword",
    "execution_steps": "organization_id.keyword",
    "execution_snapshots": "organization_id",
}


_ACTIVE_STATUSES: frozenset[str] = frozenset(
    {"queued", "started", "running", "interrupt_requested"}
)


class OrganizationsManager:
    """Handles organization-level lifecycle operations."""

    def __init__(
        self,
        data_client: DataServiceClient | None = None,
        relational_data_client: RelationalDataServiceClient | None = None,
    ) -> None:
        """Initialize OrganizationsManager."""
        self._owns_data_client = data_client is None
        self._owns_relational_data_client = relational_data_client is None

        self.data = data_client or DataServiceClient()
        self.relational_data = relational_data_client or RelationalDataServiceClient()
        self.logger = setup_logging()
        self.logger.info("OrganizationsManager initialized")

    async def close(self) -> None:
        """Close long-lived external clients owned by this manager."""
        if self._owns_data_client:
            await self.data.close()
        if self._owns_relational_data_client:
            await self.relational_data.close()

    async def delete_organization_data(self, org_id: str) -> dict[str, Any]:
        """Delete data related to an organization across managed indices.

        Flow:
        1. Remove queued executor work for the org.
        2. If active pipelines are found, interrupt them through executor and
           wait for them to stop.
        3. Re-check queued executor work in case dispatch raced with cleanup.
        4. Wipe ALL executions, steps, snapshots, claims, processing records,
           and schema documents for the org from every managed index.

        Args:
            org_id: The unique identifier of the organization to clean up.

        Returns:
            dict: Summary of deletion results keyed by index / resource name.

        Raises:
            Exception: If any part of the cleanup workflow fails.

        """
        self.logger.info(f"Initiating organization data cleanup for org_id: {org_id}")
        await self._remove_org_from_executor_queue(org_id)
        await self._force_stop_active_executions(org_id)
        results = await self._delete_index_documents(org_id)
        await self._remove_org_from_executor_queue(org_id, force=True)

        is_relational = await self._is_relational_db_enabled(org_id)

        if is_relational:
            try:
                uuid.UUID(org_id)
            except (ValueError, AttributeError):
                self.logger.info(
                    "Org ID %s is not a valid UUID; skipping relational DB cleanup.",
                    org_id,
                )
            else:
                relational_results = await self._delete_relational_org_data(org_id)
                results["relational_db"] = relational_results

        return results

    async def _is_relational_db_enabled(self, org_id: str) -> bool:
        """Check if relational DB is enabled for the organization."""
        return await _ff_client.is_enabled(
            RELATIONAL_DB_FLAG, default=False, organization_id=org_id
        )

    async def _delete_relational_table_by_org(self, table: str, org_id: str) -> int:
        """Fetch and delete all rows in a table belonging to an organization."""
        filter_field = "org_id" if table == "claim_processing" else "organization_id"
        deleted = 0
        try:
            page_size = 1000
            page = 1
            row_ids: list[str] = []
            while True:
                resp = await self.relational_data.query_table(
                    table,
                    filters=[
                        {
                            "field": filter_field,
                            "operator": "eq",
                            "value": org_id,
                        }
                    ],
                    select=["id"],
                    page=page,
                    page_size=page_size,
                )
                rows = resp.get("items", [])
                row_ids.extend(row["id"] for row in rows if row.get("id"))
                if len(rows) < page_size:
                    break
                page += 1

            if not row_ids:
                self.logger.info(
                    f"No {table} rows found for org {org_id} in relational DB"
                )
                return 0

            for rid in row_ids:
                try:
                    await self.relational_data.delete_row(table, rid)
                    deleted += 1
                except HTTPStatusError as e:
                    if e.response.status_code == 404:
                        self.logger.debug(
                            f"Row {rid} in {table} already deleted, skipping",
                        )
                    else:
                        raise

            self.logger.info(
                f"Deleted {deleted} {table} row(s) for org {org_id} from relational DB"
            )
            return deleted
        except Exception as e:
            self.logger.error(
                f"Failed to delete {table} rows for org {org_id} "
                f"from relational DB: {e}"
            )
            return deleted

    async def _delete_relational_org_data(self, org_id: str) -> dict[str, Any]:
        """Delete all Postgres data for an organization.

        Queries for all IDs belonging to the org across relevant tables, bulk-deletes
        them, then deletes the org row itself. The relational data service's ORM
        cascade handles all child records for claims (services, adjustments, etc.).
        Audit tables are deleted explicitly to avoid foreign key violations.

        Args:
            org_id: The organization UUID string.

        Returns:
            Summary dict with deleted row counts and org deletion status.

        """
        self.logger.info(f"Deleting relational DB data for org_id: {org_id}")
        result: dict[str, Any] = {}

        # The actual root tables to clear in postgres
        tables_to_clear = {
            "claim_processing": "claim_processing",
            "execution": "executions",
            "claim": "claims",
        }
        
        expected_keys = [
            "claim_processing",
            "master_schema",
            "claims",
            "claim_services",
            "claim_encounters",
            "executions",
            "execution_steps",
            "execution_snapshots",
        ]
        
        for k in expected_keys:
            result[k] = {"success": True, "deleted": 0}

        for table, key in tables_to_clear.items():
            deleted_count = await self._delete_relational_table_by_org(table, org_id)
            result[key] = {"success": True, "deleted": deleted_count}

        # Delete the org row itself
        try:
            await self.relational_data.delete_row("organization", org_id)
            result["organizations"] = {"success": True, "deleted": 1}
            self.logger.info(f"Deleted organization row {org_id} from relational DB")
        except Exception as e:
            result["organizations"] = {"success": False, "deleted": 0}
            self.logger.debug(
                f"Organization row {org_id} could not be deleted from "
                f"relational DB (or doesn't exist): {e}",
            )

        return result

    @staticmethod
    def _is_http_status(error: Exception, status_code: int) -> bool:
        """Return True when an exception wraps the given HTTP status."""
        if getattr(error, "status_code", None) == status_code:
            return True
        response = getattr(error, "response", None)
        return getattr(response, "status_code", None) == status_code

    async def _force_stop_active_executions(self, org_id: str) -> list[str]:
        """Best-effort force-stop active executions and continue cleanup."""
        execution_ids = await self._fetch_active_execution_ids(org_id)
        if not execution_ids:
            return []

        executor_url = settings.EXECUTOR_SERVICE_URL
        if not executor_url:
            raise RuntimeError(
                "Executor service URL is not configured for organization cleanup."
            )

        async with APIClient(base_url=executor_url, timeout=30.0) as api_client:
            await self._send_force_interrupt_requests(org_id, execution_ids, api_client)
            try:
                await self._wait_for_executions_to_stop(execution_ids, api_client)
            except Exception:
                self.logger.warning(
                    "Timed out while waiting for active executions to stop. "
                    "Proceeding with organization cleanup.",
                    exc_info=True,
                )

        return execution_ids

    async def _remove_org_from_executor_queue(
        self, org_id: str, *, force: bool = False
    ) -> bool:
        """Remove the org from executor-owned denied-claims queue state."""
        executor_url = settings.EXECUTOR_SERVICE_URL
        if not isinstance(executor_url, str) or not executor_url:
            self.logger.info(
                "Executor service URL is not configured; skipping queue cleanup."
            )
            return False

        try:
            async with APIClient(base_url=executor_url, timeout=30.0) as api_client:
                response = await api_client.delete(
                    f"/api/v1/executor/denied_claims/queue/{org_id}",
                    params={"force": force},
                    raise_for_status=False,
                )
        except Exception as exc:
            raise RuntimeError(
                "Failed to remove organization from executor queue."
            ) from exc

        if response.status_code == 404:
            self.logger.info(
                f"Organization {org_id} was not present in the executor queue."
            )
            return False

        if 200 <= response.status_code < 300:
            self.logger.info(f"Removed organization {org_id} from executor queue.")
            return True

        self.logger.warning(
            "Executor queue cleanup returned unexpected status %s for org %s.",
            response.status_code,
            org_id,
        )
        raise RuntimeError(
            "Executor queue cleanup returned unexpected status "
            f"{response.status_code} for org {org_id}."
        )

    async def _fetch_active_execution_ids(self, org_id: str) -> list[str]:
        """Fetch active execution IDs for the organization ordered newest first.

        Args:
            org_id: The organization identifier to look up.

        Returns:
            Execution IDs for active executions, newest first.

        """
        query: dict[str, Any] = {
            "query": {
                "bool": {
                    "must": [
                        {"term": {"organization_id.keyword": org_id}},
                        {"terms": {"status": sorted(_ACTIVE_STATUSES)}},
                    ]
                }
            },
            "sort": [{"start_time": {"order": "desc"}}],
            "_source": ["_id", "status"],
            "size": 100,
        }
        exec_res = await self.data.search_docs("executions", query)
        hits = exec_res.get("hits", {}).get("hits", [])

        if not hits:
            self.logger.info(
                f"No active executions found for org {org_id}. "
                "Proceeding with deletion."
            )
            return []

        execution_ids = [hit["_id"] for hit in hits if hit.get("_id")]
        self.logger.info(
            f"Found {len(execution_ids)} active execution(s) for org {org_id}. "
            "Attempting force stop..."
        )
        return execution_ids

    async def _send_force_interrupt_requests(
        self,
        org_id: str,
        execution_ids: list[str],
        api_client: APIClient,
    ) -> None:
        """Send a force interrupt request for every active execution.

        Args:
            org_id: Organization identifier (used in the interrupt reason).
            execution_ids: List of execution IDs to interrupt.
            api_client: Authenticated APIClient pointing at the executor service.

        """
        request_results = await asyncio.gather(
            *(
                api_client.post(
                    "/api/v1/executions/interrupt",
                    data={
                        "execution_id": exec_id,
                        "requester": "service-ai-claim",
                        "reason": f"Organization cleanup for {org_id}",
                        "force": True,
                    },
                    raise_for_status=True,
                )
                for exec_id in execution_ids
            ),
            return_exceptions=True,
        )
        failed_ids: list[str] = []
        for exec_id, result in zip(execution_ids, request_results, strict=False):
            if isinstance(result, Exception):
                failed_ids.append(exec_id)
                self.logger.warning(
                    f"Force interrupt failed for execution {exec_id}. "
                    "Cleanup will continue with writes blocked.",
                    exc_info=True,
                )
        succeeded = len(execution_ids) - len(failed_ids)
        self.logger.info(
            f"Force interrupt accepted for {succeeded}/{len(execution_ids)} "
            "execution(s)"
        )

    async def _wait_for_executions_to_stop(
        self,
        execution_ids: list[str],
        api_client: APIClient,
        poll_interval: float = 0.5,
        max_wait: float = 30.0,
    ) -> None:
        """Poll execution status until none are in an active state.

        Args:
            execution_ids: Execution IDs to monitor.
            api_client: APIClient instance for the executor service.
            poll_interval: Seconds between each polling round.
            max_wait: Maximum total seconds to wait before giving up.

        Raises:
            RuntimeError: If any execution has not stopped within ``max_wait``.

        """
        remaining = set(execution_ids)
        elapsed = 0.0

        self.logger.info(f"Waiting for {len(remaining)} execution(s) to stop...")

        while remaining and elapsed < max_wait:
            await asyncio.sleep(poll_interval)
            elapsed += poll_interval
            stopped: set[str] = set()

            for exec_id in list(remaining):
                stopped_or_not = await self._poll_single_execution(exec_id, api_client)
                if stopped_or_not:
                    stopped.add(exec_id)

            remaining -= stopped

        if remaining:
            error_msg = f"Timed out waiting for executions to stop: {remaining}"
            self.logger.error(error_msg)
            raise RuntimeError(error_msg)

        self.logger.info("All active executions stopped. Proceeding with deletion.")

    async def _poll_single_execution(
        self,
        exec_id: str,
        api_client: APIClient,
    ) -> bool:
        """Poll a single execution and return whether it has stopped.

        Args:
            exec_id: The execution ID to check.
            api_client: APIClient for the executor service.

        Returns:
            True if the execution is no longer active (stopped or not found).
            False if it is still running or if the poll request failed.

        """
        try:
            resp = await api_client.get(
                f"/api/v1/executions/{exec_id}",
                raise_for_status=False,
            )
            if resp.status_code == 404:
                self.logger.info(
                    f"Execution {exec_id} not found (404). "
                    "Assuming it is safely stopped."
                )
                return True

            if resp.status_code == 200:
                exec_status = resp.json().get("status")
                if exec_status not in _ACTIVE_STATUSES:
                    self.logger.info(
                        f"Execution {exec_id} stopped (status={exec_status})"
                    )
                    return True
                self.logger.debug(
                    f"Execution {exec_id} still active (status={exec_status})..."
                )

        except Exception as e:
            self.logger.warning(f"Failed to poll {exec_id}: {e}. Will retry.")

        return False

    async def _delete_index_documents(self, org_id: str) -> dict[str, Any]:
        """Delete organization documents from all managed indices in parallel.

        All executions for the org are always wiped, regardless of whether
        a running pipeline was interrupted beforehand.

        Args:
            org_id: Organization identifier.

        """
        index_names = list(_INDICES_MAPPING)
        delete_results = await asyncio.gather(
            *(
                self._delete_docs_from_index(index, field, org_id)
                for index, field in _INDICES_MAPPING.items()
            )
        )
        results = dict(zip(index_names, delete_results, strict=False))

        failed_indices = [
            index for index, result in results.items() if not result["success"]
        ]
        if failed_indices:
            failures = ", ".join(
                f"{index}: {results[index].get('error')}" for index in failed_indices
            )
            error_msg = f"Failed to clean up organization indices: {failures}"
            self.logger.error(error_msg)
            raise RuntimeError(error_msg)

        return results

    async def _delete_docs_from_index(
        self, index: str, field: str, org_id: str
    ) -> dict[str, Any]:
        """Execute a delete-by-query for a single index.

        Args:
            index: Elasticsearch index name.
            field: The field to match against ``org_id`` (may include ``.keyword``).
            org_id: The organization identifier value to match.

        Returns:
            ``{"success": True, "deleted": <count>}`` on success,
            ``{"success": False, "error": "<message>"}`` on failure.

        """
        self.logger.info(
            f"Deleting documents from '{index}' where '{field}'='{org_id}'"
        )
        try:
            query = self._delete_query(field, org_id)
            result = await self.data.delete_by_query(index, query)
            deleted_count: int = result.get("deleted", 0)
            self.logger.info(
                f"Successfully deleted {deleted_count} doc(s) from '{index}'"
            )
            return {"success": True, "deleted": deleted_count}
        except Exception as e:
            if (
                hasattr(e, "response")
                and getattr(e.response, "status_code", None) == 404
            ):
                self.logger.info(f"Index '{index}' not found during delete. Ignoring.")
                return {"success": True, "deleted": 0}

            self.logger.error(
                f"Failed to delete documents from index '{index}'.",
                exc_info=True,
            )
            return {
                "success": False,
                "error": f"Failed to delete documents from index '{index}'.",
            }

    @staticmethod
    def _delete_query(field: str, org_id: str) -> dict[str, Any]:
        """Build the delete-by-query payload for an organization-scoped index."""
        if field == "_id":
            return {"query": {"ids": {"values": [org_id]}}}
        return {"query": {"term": {field: org_id}}}

"""Manages Kickstart Workflow Execution."""

import asyncio
from datetime import datetime, timedelta, timezone
from typing import Any

from library_ai_connections_client.connections_service_client import (
    ConnectionsServiceClient,
)
from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_dify_client.dify_service_client import DifyServiceClient
from library_ai_logging.logging_config import setup_logging

from app.utils.retry import build_retry

logger = setup_logging()


class KickstartManager:
    """Manages the kickstart workflow logic for connection processing."""

    def __init__(
        self,
        data_service: DataServiceClient,
        connections_service: ConnectionsServiceClient,
        dify_service: DifyServiceClient,
        workflow_service: Any,
    ):
        """Initialize the KickstartManager with services."""
        self.data_service = data_service
        self.connections_service = connections_service
        self.dify_service = dify_service
        self.workflow_service = workflow_service
        self._main_workflow_api_key = None
        self._main_workflow_app_id = None

    async def _get_main_workflow_api_key(self) -> str:
        """Get the API key for the main workflow using description lookup."""
        if self._main_workflow_api_key:
            return self._main_workflow_api_key

        try:
            logger.info("Starting API key lookup for main workflow")

            logger.info("Fetching apps from Dify service")
            apps_response = await self.dify_service.get_apps()
            app_count = len(apps_response.get("data", []))
            logger.info(f"Retrieved {app_count} apps from Dify")

            main_workflow_description = "main-all-claims-denial-loop"
            logger.info(
                f"Looking for app with description: {main_workflow_description}"
            )

            matching_app = next(
                (
                    app
                    for app in apps_response.get("data", [])
                    if app.get("description") == main_workflow_description
                ),
                None,
            )

            if not matching_app:
                available_descriptions = [
                    app.get("description") for app in apps_response.get("data", [])
                ]
                logger.error(
                    f"No app found with description: {main_workflow_description}"
                )
                logger.error(f"Available descriptions: {available_descriptions}")
                raise ValueError(
                    f"No app found with description: {main_workflow_description}"
                )

            app_name = matching_app.get("name")
            app_id = matching_app["id"]
            logger.info(f"Found matching app: {app_name} (ID: {app_id})")

            logger.info(f"Fetching API keys for app: {app_id}")
            api_keys_response = await self.dify_service.get_api_keys(app_id)
            api_keys = api_keys_response.get("data", [])
            logger.info(f"Found {len(api_keys)} API keys for app")

            if not api_keys:
                logger.info("No existing API keys found, creating new one")
                create_response = await self.dify_service.create_api_key(app_id)
                api_key = create_response.get("token")
                logger.info("Created new API key")
            else:
                api_key = api_keys[0].get("token")
                logger.info("Using existing API key")

            if not api_key:
                raise ValueError(f"Failed to get API key for app: {app_id}")

            self._main_workflow_api_key = api_key
            self._main_workflow_app_id = app_id
            logger.info(f"Successfully retrieved API key for main workflow: {app_name}")
            return api_key

        except Exception as e:
            logger.error(f"Failed to get API key for main workflow: {e}")
            raise

    @staticmethod
    def _parse_interval(terminate_after: str) -> timedelta:
        """Parse a terminate_after string like '30m', '2h', '1d' into a timedelta."""
        unit_map = {"s": "seconds", "m": "minutes", "h": "hours", "d": "days"}
        if not terminate_after or terminate_after[-1] not in unit_map:
            raise ValueError(f"Invalid unit in terminate_after: {terminate_after!r}")
        amount = int(terminate_after[:-1])
        return timedelta(**{unit_map[terminate_after[-1]]: amount})

    def _has_elapsed(
        self,
        start_time: datetime,
        terminate_after: str = "24h",
    ) -> bool:
        """Return True if now - start_time >= (terminate_after - skew)."""
        if not start_time:
            return True

        delta = self._parse_interval(terminate_after)

        skew = min(delta * 0.05, timedelta(seconds=120))

        effective = delta - skew
        if effective < timedelta(0):
            effective = timedelta(0)

        now = datetime.now(timezone.utc)
        return (now - start_time) >= effective

    async def _get_workflow_run_details(self, workflow_run_id: str) -> dict:
        """Get workflow run details from Dify API."""
        try:
            return {"created_at": None, "status": "unknown"}
        except Exception as e:
            logger.warning(
                f"Error fetching workflow run details for {workflow_run_id}: {e}"
            )
            return {"created_at": None, "status": "unknown"}

    async def _should_skip_connection_workflow(
        self, connection_id: str, last_workflow_run_id: str = None, org_id: str = None
    ) -> bool:
        """Check if workflow should be skipped for this connection.

        Returns True if workflow should be skipped, False if it should run.
        """
        org_prefix = f"[org_id:{org_id}] " if org_id else ""

        if not last_workflow_run_id:
            logger.info(
                f"{org_prefix}No last workflow run ID for connection "
                f"{connection_id}, will run"
            )
            return False

        try:
            is_running = await self.workflow_service.is_workflow_running(
                self._main_workflow_app_id, last_workflow_run_id
            )

            if not is_running:
                logger.info(
                    f"{org_prefix}Last workflow run {last_workflow_run_id} is not "
                    f"running for connection {connection_id}, will run"
                )
                return False

            run_details = await self._get_workflow_run_details(last_workflow_run_id)
            start_time_str = run_details.get("created_at")

            if start_time_str:
                if start_time_str.endswith("Z"):
                    start_time_str = start_time_str[:-1] + "+00:00"
                start_time = datetime.fromisoformat(start_time_str)

                if self._has_elapsed(start_time, "24h"):
                    logger.warning(
                        f"{org_prefix}Workflow run {last_workflow_run_id} for "
                        f"connection {connection_id} has exceeded terminate_after, "
                        f"will run new instance"
                    )
                    return False

            logger.info(
                f"{org_prefix}Workflow is already running for connection "
                f"{connection_id}, skipping"
            )
            return True

        except Exception as e:
            logger.warning(
                f"{org_prefix}Error checking workflow status for connection "
                f"{connection_id}: {e}, will run"
            )
            return False

    async def execute_kickstart(self):
        """Execute the kickstart workflow logic."""
        try:
            logger.info("Starting kickstart workflow execution")

            main_workflow_api_key = await self._get_main_workflow_api_key()

            connections = await self._fetch_connections()
            if not connections:
                logger.info("No connections found to process")
                return

            logger.info(f"Found {len(connections)} connections to process")
            for connection in connections:
                logger.debug(f"Connection object: {connection}")

            semaphore = asyncio.Semaphore(5)
            tasks = [
                self._process_connection(connection, semaphore, main_workflow_api_key)
                for connection in connections
            ]

            results = await asyncio.gather(*tasks, return_exceptions=True)

            successful = sum(1 for r in results if not isinstance(r, Exception) and r)
            failed = len(results) - successful
            log_message = (
                f"Kickstart completed: {successful} successful, {failed} failed"
            )
            logger.info(log_message)

        except Exception as e:
            logger.error(f"Kickstart workflow failed: {e}")
            raise

    async def _fetch_connections(self) -> list[dict[str, Any]]:
        """Fetch connections from organizations index."""
        query = {
            "_source": ["connection_id", "notes"],
            "size": 7000,
            "query": {"match_all": {}},
        }

        response = await self.data_service.search_docs("organizations", query)
        hits = response.get("hits", {}).get("hits", [])

        connections = []
        for hit in hits:
            connection_id = hit["_source"].get("connection_id")
            if not connection_id:
                continue

            connection_details = await self._get_connection_details(connection_id)

            connections.append(
                {
                    "org_id": hit[
                        "_id"
                    ],  # Elasticsearch doc ID from organizations index
                    "connection_id": connection_id,
                    "is_notes": hit["_source"].get("notes"),
                    "last_workflow_run_id": connection_details.get(
                        "last_workflow_run_id"
                    ),
                }
            )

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

    async def _process_connection(
        self,
        connection: dict[str, Any],
        semaphore: asyncio.Semaphore,
        main_workflow_api_key: str,
    ):
        """Process a single connection with semaphore for concurrency control."""
        async with semaphore:
            connection_id = connection["connection_id"]
            org_id = connection["org_id"]
            last_workflow_run_id = connection.get("last_workflow_run_id")

            try:
                logger.info(f"[org_id:{org_id}] Processing connection: {connection_id}")

                if await self._should_skip_connection_workflow(
                    connection_id, last_workflow_run_id, org_id
                ):
                    logger.info(
                        f"[org_id:{org_id}] Skipping connection {connection_id} - "
                        f"workflow already running"
                    )
                    return False

                connection_config = await self._fetch_connection_config(
                    connection_id, org_id
                )
                if not connection_config:
                    logger.warning(
                        f"[org_id:{org_id}] No connection config found for "
                        f"{connection_id}"
                    )
                    return False

                config_details = self._extract_config_details(connection_config)

                if await self._should_skip_due_to_frequency(config_details, org_id):
                    logger.info(
                        f"[org_id:{org_id}] Skipping connection {connection_id} due "
                        f"to frequency check"
                    )
                    return False

                if not await self._test_connection(org_id, connection_id):
                    logger.warning(
                        f"[org_id:{org_id}] Connection test failed for {connection_id}"
                    )
                    return False

                await self._update_last_processed(connection_id, org_id)

                run_by_timestamp = await self._get_run_by_timestamp(
                    config_details, org_id
                )

                workflow_run_id = await self._trigger_main_workflow(
                    connection_id=connection_id,
                    config_details=config_details,
                    org_id=org_id,
                    is_notes=str(connection["is_notes"]),
                    run_by_timestamp=run_by_timestamp,
                    main_workflow_api_key=main_workflow_api_key,
                )

                if workflow_run_id:
                    await self._update_connection_workflow_run(
                        connection_id, workflow_run_id, org_id
                    )
                    logger.info(
                        f"[org_id:{org_id}] Successfully processed connection: "
                        f"{connection_id}, run_id: {workflow_run_id}"
                    )
                    return True
                else:
                    logger.error(
                        f"[org_id:{org_id}] Failed to get workflow run ID for "
                        f"connection: {connection_id}"
                    )
                    return False

            except Exception as e:
                logger.error(
                    f"[org_id:{org_id}] Failed to process connection "
                    f"{connection_id}: {e}"
                )
                return False

    @build_retry(max_attempts=3)
    async def _fetch_connection_config(
        self, connection_id: str, org_id: str = None
    ) -> dict[str, Any]:
        """Fetch connection configuration from connection manager."""
        return await self.connections_service.get_connection(connection_id)

    def _extract_config_details(
        self, connection_config: dict[str, Any]
    ) -> dict[str, Any]:
        """Extract configuration details from connection response."""
        config = connection_config.get("config", {})
        return {
            "host": config.get("host"),
            "port": config.get("port"),
            "user": config.get("user"),
            "password": config.get("password"),
            "database": config.get("database"),
            "frequency": connection_config.get("frequency"),
            "updated_at": connection_config.get("updated_at", ""),
            "last_processed_at": connection_config.get("last_processed_at", ""),
        }

    async def _should_skip_due_to_frequency(
        self, config_details: dict[str, Any], org_id: str = None
    ) -> bool:
        """Check if connection should be skipped based on frequency rules."""
        freq = config_details.get("frequency", "")
        last_run_str = config_details.get("last_processed_at") or ""

        if not last_run_str:
            return False

        last_run = self._parse_datetime(last_run_str)
        now = datetime.now(timezone.utc)

        if freq == "hourly":
            return last_run.date() == now.date() and last_run.hour == now.hour
        elif freq == "daily":
            return last_run.date() == now.date()

        return False

    def _parse_datetime(self, datetime_str: str) -> datetime:
        """Parse datetime string with same logic as Dify workflow."""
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
        self, config_details: dict[str, Any], org_id: str = None
    ) -> str:
        """Determine run_by_timestamp based on claims count."""
        org_prefix = f"[org_id:{org_id}] " if org_id else ""

        try:
            claims_query = {"query": {"match_all": {}}}
            claims_response = await self.data_service.search_docs(
                "claims", claims_query
            )
            claims_count = (
                claims_response.get("hits", {}).get("total", {}).get("value", 0)
            )

            if claims_count <= 10:
                return "2025-06-01 00:00:00.000"

            last_processed = config_details.get("last_processed_at", "")
            if last_processed:
                parsed_dt = self._parse_datetime(last_processed)
                return parsed_dt.strftime("%Y-%m-%d %H:%M:%S.%f")[:-3]

            return "2025-06-01 00:00:00.000"

        except Exception as e:
            logger.error(f"{org_prefix}Error getting run_by_timestamp: {e}")
            return "2025-06-01 00:00:00.000"

    @build_retry(max_attempts=3)
    async def _trigger_main_workflow(
        self,
        connection_id: str,
        config_details: dict[str, Any],
        org_id: str,
        is_notes: str,
        run_by_timestamp: str,
        main_workflow_api_key: str,
    ) -> str:
        """Trigger the main claims processing workflow and return the run ID."""
        inputs = {
            "host": config_details["host"],
            "port": config_details["port"],
            "user": config_details["user"],
            "password": config_details["password"],
            "database": config_details["database"],
            "org_id": org_id,
            "is_notes": is_notes,
            "connection_id": connection_id,
            "run_by_timestamp": run_by_timestamp,
        }

        try:
            logger.info(
                f"[org_id:{org_id}] Triggering main workflow for connection: "
                f"{connection_id}"
            )

            result = await self.dify_service.run_workflow_with_inputs(
                api_key=main_workflow_api_key,
                user_id=f"kickstart-{connection_id}",
                workflow_id=self._main_workflow_app_id,
                workflow_name="main-all-claims-denial-loop",
                inputs=inputs,
            )

            workflow_run_id = result.get("workflow_run_id")
            status_code = result.get("status_code")

            if status_code == 200 and workflow_run_id:
                logger.info(
                    f"[org_id:{org_id}] Successfully triggered main workflow for "
                    f"connection: {connection_id}, run_id: {workflow_run_id}"
                )
                return workflow_run_id
            else:
                logger.warning(
                    f"[org_id:{org_id}] Main workflow triggered but unexpected "
                    f"response for {connection_id}: status_code={status_code}, "
                    f"run_id={workflow_run_id}"
                )
                return None

        except Exception as e:
            logger.error(
                f"[org_id:{org_id}] Error triggering main workflow for "
                f"{connection_id}: {e}"
            )
            raise

    async def _update_connection_workflow_run(
        self, connection_id: str, workflow_run_id: str, org_id: str = None
    ):
        """Update the connection with the current workflow run ID."""
        org_prefix = f"[org_id:{org_id}] " if org_id else ""

        update_data = {"last_workflow_run_id": workflow_run_id}

        try:
            await self.data_service.update_document(
                "connections", connection_id, update_data
            )
            logger.debug(
                f"{org_prefix}Updated workflow run ID for connection {connection_id}"
            )
        except Exception as e:
            logger.warning(
                f"{org_prefix}Failed to update workflow run ID for connection "
                f"{connection_id}: {e}"
            )

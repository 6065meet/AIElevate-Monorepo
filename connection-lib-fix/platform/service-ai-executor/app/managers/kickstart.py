# app/managers/kickstart.py
"""Manages Kickstart Workflow Execution."""

import asyncio
import json
from datetime import datetime, timezone
from typing import List, Dict, Any

from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_connections_client.connections_service_client import ConnectionsServiceClient
from library_ai_dify_client.dify_service_client import DifyServiceClient
from library_ai_logging.logging_config import setup_logging

from app.utils.retry import build_retry

logger = setup_logging("service-ai-executor")


class KickstartManager:
    """Manages the kickstart workflow logic for connection processing."""

    def __init__(
        self,
        data_service: DataServiceClient,
        connections_service: ConnectionsServiceClient,
        dify_service: DifyServiceClient,
    ):
        """Initialize the KickstartManager with services."""
        self.data_service = data_service
        self.connections_service = connections_service
        self.dify_service = dify_service
        self._main_workflow_api_key = None

    async def _get_main_workflow_api_key(self) -> str:
        """Get the API key for the main workflow using description lookup."""
        if self._main_workflow_api_key:
            return self._main_workflow_api_key

        try:
            logger.info("Starting API key lookup for main workflow")
            
            # Get all apps from Dify
            logger.info(f"Fetching apps from Dify service")
            apps_response = await self.dify_service.get_apps()
            logger.info(f"Retrieved {len(apps_response.get('data', []))} apps from Dify")
            
            # Find the main workflow app by description
            # Using the same pattern as the workflow service
            main_workflow_description = "main-all-claims-denial-loop"
            logger.info(f"Looking for app with description: {main_workflow_description}")
            
            matching_app = next(
                (
                    app
                    for app in apps_response.get("data", [])
                    if app.get("description") == main_workflow_description
                ),
                None,
            )
            
            if not matching_app:
                available_descriptions = [app.get('description') for app in apps_response.get('data', [])]
                logger.error(f"No app found with description: {main_workflow_description}")
                logger.error(f"Available descriptions: {available_descriptions}")
                raise ValueError(f"No app found with description: {main_workflow_description}")

            logger.info(f"Found matching app: {matching_app.get('name')} (ID: {matching_app['id']})")

            # Get API keys for the app
            logger.info(f"Fetching API keys for app: {matching_app['id']}")
            api_keys_response = await self.dify_service.get_api_keys(matching_app["id"])
            api_keys = api_keys_response.get("data", [])
            logger.info(f"Found {len(api_keys)} API keys for app")

            if not api_keys:
                # Create new API key if none exist
                logger.info("No existing API keys found, creating new one")
                create_response = await self.dify_service.create_api_key(matching_app["id"])
                api_key = create_response.get("token")
                logger.info("Created new API key")
            else:
                # Use first existing API key
                api_key = api_keys[0].get("token")
                logger.info("Using existing API key")

            if not api_key:
                raise ValueError(f"Failed to get API key for app: {matching_app['id']}")

            self._main_workflow_api_key = api_key
            logger.info(f"Successfully retrieved API key for main workflow: {matching_app['name']}")
            return api_key

        except Exception as e:
            logger.error(f"Failed to get API key for main workflow: {e}")
            raise

    async def _deactivate_old_kickstart_workflow(self):
        """Deactivate the old nextgen-kickstart Dify workflow."""
        try:
            # Search for the old kickstart workflow
            query = {
                "query": {
                    "term": {
                        "app_name.keyword": {
                            "value": "main-nextgen-kickstart"
                        }
                    }
                }
            }
            
            response = await self.data_service.search_docs("workflows", query)
            workflows = response.get("hits", {}).get("hits", [])
            
            for workflow in workflows:
                doc_id = workflow["_id"]
                workflow_data = workflow["_source"]
                
                if workflow_data.get("active", False):
                    logger.info(f"Deactivating old kickstart workflow: {doc_id}")
                    # Deactivate the workflow
                    update_data = {"active": False}
                    await self.data_service.update_document("workflows", doc_id, update_data)
                    logger.info(f"Successfully deactivated old kickstart workflow: {doc_id}")
                    
        except Exception as e:
            logger.warning(f"Failed to deactivate old kickstart workflow: {e}")

    async def execute_kickstart(self):
        """Execute the kickstart workflow logic."""
        try:
            logger.info("Starting kickstart workflow execution")
            
            # Deactivate the old Dify workflow first
            await self._deactivate_old_kickstart_workflow()
            
            # Step 1: Get main workflow API key
            main_workflow_api_key = await self._get_main_workflow_api_key()
            
            # Step 2: Fetch connections from organizations index
            connections = await self._fetch_connections()
            if not connections:
                logger.info("No connections found to process")
                return

            logger.info(f"Found {len(connections)} connections to process")

            # Step 3: Process connections in parallel (max 5)
            semaphore = asyncio.Semaphore(5)
            tasks = [
                self._process_connection(connection, semaphore, main_workflow_api_key)
                for connection in connections
            ]
            
            results = await asyncio.gather(*tasks, return_exceptions=True)
            
            # Log summary
            successful = sum(1 for r in results if not isinstance(r, Exception) and r)
            failed = len(results) - successful
            logger.info(f"Kickstart completed: {successful} successful, {failed} failed")

        except Exception as e:
            logger.error(f"Kickstart workflow failed: {e}")
            raise

    async def _fetch_connections(self) -> List[Dict[str, Any]]:
        """Fetch connections from organizations index."""
        query = {
            "_source": ["connection_id", "notes"],
            "size": 50,
            "query": {"match_all": {}}
        }
        
        response = await self.data_service.search_docs("organizations", query)
        hits = response.get("hits", {}).get("hits", [])
        
        connections = []
        for hit in hits:
            connections.append({
                "doc_id": hit["_id"],
                "connection_id": hit["_source"].get("connection_id"),
                "is_notes": hit["_source"].get("notes")
            })
        
        return connections

    async def _process_connection(self, connection: Dict[str, Any], semaphore: asyncio.Semaphore, main_workflow_api_key: str):
        """Process a single connection with semaphore for concurrency control."""
        async with semaphore:
            connection_id = connection["connection_id"]
            doc_id = connection["doc_id"]
            
            try:
                logger.info(f"Processing connection: {connection_id}")
                
                # Step 1: Fetch connection config
                connection_config = await self._fetch_connection_config(connection_id)
                if not connection_config:
                    return False

                # Step 2: Extract config details
                config_details = self._extract_config_details(connection_config)
                
                # Step 3: Frequency check
                if await self._should_skip_due_to_frequency(config_details):
                    logger.info(f"Skipping connection {connection_id} due to frequency check")
                    return False

                # Step 4: Test connection
                if not await self._test_connection(connection["doc_id"], connection_id):
                    logger.warning(f"Connection test failed for {connection_id}")
                    return False

                # Step 5: Update last processed timestamp
                await self._update_last_processed(connection_id)

                # Step 6: Check claims count and get run timestamp
                run_by_timestamp = await self._get_run_by_timestamp(config_details)

                # Step 7: Trigger main workflow
                await self._trigger_main_workflow(
                    connection_id=connection_id,
                    config_details=config_details,
                    org_id=doc_id,
                    is_notes=str(connection["is_notes"]),
                    run_by_timestamp=run_by_timestamp,
                    main_workflow_api_key=main_workflow_api_key
                )

                logger.info(f"Successfully processed connection: {connection_id}")
                return True

            except Exception as e:
                logger.error(f"Failed to process connection {connection_id}: {e}")
                return False

    @build_retry(max_attempts=3)
    async def _fetch_connection_config(self, connection_id: str) -> Dict[str, Any]:
        """Fetch connection configuration from connection manager."""
        return await self.connections_service.get_connection(connection_id)

    def _extract_config_details(self, connection_config: Dict[str, Any]) -> Dict[str, Any]:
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
            "last_processed_at": connection_config.get("last_processed_at", "")
        }

    async def _should_skip_due_to_frequency(self, config_details: Dict[str, Any]) -> bool:
        """Check if connection should be skipped based on frequency rules."""
        freq = config_details.get("frequency", "")
        last_run_str = config_details.get("last_processed_at") or ""

        if not last_run_str:
            return False

        # Parse datetime (same logic as Dify workflow)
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

        if 'T' in datetime_str:
            if '+' in datetime_str: 
                datetime_str = datetime_str.split('+')[0]
            if datetime_str.endswith('Z'): 
                datetime_str = datetime_str[:-1]
            if '.' in datetime_str:
                date_part, ms = datetime_str.split('.')
                ms = ms[:6].ljust(6, '0')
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
            response = await self.connections_service.test_connection(org_id, connection_id)
            
            # The connection test returns a response with 'success': True for successful tests
            # Example response: 
            # {'success': True, 'message': 'SQL connection successful and claims data verified', ...}
            if response.get("success") is True:
                logger.info(f"Connection test successful for {connection_id}: {response.get('message')}")
                return True
            else:
                logger.warning(f"Connection test failed for {connection_id}: {response}")
                return False
        except Exception as e:
            logger.error(f"Connection test failed for {connection_id}: {e}")
            return False

    @build_retry(max_attempts=3)
    async def _update_last_processed(self, connection_id: str):
        """Update last_processed_at timestamp for connection."""
        current_time = datetime.now(timezone.utc).isoformat().replace('+00:00', 'Z')
        
        update_data = {
            "last_processed_at": current_time
        }
        
        await self.data_service.update_document("connections", connection_id, update_data)

    async def _get_run_by_timestamp(self, config_details: Dict[str, Any]) -> str:
        """Determine run_by_timestamp based on claims count."""
        try:
            # Check claims count
            claims_query = {"query": {"match_all": {}}}
            claims_response = await self.data_service.search_docs("claims", claims_query)
            claims_count = claims_response.get("hits", {}).get("total", {}).get("value", 0)

            # If <= 10 claims, use default timestamp
            if claims_count <= 10:
                return "2025-06-01 00:00:00.000"

            # Otherwise, use last_processed_at formatted
            last_processed = config_details.get("last_processed_at", "")
            if last_processed:
                parsed_dt = self._parse_datetime(last_processed)
                return parsed_dt.strftime("%Y-%m-%d %H:%M:%S.%f")[:-3]
            
            return "2025-06-01 00:00:00.000"

        except Exception as e:
            logger.error(f"Error getting run_by_timestamp: {e}")
            return "2025-06-01 00:00:00.000"

    # In app/managers/kickstart.py, update the _trigger_main_workflow method:

    @build_retry(max_attempts=3)
    async def _trigger_main_workflow(
        self,
        connection_id: str,
        config_details: Dict[str, Any],
        org_id: str,
        is_notes: str,
        run_by_timestamp: str,
        main_workflow_api_key: str
    ):
        """Trigger the main claims processing workflow."""
        inputs = {
            "host": config_details["host"],
            "port": config_details["port"],
            "user": config_details["user"],
            "password": config_details["password"],
            "database": config_details["database"],
            "org_id": org_id,
            "is_notes": is_notes,
            "connection_id": connection_id,
            "run_by_timestamp": run_by_timestamp
        }

        payload = {
            "inputs": inputs,
            "response_mode": "streaming",
            "user": f"kickstart-{connection_id}"
        }

        # Use the correct versioned endpoint for Dify public API
        from app.core.config import settings
        import httpx
        import json

        headers = {
            "Authorization": f"Bearer {main_workflow_api_key}",
            "Content-Type": "application/json",
        }

        public_api_url = f"{settings.DIFY_URL}/v1/workflows/run"
        logger.info(f"Calling Dify public API: {public_api_url}")

        try:
            async with httpx.AsyncClient() as client:
                response = await client.post(
                    public_api_url,
                    json=payload,
                    headers=headers,
                    timeout=30.0
                )

                if response.status_code == 200:
                    # Try to parse the response to get workflow_run_id
                    try:
                        response_data = response.json()
                        workflow_run_id = response_data.get("workflow_run_id")
                        if workflow_run_id:
                            logger.info(f"Successfully triggered main workflow for connection: {connection_id}, run_id: {workflow_run_id}")
                        else:
                            logger.info(f"Successfully triggered main workflow for connection: {connection_id}")
                    except:
                        logger.info(f"Successfully triggered main workflow for connection: {connection_id}")
                else:
                    logger.error(f"Failed to trigger main workflow for {connection_id}: {response.status_code} - {response.text}")
                    response.raise_for_status()

        except Exception as e:
            logger.error(f"Error triggering main workflow for {connection_id}: {e}")
            raise
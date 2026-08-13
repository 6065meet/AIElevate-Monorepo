"""Service for interacting with the Workflow API."""

import traceback

import httpx
from library_ai_api_client.api_client import APIClient
from library_ai_logging.logging_config import setup_logging

from app.core.config import settings

logger = setup_logging("service-ai-executor")


class WorkflowService:
    """Service for interacting with the Workflow API."""

    def __init__(self):
        """Initialize the Workflow API client."""
        self.client = APIClient(base_url=f"{settings.DIFY_MANAGER_SERVICE_URL}/api/v1")

    async def import_workflow(self, body: dict) -> dict:
        """Import a workflow and return the created workflow document."""
        try:
            logger.debug(f"Importing workflow with body: {body}")
            response = await self.client.post("workflow-config", data=body)
            data = response.json()
            logger.info(f"Successfully imported workflow: {data.get('app_id')}")
            return data
        except Exception as e:
            logger.error(
                f"WorkflowService.import_workflow failed:\
                    {e}\nTraceback:\n{traceback.format_exc()}"
            )
            raise

    async def toggle_workflow_status(self, document_id: str, is_active: bool) -> dict:
        """Toggle a workflow's active status by document ID."""
        try:
            path = f"workflow-config/{document_id}/status/{str(is_active).lower()}"
            logger.debug(f"Toggling workflow status via: {path}")
            response = await self.client.put(path, data={})
            data = response.json()
            logger.info(
                f"Workflow {document_id} status updated to active={data.get('active')}"
            )
            return data
        except Exception as e:
            logger.error(
                f"WorkflowService.toggle_workflow_status failed:\
                    {e}\nTraceback:\n{traceback.format_exc()}"
            )
            raise

    async def get_workflow(self, doc_id: str) -> dict:
        """Fetch a single workflow by its document ID."""
        try:
            path = f"workflow-config/{doc_id}"
            logger.debug(f"Fetching workflow via: {path}")
            response = await self.client.get(path)
            data = response.json()
            logger.info(f"Fetched workflow {doc_id}")
            return data
        except Exception as e:
            logger.error(
                f"WorkflowService.get_workflow failed:\
                    {e}\nTraceback:\n{traceback.format_exc()}"
            )
            raise

    async def get_all_workflows(self, size: int = 10) -> dict:
        """Fetch all workflows, limited by 'size'."""
        try:
            path = f"workflow-config?size={size}"
            logger.debug(f"Listing workflows via: {path}")
            response = await self.client.get(path)
            data = response.json()
            logger.info(f"Retrieved {len(data.get('workflows', []))} workflows")
            return data
        except Exception as e:
            logger.error(
                f"WorkflowService.get_all_workflows failed:\
                    {e}\nTraceback:\n{traceback.format_exc()}"
            )
            raise

    async def is_workflow_running(self, doc_id: str, last_run_id: str) -> bool:
        """Return True if the workflow is currently running, else False."""
        try:
            path = f"workflow-config/{doc_id}/run/{last_run_id}"
            logger.debug(f"Checking running state via: {path}")
            response = await self.client.get(path)
            data = response.json()
            is_running = bool(data.get("is_running", False))
            logger.info(f"Workflow {doc_id} running: {is_running}")
            return is_running
        except httpx.ConnectError as e:
            logger.warning(
                "Workflow service connection error: "
                + str(e)
                + ", assuming not running"
            )
            return False
        except Exception as e:
            logger.error(
                f"WorkflowService.is_workflow_running failed:\
                    {e}\nTraceback:\n{traceback.format_exc()}"
            )
            raise

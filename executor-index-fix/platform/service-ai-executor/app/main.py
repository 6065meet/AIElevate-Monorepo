"""Service for interacting with the Dify API."""

import asyncio

import httpx
from library_ai_connections_client.connections_service_client import (
    ConnectionsServiceClient,
)
from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_dify_client.dify_service_client import DifyServiceClient
from library_ai_logging.logging_config import setup_logging

from app.core.config import settings
from app.managers.execution import WorkflowExecutor
from app.managers.kickstart import KickstartManager
from app.managers.retrieval import WorkflowRetriever
from app.services.dify_workflow import DifyWorkflowService

logger = setup_logging()


async def main():
    """Entry Point to Grab and Execute Workflows."""
    data_service = None
    dify_service = None
    connections_service = None

    try:
        logger.info("Starting workflow execution")

        data_service = DataServiceClient()
        connections_service = ConnectionsServiceClient()
        dify_service = DifyServiceClient()
        workflow_service = DifyWorkflowService()
        retriever = WorkflowRetriever(data_service)

        executor = WorkflowExecutor(data_service, dify_service, workflow_service)

        # Run kickstart workflow FIRST (to match test expectations)
        logger.info("Starting kickstart workflow execution")
        kickstart_manager = KickstartManager(
            data_service=data_service,
            connections_service=connections_service,
            dify_service=dify_service,
            workflow_service=workflow_service,
        )
        await kickstart_manager.execute_kickstart()
        logger.info("Kickstart workflow execution completed")

        # Then run regular workflows
        workflows = await retriever.grab_due_workflows()
        if not workflows:
            logger.info("No regular workflows to execute.")
            return

        await executor.execute_workflows(workflows)

        async with httpx.AsyncClient() as client:
            await client.post(
                f"{settings.WORKFLOW_SERVICE_URL}/workflows/compute/writeoff_ratio"
            )

    except Exception as e:
        logger.error(f"Fatal error in main execution: {e}")
        raise  # Re-raise the exception to match test expectations

    finally:
        if dify_service:
            await dify_service.close()
        if data_service:
            await data_service.close()
        if connections_service:
            await connections_service.close()


if __name__ == "__main__":
    asyncio.run(main())

"""Service for interacting with the Dify API."""

import asyncio

from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_dify_client.dify_service_client import DifyServiceClient
from library_ai_connections_client.connections_service_client import ConnectionsServiceClient
from library_ai_logging.logging_config import setup_logging

from app.core.config import settings
from app.managers.execution import WorkflowExecutor
from app.managers.retrieval import WorkflowRetriever
from app.managers.kickstart import KickstartManager
from app.services.workflow import WorkflowService

logger = setup_logging("service-ai-executor")


async def main():
    """Entry Point to Grab and Execute Workflows."""
    data_service = None
    dify_service = None
    connections_service = None
    
    try:
        logger.info("Starting workflow execution")

        # Initialize services
        data_service = DataServiceClient(
            base_url=settings.DATA_URL, service_name="service-ai-executor"
        )
        dify_service = DifyServiceClient(service_name="service-ai-executor")
        connections_service = ConnectionsServiceClient(
            base_url=settings.CONNECTIONS_URL, service_name="service-ai-executor"
        )
        workflow_service = WorkflowService()
        retriever = WorkflowRetriever(data_service)

        executor = WorkflowExecutor(data_service, dify_service, workflow_service)

        # Run regular workflows
        workflows = await retriever.grab_due_workflows()
        if workflows:
            logger.info(f"Executing {len(workflows)} regular workflows")
            await executor.execute_workflows(workflows)
            logger.info("Regular workflow execution completed")
        else:
            logger.info("No regular workflows to execute.")

        logger.info("Workflow execution completed successfully")

        # Run kickstart workflow 
        logger.info("Starting kickstart workflow execution")
        kickstart_manager = KickstartManager(
            data_service=data_service,
            connections_service=connections_service,
            dify_service=dify_service
        )
        await kickstart_manager.execute_kickstart()
        logger.info("Kickstart workflow execution completed")

    except Exception as e:
        logger.error(f"Fatal error in main execution: {e}")
        raise

    finally:
        # Clean up resources
        if dify_service:
            await dify_service.close()
        if data_service:
            await data_service.close()
        if connections_service:
            await connections_service.close()


if __name__ == "__main__":
    asyncio.run(main())
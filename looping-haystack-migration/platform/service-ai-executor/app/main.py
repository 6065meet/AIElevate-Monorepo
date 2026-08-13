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
logger.info("Service configuration settings loaded", metadata=settings.model_dump())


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
        
        """ MD - Written: 12/11/25
        This is responsible for the execution of workflows. Since this has been an
        iterative design process for quite some time, not all of the information
        necessary to understand the flow is evident in the code here, so this
        comment will attempt to clarify the process.
        
        ALL Dify DSL workflows are kept in the workflows index in Elasticsearch.
        Only workflows that are intended to be executed by this flow have the 
        'active' field. As of the time of writing, the only flows that are actually
        executed by the "Grab Due Workflows" portion of the process are for KPI.
        
        There exist Dify DSL workflows in the index that ARE NOT intended to be
        executed by this process. They are intended only to be called by other
        dify workflows as a part of the claims processing pipeline.
        
        The Kickstart Manager is responsible for starting the claims processing
        pipeline and holds special logic for ensuring that there aren't overlapping
        workflows, that workflows are executed per connection (not organization),
        and that they are run simultaneously.
        
        Also at the time of this writing, the haystack workflow-service isn't 
        fully implemented, but there were requirements for testing the 
        KPI Write-Off Ratio workflow pipeline, so a third and final type of 
        execution exists in this method: the one that ONLY executes that specific
        flow. There is a refactor for the executor service in the near future that
        will create a more robust implementation for the logic for KPI workflows
        and others.
        
        """
        

        # Run kickstart workflow FIRST (to match test expectations)
        # This will start the Claims Processing Pipeline for all connections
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
        # This only pertains to KPI workflows.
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

"""Service for interacting with the Dify API."""

import asyncio

from library_ai_logging.logging_config import setup_logging

from app.managers.execution import WorkflowExecutor
from app.managers.retrieval import WorkflowRetriever
from app.services.data import DataService
from app.services.dify import DifyService
from app.services.workflow import WorkflowService

logger = setup_logging("service-ai-executor")


async def main():
    """Entry Point to Grab and Execute Workflows."""
    try:
        logger.info("Starting workflow execution")

        data_service = DataService()
        dify_service = DifyService()
        workflow_service = WorkflowService()
        retriever = WorkflowRetriever(data_service)

        executor = WorkflowExecutor(data_service, dify_service, workflow_service)

        workflows = await retriever.grab_due_workflows()
        if not workflows:
            logger.info("No workflows to execute.")
            return

        await executor.execute_workflows(workflows)

    except Exception as e:
        logger.error(f"Fatal error in main execution: {e}")

    finally:
        await dify_service.close()


if __name__ == "__main__":
    asyncio.run(main())

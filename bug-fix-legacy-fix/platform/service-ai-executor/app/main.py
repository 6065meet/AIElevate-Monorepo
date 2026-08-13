"""Main entry point for workflow execution."""

import asyncio

from library_ai_logging.logging_config import setup_logging

from app.managers.workflow_manager import workflow_manager

logger = setup_logging(__name__)
logger.info("Service configuration settings loaded")


async def main():
    """Entry Point to Execute Workflows."""
    try:
        logger.info("Starting workflow execution")

        # Run workflow manager (Haystack pipeline only)
        await workflow_manager.run_workflows()

    except Exception as e:
        logger.error(f"Fatal error in main execution: {e}")
        raise

    finally:
        # Clean up resources
        await workflow_manager.cleanup()


if __name__ == "__main__":
    asyncio.run(main())

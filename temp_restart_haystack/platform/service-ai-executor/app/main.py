"""Main entry point for workflow execution."""

import asyncio

from library_ai_logging.logging_config import setup_logging

from app.managers.workflow_manager import workflow_manager
from app.runtime.redis_runtime import (
    close_redis_runtime,
    get_redis_manager,
    init_redis_runtime,
)

logger = setup_logging(__name__)
logger.info("Service configuration settings loaded")


async def main():
    """Entry Point to Execute Workflows."""
    try:
        logger.info("Starting workflow execution")
        await init_redis_runtime()
        redis_client = get_redis_manager()

        # Run workflow manager (Haystack pipeline only)
        await workflow_manager.run_workflows(redis_client=redis_client)

    except Exception as e:
        logger.error(f"Fatal error in main execution: {e}")
        raise

    finally:
        # Clean up resources
        await workflow_manager.cleanup()
        await close_redis_runtime()


if __name__ == "__main__":
    asyncio.run(main())

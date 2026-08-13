"""Utility functions to support logging pipelines."""

import logging
import sys

from library_ai_logging.logging_config import (
    configure_fastapi_json_logging,
    setup_logging,
)

# Setup structured logger for the service
# Configure FastAPI/Uvicorn JSON logging BEFORE setting up application logging
configure_fastapi_json_logging()
logger = setup_logging("service-ai-workflow")
logger.propagate = False

# Setup simple stdout logger
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s - %(message)s",
    handlers=[logging.StreamHandler(sys.stdout)],
    force=True,  # Force reconfiguration even if logging was already set up
)
basic_logger = logging.getLogger("service-ai-workflow")

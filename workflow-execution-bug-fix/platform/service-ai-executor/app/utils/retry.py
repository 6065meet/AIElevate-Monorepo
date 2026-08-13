"""Service for interacting with the Dify API."""

import logging

from tenacity import (
    RetryCallState,
    retry,
    stop_after_attempt,
    wait_chain,
    wait_fixed,
    wait_none,
)

logger = logging.getLogger("service-ai-executor")


def log_retry(retry_state: RetryCallState):
    """Log retry attempts with exception and attempt number."""
    exception = retry_state.outcome.exception()
    attempt = retry_state.attempt_number
    logger.warning(f"Retrying due to: {repr(exception)} (Attempt {attempt})")


def build_retry(max_attempts: int):
    """Create a retry decorator with wait and stop logic."""
    return retry(
        wait=wait_chain(wait_none(), wait_fixed(30), wait_fixed(90)),
        stop=stop_after_attempt(max_attempts),
        after=log_retry,
        reraise=True,
    )

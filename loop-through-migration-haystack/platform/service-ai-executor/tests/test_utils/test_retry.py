"""Service for interacting with the Dify API."""

from unittest.mock import Mock

import pytest

from app.utils.retry import build_retry, log_retry


def test_log_retry_logs_exception(caplog):
    """Ensure log_retry logs correct info from retry state."""
    caplog.set_level("WARNING", logger="service-ai-executor")

    mock_exception = ValueError("bad input")
    mock_retry_state = Mock()
    mock_retry_state.outcome.exception.return_value = mock_exception
    mock_retry_state.attempt_number = 2

    log_retry(mock_retry_state)

    assert "Retrying due to: ValueError('bad input') (Attempt 2)" in caplog.text


@pytest.mark.asyncio
async def test_build_retry_retries_and_succeeds():
    """Ensure the retry decorator retries and succeeds on second try."""
    attempts = {"count": 0}

    @build_retry(max_attempts=3)
    async def flaky_function():
        attempts["count"] += 1
        if attempts["count"] < 2:
            raise RuntimeError("Transient")
        return "ok"

    result = await flaky_function()
    assert result == "ok"
    assert attempts["count"] == 2


@pytest.mark.asyncio
async def test_build_retry_fails_after_max_attempts():
    """Ensure the retry decorator fails after exceeding retries."""

    @build_retry(max_attempts=2)
    async def always_fails():
        raise RuntimeError("Always fails")

    with pytest.raises(RuntimeError, match="Always fails"):
        await always_fails()

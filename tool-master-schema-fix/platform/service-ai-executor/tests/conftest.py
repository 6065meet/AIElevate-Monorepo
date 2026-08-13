"""Common fixtures and helpers for pytest."""

from unittest.mock import AsyncMock

import pytest
from tenacity import retry, stop_after_attempt, wait_none

from app.managers.workflow_manager import WorkflowManager


@pytest.fixture
def fast_retry_patch():
    """Patch the retry behavior on WorkflowManager methods directly."""
    original_method = getattr(
        WorkflowManager._fetch_connections,
        "__wrapped__",
        WorkflowManager._fetch_connections,
    )

    fast_retry = retry(
        wait=wait_none(),
        stop=stop_after_attempt(3),
        reraise=True,
    )

    patched_method = fast_retry(original_method)

    from unittest.mock import patch

    with patch.object(WorkflowManager, "_fetch_connections", patched_method):
        yield


@pytest.fixture
def mock_data_service():
    """Mock data service for testing."""
    return AsyncMock()


@pytest.fixture
def mock_connections_service():
    """Mock connections service for testing."""
    return AsyncMock()

"""Common fixtures and helpers for pytest."""

from unittest.mock import AsyncMock, patch

import pytest
from tenacity import retry, stop_after_attempt, wait_none

from app.managers.execution import WorkflowExecutor


@pytest.fixture
def fast_retry_patch():
    """Patch the retry behavior on WorkflowRetriever.grab_due_workflows directly."""
    from app.managers.retrieval import WorkflowRetriever

    original_method = WorkflowRetriever.grab_due_workflows.__wrapped__

    fast_retry = retry(
        wait=wait_none(),
        stop=stop_after_attempt(3),
        reraise=True,
    )

    patched_method = fast_retry(original_method)

    with patch.object(WorkflowRetriever, "grab_due_workflows", patched_method):
        yield


@pytest.fixture
def mock_data_service():
    """Mock data service for testing."""
    return AsyncMock()


@pytest.fixture
def mock_dify_service():
    """Mock Dify service for testing."""
    return AsyncMock()


@pytest.fixture
def executor(mock_data_service, mock_dify_service):
    """Fixture for WorkflowExecutor with mocked services."""
    return WorkflowExecutor(
        data_service=mock_data_service, dify_service=mock_dify_service
    )

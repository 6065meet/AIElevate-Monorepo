"""Tests for the retrieval manager."""

import pytest

from app.managers.retrieval import WorkflowRetriever


@pytest.mark.asyncio
async def test_grab_due_workflows_success(mock_data_service):
    """Test successful retrieval of due workflows."""
    mock_data_service.search.return_value = [
        {"app_id": "workflow-1"},
        {"app_id": "workflow-2"},
    ]

    retriever = WorkflowRetriever(data_service=mock_data_service)
    result = await retriever.grab_due_workflows()

    mock_data_service.search.assert_called_once()
    assert isinstance(result, list)
    assert len(result) == 2
    assert result[0]["app_id"] == "workflow-1"


@pytest.mark.asyncio
async def test_grab_due_workflows_failure_raises_after_retries(
    mock_data_service, fast_retry_patch
):
    """Test that the method raises after retrying and failing."""
    mock_data_service.search.side_effect = Exception("Elasticsearch down")

    retriever = WorkflowRetriever(data_service=mock_data_service)

    with pytest.raises(Exception, match="Elasticsearch down"):
        await retriever.grab_due_workflows()


@pytest.mark.asyncio
async def test_grab_due_workflows_retries_on_failure(
    mock_data_service, fast_retry_patch
):
    """Test that the method retries on failure and eventually succeeds."""
    # Import AFTER patch

    mock_data_service.search.side_effect = [
        Exception("fail 1"),
        Exception("fail 2"),
        [{"app_id": "workflow-final"}],
    ]

    retriever = WorkflowRetriever(data_service=mock_data_service)
    result = await retriever.grab_due_workflows()

    assert result == [{"app_id": "workflow-final"}]
    assert mock_data_service.search.call_count == 3


@pytest.mark.asyncio
async def test_grab_due_workflows_query_structure(mock_data_service):
    """Test that the query includes the active=true filter."""
    mock_data_service.search.return_value = []

    retriever = WorkflowRetriever(data_service=mock_data_service)
    await retriever.grab_due_workflows()

    # Get the query that was passed to search
    actual_query = mock_data_service.search.call_args[0][0]

    # Verify query structure
    must_clauses = actual_query["query"]["bool"]["must"]
    assert len(must_clauses) == 2
    assert must_clauses[0] == {"term": {"active": True}}
    assert "script" in must_clauses[1]

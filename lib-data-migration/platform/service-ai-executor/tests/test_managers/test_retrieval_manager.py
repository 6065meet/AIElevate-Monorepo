"""Tests for the retrieval manager."""

import pytest

from app.managers.retrieval import WorkflowRetriever


@pytest.mark.asyncio
async def test_grab_due_workflows_success(mock_data_service):
    """Test successful retrieval of due workflows."""
    mock_data_service.search_docs.return_value = {
        "hits": {
            "hits": [
                {"_source": {"app_id": "workflow-1"}},
                {"_source": {"app_id": "workflow-2"}},
            ]
        }
    }

    retriever = WorkflowRetriever(data_service=mock_data_service)
    result = await retriever.grab_due_workflows()

    mock_data_service.search_docs.assert_called_once()
    assert isinstance(result, list)
    assert len(result) == 2
    assert result[0]["_source"]["app_id"] == "workflow-1"


@pytest.mark.asyncio
async def test_grab_due_workflows_failure_raises_after_retries(
    mock_data_service, fast_retry_patch
):
    """Test that the method raises after retrying and failing."""
    mock_data_service.search_docs.side_effect = Exception("Elasticsearch down")

    retriever = WorkflowRetriever(data_service=mock_data_service)

    with pytest.raises(Exception, match="Elasticsearch down"):
        await retriever.grab_due_workflows()


@pytest.mark.asyncio
async def test_grab_due_workflows_retries_on_failure(
    mock_data_service, fast_retry_patch
):
    """Test that the method retries on failure and eventually succeeds."""
    # Import AFTER patch

    mock_data_service.search_docs.side_effect = [
        Exception("fail 1"),
        Exception("fail 2"),
        {"hits": {"hits": [{"_source": {"app_id": "workflow-final"}}]}},
    ]

    retriever = WorkflowRetriever(data_service=mock_data_service)
    result = await retriever.grab_due_workflows()

    assert result == [{"_source": {"app_id": "workflow-final"}}]
    assert mock_data_service.search_docs.call_count == 3


@pytest.mark.asyncio
async def test_grab_due_workflows_query_structure(mock_data_service):
    """Test that the query includes the active=true filter."""
    mock_data_service.search_docs.return_value = {"hits": {"hits": []}}

    retriever = WorkflowRetriever(data_service=mock_data_service)
    await retriever.grab_due_workflows()

    # Get the query that was passed to search_docs
    actual_query = mock_data_service.search_docs.call_args[0][1]

    # Verify query structure
    must_clauses = actual_query["query"]["bool"]["must"]
    assert len(must_clauses) == 2
    assert must_clauses[0] == {"term": {"active": True}}
    assert "script" in must_clauses[1]
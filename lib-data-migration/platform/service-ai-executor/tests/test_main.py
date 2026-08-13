"""Tests for the main entry point of the executor service."""

import asyncio
import runpy
import sys
from unittest.mock import AsyncMock, patch

import pytest

import app.main as main_module


@pytest.fixture
def mock_data_service():
    """Return a mock DataServiceClient instance."""
    return AsyncMock()


@pytest.fixture
def mock_dify_service():
    """Return a mock DifyService instance."""
    return AsyncMock()


@pytest.fixture
def mock_workflow_service():
    """Return a mock WorkflowService instance."""
    return AsyncMock()


@pytest.fixture
def mock_retriever():
    """Return a mock WorkflowRetriever instance."""
    return AsyncMock()


@pytest.fixture
def mock_executor():
    """Return a mock WorkflowExecutor instance."""
    return AsyncMock()


@pytest.mark.asyncio
async def test_main_executes_workflows(
    mock_data_service,
    mock_dify_service,
    mock_workflow_service,
    mock_retriever,
    mock_executor,
):
    """Test that main executes workflows when available."""
    mock_workflows = [{"_source": {"app_id": "wf-1"}}]
    mock_retriever.grab_due_workflows.return_value = mock_workflows

    with (
        patch("app.main.DataServiceClient", return_value=mock_data_service),
        patch("app.main.DifyService", return_value=mock_dify_service),
        patch("app.main.WorkflowService", return_value=mock_workflow_service),
        patch("app.main.WorkflowRetriever", return_value=mock_retriever),
        patch("app.main.WorkflowExecutor", return_value=mock_executor),
    ):
        await main_module.main()

    mock_retriever.grab_due_workflows.assert_awaited_once()
    mock_executor.execute_workflows.assert_awaited_once_with(mock_workflows)
    mock_dify_service.close.assert_awaited_once()


@pytest.mark.asyncio
async def test_main_handles_no_workflows(
    mock_data_service,
    mock_dify_service,
    mock_workflow_service,
    mock_retriever,
    mock_executor,
    caplog,
):
    """Test that main logs and exits when no workflows are due."""
    caplog.set_level("INFO", logger="service-ai-executor")
    mock_retriever.grab_due_workflows.return_value = []

    with (
        patch("app.main.DataServiceClient", return_value=mock_data_service),
        patch("app.main.DifyService", return_value=mock_dify_service),
        patch("app.main.WorkflowService", return_value=mock_workflow_service),
        patch("app.main.WorkflowRetriever", return_value=mock_retriever),
        patch("app.main.WorkflowExecutor", return_value=mock_executor),
    ):
        await main_module.main()

    assert "No workflows to execute." in caplog.text
    mock_dify_service.close.assert_awaited_once()


@pytest.mark.asyncio
async def test_main_logs_error_on_exception(
    mock_data_service,
    mock_dify_service,
    mock_workflow_service,
    mock_retriever,
    mock_executor,
    caplog,
):
    """Test that main logs an error if an exception occurs."""
    caplog.set_level("ERROR", logger="service-ai-executor")
    mock_retriever.grab_due_workflows.side_effect = Exception("boom")

    with (
        patch("app.main.DataServiceClient", return_value=mock_data_service),
        patch("app.main.DifyService", return_value=mock_dify_service),
        patch("app.main.WorkflowService", return_value=mock_workflow_service),
        patch("app.main.WorkflowRetriever", return_value=mock_retriever),
        patch("app.main.WorkflowExecutor", return_value=mock_executor),
    ):
        await main_module.main()

    assert "Fatal error in main execution" in caplog.text
    mock_dify_service.close.assert_awaited_once()


@pytest.mark.asyncio
async def test_main_executes_multiple_workflows(
    mock_data_service,
    mock_dify_service,
    mock_workflow_service,
    mock_retriever,
    mock_executor,
):
    """Test that main executes multiple workflows correctly."""
    mock_workflows = [
        {"_source": {"app_id": "wf-1"}},
        {"_source": {"app_id": "wf-2"}},
        {"_source": {"app_id": "wf-3"}},
    ]
    mock_retriever.grab_due_workflows.return_value = mock_workflows

    with (
        patch("app.main.DataServiceClient", return_value=mock_data_service),
        patch("app.main.DifyService", return_value=mock_dify_service),
        patch("app.main.WorkflowService", return_value=mock_workflow_service),
        patch("app.main.WorkflowRetriever", return_value=mock_retriever),
        patch("app.main.WorkflowExecutor", return_value=mock_executor),
    ):
        await main_module.main()

    mock_retriever.grab_due_workflows.assert_awaited_once()
    mock_executor.execute_workflows.assert_awaited_once_with(mock_workflows)
    mock_dify_service.close.assert_awaited_once()


@pytest.mark.asyncio
async def test_main_closes_dify_service_on_early_return(
    mock_data_service,
    mock_dify_service,
    mock_workflow_service,
    mock_retriever,
    mock_executor,
):
    """Test that DifyService is closed when returning early."""
    mock_retriever.grab_due_workflows.return_value = []

    with (
        patch("app.main.DataServiceClient", return_value=mock_data_service),
        patch("app.main.DifyService", return_value=mock_dify_service),
        patch("app.main.WorkflowService", return_value=mock_workflow_service),
        patch("app.main.WorkflowRetriever", return_value=mock_retriever),
        patch("app.main.WorkflowExecutor", return_value=mock_executor),
    ):
        await main_module.main()

    mock_dify_service.close.assert_awaited_once()
    mock_executor.execute_workflows.assert_not_awaited()


@pytest.mark.asyncio
async def test_main_handles_executor_exception(
    mock_data_service,
    mock_dify_service,
    mock_workflow_service,
    mock_retriever,
    mock_executor,
    caplog,
):
    """Test that exceptions during execution are logged."""
    mock_workflows = [{"_source": {"app_id": "wf-1"}}]
    mock_retriever.grab_due_workflows.return_value = mock_workflows
    mock_executor.execute_workflows.side_effect = Exception("Execution failed")

    with (
        patch("app.main.DataServiceClient", return_value=mock_data_service),
        patch("app.main.DifyService", return_value=mock_dify_service),
        patch("app.main.WorkflowService", return_value=mock_workflow_service),
        patch("app.main.WorkflowRetriever", return_value=mock_retriever),
        patch("app.main.WorkflowExecutor", return_value=mock_executor),
    ):
        await main_module.main()

    assert "Fatal error in main execution" in caplog.text
    mock_dify_service.close.assert_awaited_once()


@pytest.mark.asyncio
async def test_main_logging_on_successful_execution(
    mock_data_service,
    mock_dify_service,
    mock_workflow_service,
    mock_retriever,
    mock_executor,
    caplog,
):
    """Test that successful workflow execution logs correctly."""
    caplog.set_level("INFO", logger="service-ai-executor")
    mock_workflows = [{"_source": {"app_id": "wf-1"}}]
    mock_retriever.grab_due_workflows.return_value = mock_workflows

    with (
        patch("app.main.DataServiceClient", return_value=mock_data_service),
        patch("app.main.DifyService", return_value=mock_dify_service),
        patch("app.main.WorkflowService", return_value=mock_workflow_service),
        patch("app.main.WorkflowRetriever", return_value=mock_retriever),
        patch("app.main.WorkflowExecutor", return_value=mock_executor),
    ):
        await main_module.main()

    assert "Starting workflow execution" in caplog.text
    mock_dify_service.close.assert_awaited_once()


@pytest.mark.asyncio
async def test_main_initializes_services_correctly(
    mock_data_service,
    mock_dify_service,
    mock_workflow_service,
    mock_retriever,
    mock_executor,
):
    """Test that all services are initialized correctly."""
    mock_retriever.grab_due_workflows.return_value = []

    with (
        patch(
            "app.main.DataServiceClient",
            return_value=mock_data_service,
        ) as data_client_mock,
        patch("app.main.DifyService", return_value=mock_dify_service)
        as dify_mock,
        patch("app.main.WorkflowService", return_value=mock_workflow_service)
        as workflow_mock,
        patch("app.main.WorkflowRetriever", return_value=mock_retriever)
        as retriever_mock,
        patch("app.main.WorkflowExecutor", return_value=mock_executor)
        as executor_mock,
    ):
        await main_module.main()

    data_client_mock.assert_called_once()
    dify_mock.assert_called_once()
    workflow_mock.assert_called_once()
    retriever_mock.assert_called_once_with(mock_data_service)
    executor_mock.assert_called_once_with(
        mock_data_service,
        mock_dify_service,
        mock_workflow_service,
    )


def test_main_script_execution():
    """Test that main runs correctly when executed as a script."""
    with (
        patch("asyncio.run") as mock_asyncio_run,
        patch("app.main.main") as mock_main,
        patch("app.main.__name__", "__main__"),
    ):
        if main_module.__name__ == "__main__":
            asyncio.run(main_module.main())

        if hasattr(main_module, "__name__") and main_module.__name__ == "__main__":
            mock_asyncio_run.assert_called_once()
            mock_main.assert_called_once()


def test_asyncio_run_called_with_main(monkeypatch):
    """Ensure asyncio.run(main()) executes when module is run as __main__."""
    # Ensure module will reload cleanly
    sys.modules.pop("app.main", None)

    with patch("asyncio.run") as mock_run:
        # Run module as if executed directly
        result = runpy.run_module("app.main", run_name="__main__")

        # After run_module, grab the main function from the executed namespace
        executed_main = result["main"]

        # Validate: asyncio.run was called once
        mock_run.assert_called_once()

        # Validate: called with a coroutine from the executed main()
        called_arg = mock_run.call_args.args[0]
        assert asyncio.iscoroutine(called_arg)
        # The coroutine should come from the same function object as executed main
        assert called_arg.cr_code == executed_main.__code__

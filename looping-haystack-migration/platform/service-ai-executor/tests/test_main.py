"""Tests for app.main module."""

import asyncio
import contextlib
import runpy
import sys
from unittest.mock import AsyncMock, patch

import pytest

from app import main as main_module


@pytest.mark.asyncio
async def test_main_executes_workflows(monkeypatch):
    """Test main runs workflows successfully."""
    mock_data_service = AsyncMock()
    mock_dify_service = AsyncMock()
    mock_connections_service = AsyncMock()
    mock_workflow_service = AsyncMock()
    mock_retriever = AsyncMock()
    mock_executor = AsyncMock()

    # Create proper mock instance for KickstartManager
    mock_kickstart_instance = AsyncMock()
    mock_kickstart_instance.execute_kickstart = AsyncMock()

    mock_retriever.grab_due_workflows = AsyncMock(return_value=[{"app_id": "wf-1"}])
    mock_executor.execute_workflows = AsyncMock()
    mock_dify_service.close = AsyncMock()

    # Mock httpx.AsyncClient
    mock_httpx_client = AsyncMock()
    mock_httpx_client.__aenter__.return_value = mock_httpx_client
    mock_httpx_client.__aexit__.return_value = None
    monkeypatch.setattr(
        main_module.httpx, "AsyncClient", lambda *args, **kwargs: mock_httpx_client
    )

    monkeypatch.setattr(
        main_module, "DataServiceClient", lambda **kwargs: mock_data_service
    )
    monkeypatch.setattr(
        main_module, "DifyServiceClient", lambda **kwargs: mock_dify_service
    )
    monkeypatch.setattr(
        main_module,
        "ConnectionsServiceClient",
        lambda **kwargs: mock_connections_service,
    )
    monkeypatch.setattr(
        main_module, "DifyWorkflowService", lambda: mock_workflow_service
    )
    monkeypatch.setattr(main_module, "WorkflowRetriever", lambda _: mock_retriever)
    monkeypatch.setattr(
        main_module, "WorkflowExecutor", lambda *args, **kwargs: mock_executor
    )
    monkeypatch.setattr(
        main_module, "KickstartManager", lambda *args, **kwargs: mock_kickstart_instance
    )

    await main_module.main()

    mock_kickstart_instance.execute_kickstart.assert_awaited_once()
    mock_retriever.grab_due_workflows.assert_awaited_once()
    mock_executor.execute_workflows.assert_awaited_once_with([{"app_id": "wf-1"}])
    mock_dify_service.close.assert_awaited_once()

    # Verify the HTTP call to workflow service was made
    expected_url = (
        f"{main_module.settings.WORKFLOW_SERVICE_URL}"
        "/workflows/compute/writeoff_ratio"
    )
    mock_httpx_client.post.assert_awaited_once()
    post_call = mock_httpx_client.post.await_args
    assert post_call.args[0] == expected_url


@pytest.mark.asyncio
async def test_main_handles_no_workflows(monkeypatch, caplog):
    """Test main logs and exits when no workflows are due."""
    caplog.set_level("INFO", logger="service-ai-executor")

    mock_data_service = AsyncMock()
    mock_dify_service = AsyncMock()
    mock_connections_service = AsyncMock()
    mock_workflow_service = AsyncMock()
    mock_retriever = AsyncMock()
    mock_executor = AsyncMock()

    # Create proper mock instance for KickstartManager
    mock_kickstart_instance = AsyncMock()
    mock_kickstart_instance.execute_kickstart = AsyncMock()

    mock_retriever.grab_due_workflows = AsyncMock(return_value=[])
    mock_executor.execute_workflows = AsyncMock()
    mock_dify_service.close = AsyncMock()

    monkeypatch.setattr(
        main_module, "DataServiceClient", lambda **kwargs: mock_data_service
    )
    monkeypatch.setattr(
        main_module, "DifyServiceClient", lambda **kwargs: mock_dify_service
    )
    monkeypatch.setattr(
        main_module,
        "ConnectionsServiceClient",
        lambda **kwargs: mock_connections_service,
    )
    monkeypatch.setattr(
        main_module, "DifyWorkflowService", lambda: mock_workflow_service
    )
    monkeypatch.setattr(main_module, "WorkflowRetriever", lambda _: mock_retriever)
    monkeypatch.setattr(
        main_module, "WorkflowExecutor", lambda *args, **kwargs: mock_executor
    )
    monkeypatch.setattr(
        main_module, "KickstartManager", lambda *args, **kwargs: mock_kickstart_instance
    )

    await main_module.main()

    mock_kickstart_instance.execute_kickstart.assert_awaited_once()
    mock_retriever.grab_due_workflows.assert_awaited_once()
    mock_executor.execute_workflows.assert_not_awaited()
    mock_dify_service.close.assert_awaited_once()

    # Check for the log message in the captured logs
    log_message = "No regular workflows to execute."
    assert any(log_message in record.message for record in caplog.records)


@pytest.mark.asyncio
async def test_main_logs_error_on_exception(monkeypatch, caplog):
    """Test main logs an error if execution fails."""
    caplog.set_level("ERROR", logger="service-ai-executor")

    mock_data_service = AsyncMock()
    mock_dify_service = AsyncMock()
    mock_connections_service = AsyncMock()
    mock_workflow_service = AsyncMock()
    mock_retriever = AsyncMock()
    mock_executor = AsyncMock()

    # Create proper mock instance for KickstartManager
    mock_kickstart_instance = AsyncMock()
    mock_kickstart_instance.execute_kickstart = AsyncMock(side_effect=Exception("boom"))

    mock_executor.execute_workflows = AsyncMock()
    mock_dify_service.close = AsyncMock()

    monkeypatch.setattr(
        main_module, "DataServiceClient", lambda **kwargs: mock_data_service
    )
    monkeypatch.setattr(
        main_module, "DifyServiceClient", lambda **kwargs: mock_dify_service
    )
    monkeypatch.setattr(
        main_module,
        "ConnectionsServiceClient",
        lambda **kwargs: mock_connections_service,
    )
    monkeypatch.setattr(
        main_module, "DifyWorkflowService", lambda: mock_workflow_service
    )
    monkeypatch.setattr(main_module, "WorkflowRetriever", lambda _: mock_retriever)
    monkeypatch.setattr(
        main_module, "WorkflowExecutor", lambda *args, **kwargs: mock_executor
    )
    monkeypatch.setattr(
        main_module, "KickstartManager", lambda *args, **kwargs: mock_kickstart_instance
    )

    # Use pytest.raises to catch the exception that main() re-raises
    with pytest.raises(Exception, match="boom"):
        await main_module.main()

    # Check that the error was logged before the exception was re-raised
    error_message = "Fatal error in main execution: boom"
    assert any(error_message in record.message for record in caplog.records)
    mock_dify_service.close.assert_awaited_once()


@pytest.mark.asyncio
async def test_main_cleanup_on_exception(monkeypatch):
    """Test main cleans up resources even on exception."""
    mock_data_service = AsyncMock()
    mock_dify_service = AsyncMock()
    mock_connections_service = AsyncMock()

    mock_dify_service.close = AsyncMock()
    mock_data_service.close = AsyncMock()
    mock_connections_service.close = AsyncMock()

    # Create a mock kickstart manager instance that raises an exception
    mock_kickstart_instance = AsyncMock()
    mock_kickstart_instance.execute_kickstart = AsyncMock(
        side_effect=Exception("error")
    )

    monkeypatch.setattr(
        main_module, "DataServiceClient", lambda **kwargs: mock_data_service
    )
    monkeypatch.setattr(
        main_module, "DifyServiceClient", lambda **kwargs: mock_dify_service
    )
    monkeypatch.setattr(
        main_module,
        "ConnectionsServiceClient",
        lambda **kwargs: mock_connections_service,
    )
    monkeypatch.setattr(main_module, "DifyWorkflowService", AsyncMock)
    monkeypatch.setattr(main_module, "WorkflowRetriever", AsyncMock)
    monkeypatch.setattr(main_module, "WorkflowExecutor", AsyncMock)
    monkeypatch.setattr(
        main_module, "KickstartManager", lambda *args, **kwargs: mock_kickstart_instance
    )

    with contextlib.suppress(Exception):
        await main_module.main()

    mock_dify_service.close.assert_awaited_once()
    mock_data_service.close.assert_awaited_once()
    mock_connections_service.close.assert_awaited_once()


def test_asyncio_run_called_with_main(monkeypatch):
    """Ensure asyncio.run(main()) executes when module is run as __main__."""
    sys.modules.pop("app.main", None)

    with patch("asyncio.run") as mock_run:
        result = runpy.run_module("app.main", run_name="__main__")
        executed_main = result["main"]

        mock_run.assert_called_once()
        called_arg = mock_run.call_args.args[0]
        assert asyncio.iscoroutine(called_arg)
        assert called_arg.cr_code == executed_main.__code__

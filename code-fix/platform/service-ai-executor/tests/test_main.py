"""Tests for app.main module."""

import asyncio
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
    mock_workflow_service = AsyncMock()
    mock_retriever = AsyncMock()
    mock_executor = AsyncMock()

    mock_retriever.grab_due_workflows = AsyncMock(return_value=[{"app_id": "wf-1"}])
    mock_executor.execute_workflows = AsyncMock()
    mock_dify_service.close = AsyncMock()

    monkeypatch.setattr(
        main_module, "DataServiceClient", lambda **kwargs: mock_data_service
    )
    monkeypatch.setattr(
        main_module, "DifyServiceClient", lambda **kwargs: mock_dify_service
    )
    monkeypatch.setattr(
        main_module, "WorkflowService", lambda: mock_workflow_service
    )
    monkeypatch.setattr(
        main_module, "WorkflowRetriever", lambda _: mock_retriever
    )
    monkeypatch.setattr(
        main_module, "WorkflowExecutor", lambda *args, **kwargs: mock_executor
    )

    await main_module.main()

    mock_retriever.grab_due_workflows.assert_awaited_once()
    mock_executor.execute_workflows.assert_awaited_once_with([{"app_id": "wf-1"}])
    mock_dify_service.close.assert_awaited_once()


@pytest.mark.asyncio
async def test_main_handles_no_workflows(monkeypatch, caplog):
    """Test main logs and exits when no workflows are due."""
    caplog.set_level("INFO", logger="service-ai-executor")

    mock_data_service = AsyncMock()
    mock_dify_service = AsyncMock()
    mock_workflow_service = AsyncMock()
    mock_retriever = AsyncMock()
    mock_executor = AsyncMock()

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
        main_module, "WorkflowService", lambda: mock_workflow_service
    )
    monkeypatch.setattr(
        main_module, "WorkflowRetriever", lambda _: mock_retriever
    )
    monkeypatch.setattr(
        main_module, "WorkflowExecutor", lambda *args, **kwargs: mock_executor
    )

    await main_module.main()

    mock_retriever.grab_due_workflows.assert_awaited_once()
    mock_executor.execute_workflows.assert_not_awaited()
    mock_dify_service.close.assert_awaited_once()
    assert "No workflows to execute." in caplog.text


@pytest.mark.asyncio
async def test_main_logs_error_on_exception(monkeypatch, caplog):
    """Test main logs an error if execution fails."""
    caplog.set_level("ERROR", logger="service-ai-executor")

    mock_data_service = AsyncMock()
    mock_dify_service = AsyncMock()
    mock_workflow_service = AsyncMock()
    mock_retriever = AsyncMock()
    mock_executor = AsyncMock()

    mock_retriever.grab_due_workflows = AsyncMock(side_effect=Exception("boom"))
    mock_executor.execute_workflows = AsyncMock()
    mock_dify_service.close = AsyncMock()

    monkeypatch.setattr(
        main_module, "DataServiceClient", lambda **kwargs: mock_data_service
    )
    monkeypatch.setattr(
        main_module, "DifyServiceClient", lambda **kwargs: mock_dify_service
    )
    monkeypatch.setattr(
        main_module, "WorkflowService", lambda: mock_workflow_service
    )
    monkeypatch.setattr(
        main_module, "WorkflowRetriever", lambda _: mock_retriever
    )
    monkeypatch.setattr(
        main_module, "WorkflowExecutor", lambda *args, **kwargs: mock_executor
    )

    await main_module.main()

    assert "Fatal error in main execution: boom" in caplog.text
    mock_dify_service.close.assert_awaited_once()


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

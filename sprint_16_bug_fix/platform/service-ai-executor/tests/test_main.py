"""Tests for the main entry point of the executor service."""

from unittest.mock import AsyncMock

import pytest

import app.main as main_module


@pytest.mark.asyncio
async def test_main_executes_workflows(monkeypatch):
    """Test main runs workflows successfully."""
    mock_workflows = [{"app_id": "wf-1"}]

    mock_data_service = AsyncMock()
    mock_dify_service = AsyncMock()
    mock_retriever = AsyncMock()
    mock_executor = AsyncMock()

    mock_retriever.grab_due_workflows.return_value = mock_workflows

    # Patch constructors
    monkeypatch.setattr(main_module, "DataService", lambda: mock_data_service)
    monkeypatch.setattr(main_module, "DifyService", lambda: mock_dify_service)
    monkeypatch.setattr(main_module, "WorkflowRetriever", lambda _: mock_retriever)
    monkeypatch.setattr(main_module, "WorkflowExecutor", lambda *_: mock_executor)

    await main_module.main()

    mock_retriever.grab_due_workflows.assert_awaited_once()
    mock_executor.execute_workflows.assert_awaited_once_with(mock_workflows)
    mock_dify_service.close.assert_awaited_once()


@pytest.mark.asyncio
async def test_main_handles_no_workflows(monkeypatch, caplog):
    """Test main logs and exits when no workflows are due."""
    caplog.set_level("INFO", logger="service-ai-executor")

    mock_retriever = AsyncMock()
    mock_retriever.grab_due_workflows.return_value = []

    mock_dify_service = AsyncMock()
    mock_data_service = AsyncMock()
    mock_executor = AsyncMock()

    monkeypatch.setattr(main_module, "DataService", lambda: mock_data_service)
    monkeypatch.setattr(main_module, "DifyService", lambda: mock_dify_service)
    monkeypatch.setattr(main_module, "WorkflowRetriever", lambda _: mock_retriever)
    monkeypatch.setattr(main_module, "WorkflowExecutor", lambda *_: mock_executor)

    await main_module.main()

    assert "No workflows to execute." in caplog.text
    mock_dify_service.close.assert_awaited_once()


@pytest.mark.asyncio
async def test_main_logs_error_on_exception(monkeypatch, caplog):
    """Test main logs an error if execution fails."""
    caplog.set_level("ERROR", logger="service-ai-executor")

    mock_retriever = AsyncMock()
    mock_retriever.grab_due_workflows.side_effect = Exception("boom")

    mock_dify_service = AsyncMock()

    monkeypatch.setattr(main_module, "DataService", AsyncMock())
    monkeypatch.setattr(main_module, "DifyService", lambda: mock_dify_service)
    monkeypatch.setattr(main_module, "WorkflowRetriever", lambda _: mock_retriever)
    monkeypatch.setattr(main_module, "WorkflowExecutor", AsyncMock())

    await main_module.main()

    assert "Fatal error in main execution: boom" in caplog.text
    mock_dify_service.close.assert_awaited_once()

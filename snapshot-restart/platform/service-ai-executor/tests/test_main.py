"""Tests for app.main module."""

import asyncio
import runpy
import sys
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app import main as main_module


@pytest.mark.asyncio
async def test_main_executes_workflows(monkeypatch, caplog):
    """Test main runs workflows successfully."""
    caplog.set_level("INFO", logger="service-ai-executor")

    # Mock the workflow manager instance
    mock_workflow_manager = AsyncMock()
    mock_workflow_manager.run_workflows = AsyncMock()
    mock_workflow_manager.cleanup = AsyncMock()

    monkeypatch.setattr(main_module, "workflow_manager", mock_workflow_manager)
    monkeypatch.setattr(main_module, "init_redis_runtime", AsyncMock())
    monkeypatch.setattr(main_module, "close_redis_runtime", AsyncMock())
    monkeypatch.setattr(
        main_module, "get_redis_manager", MagicMock(return_value=AsyncMock())
    )

    await main_module.main()

    # Verify workflow manager was called
    mock_workflow_manager.run_workflows.assert_awaited_once()
    mock_workflow_manager.cleanup.assert_awaited_once()
    main_module.init_redis_runtime.assert_awaited_once()
    main_module.close_redis_runtime.assert_awaited_once()

    # Verify startup log message
    assert any(
        "Starting workflow execution" in record.message for record in caplog.records
    )


@pytest.mark.asyncio
async def test_main_logs_error_on_exception(monkeypatch, caplog):
    """Test main logs an error if execution fails."""
    caplog.set_level("ERROR", logger="service-ai-executor")

    mock_workflow_manager = AsyncMock()
    mock_workflow_manager.run_workflows = AsyncMock(
        side_effect=Exception("workflow error")
    )
    mock_workflow_manager.cleanup = AsyncMock()

    monkeypatch.setattr(main_module, "workflow_manager", mock_workflow_manager)
    monkeypatch.setattr(main_module, "init_redis_runtime", AsyncMock())
    monkeypatch.setattr(main_module, "close_redis_runtime", AsyncMock())
    monkeypatch.setattr(
        main_module, "get_redis_manager", MagicMock(return_value=AsyncMock())
    )

    # Use pytest.raises to catch the exception that main() re-raises
    with pytest.raises(Exception, match="workflow error"):
        await main_module.main()

    # Check that the error was logged before the exception was re-raised
    error_message = "Fatal error in main execution: workflow error"
    assert any(error_message in record.message for record in caplog.records)


@pytest.mark.asyncio
async def test_main_cleanup_on_exception(monkeypatch):
    """Test main cleans up resources even on exception."""
    mock_workflow_manager = AsyncMock()
    mock_workflow_manager.run_workflows = AsyncMock(side_effect=RuntimeError("error"))
    mock_workflow_manager.cleanup = AsyncMock()

    monkeypatch.setattr(main_module, "workflow_manager", mock_workflow_manager)
    monkeypatch.setattr(main_module, "init_redis_runtime", AsyncMock())
    monkeypatch.setattr(main_module, "close_redis_runtime", AsyncMock())
    monkeypatch.setattr(
        main_module, "get_redis_manager", MagicMock(return_value=AsyncMock())
    )

    # Suppress the exception to test cleanup path
    with pytest.raises(RuntimeError, match="error"):
        await main_module.main()

    # Cleanup should still be called
    mock_workflow_manager.cleanup.assert_awaited_once()
    main_module.close_redis_runtime.assert_awaited_once()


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
        # Close the coroutine to avoid RuntimeWarning
        called_arg.close()

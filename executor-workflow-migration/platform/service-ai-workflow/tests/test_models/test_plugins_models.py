"""Unit tests for plugin installation and status models."""

from datetime import datetime, timezone

import pytest
from pydantic import ValidationError

from app.models.plugins import (
    PluginInstallRequest,
    PluginInstallResponse,
    PluginTaskDetails,
    PluginTaskStatus,
    PluginTaskStatusResponse,
    PluginUploadResponse,
)


def test_plugin_install_request_valid():
    """Test valid PluginInstallRequest."""
    request = PluginInstallRequest(
        plugin_unique_identifiers=["langgenius/fish_audio_tool:0.0.6@abc123"]
    )
    assert isinstance(request.plugin_unique_identifiers, list)
    assert request.plugin_unique_identifiers[0].startswith("langgenius/")


def test_plugin_install_request_invalid_type():
    """Test PluginInstallRequest with invalid identifier type."""
    with pytest.raises(ValidationError) as exc_info:
        PluginInstallRequest(plugin_unique_identifiers="not-a-list")

    assert "Input should be a valid list" in str(exc_info.value)


def test_plugin_install_response_valid():
    """Test valid PluginInstallResponse instantiation."""
    response = PluginInstallResponse(task_id="task_abc123", all_installed=False)
    assert response.task_id == "task_abc123"
    assert response.all_installed is False


def test_plugin_task_status_valid():
    """Test valid PluginTaskStatus."""
    status = PluginTaskStatus(
        plugin_unique_identifier="langgenius/tool:1.0.0@hash",
        plugin_id="langgenius/tool",
        status="running",
        message="Installing",
        icon="icon.png",
        labels={"en_US": "Tool", "zh_Hans": "工具"},
    )
    assert status.status == "running"
    assert "en_US" in status.labels


def test_plugin_task_status_invalid_status():
    """Test PluginTaskStatus with invalid status value."""
    with pytest.raises(ValidationError) as exc_info:
        PluginTaskStatus(
            plugin_unique_identifier="langgenius/tool:1.0.0@hash",
            plugin_id="langgenius/tool",
            status="unknown-status",
            message="Bad status",
            icon=None,
            labels=None,
        )
    assert "Input should be 'running', 'success' or 'failed'" in str(exc_info.value)


def test_plugin_task_details_valid():
    """Test valid PluginTaskDetails with nested PluginTaskStatus."""
    now = datetime.now(timezone.utc)
    task = PluginTaskDetails(
        id="task-1",
        created_at=now,
        updated_at=now,
        status="success",
        total_plugins=1,
        completed_plugins=1,
        plugins=[
            PluginTaskStatus(
                plugin_unique_identifier="plugin/abc@123",
                plugin_id="plugin/abc",
                status="success",
                message="Done",
                icon=None,
                labels=None,
            )
        ],
    )
    assert task.status == "success"
    assert len(task.plugins) == 1


def test_plugin_task_status_response_valid():
    """Test valid PluginTaskStatusResponse model."""
    now = datetime.now(timezone.utc)
    response = PluginTaskStatusResponse(
        task=PluginTaskDetails(
            id="task-2",
            created_at=now,
            updated_at=now,
            status="failed",
            total_plugins=2,
            completed_plugins=1,
            plugins=[],
        )
    )
    assert response.task.id == "task-2"
    assert response.task.status == "failed"


def test_plugin_task_status_response_missing_field():
    """Test missing required field in nested PluginTaskDetails."""
    now = datetime.now(timezone.utc)
    with pytest.raises(ValidationError) as exc_info:
        PluginTaskStatusResponse(
            task={
                "created_at": now,
                "updated_at": now,
                "status": "success",
                "total_plugins": 1,
                "completed_plugins": 1,
                "plugins": [],
            }
        )

    assert "task.id" in str(exc_info.value)
    assert "Field required" in str(exc_info.value)


def test_plugin_upload_response_valid():
    """Test valid PluginUploadResponse."""
    response = PluginUploadResponse(
        unique_identifier="plugin-xyz",
    )
    assert response.unique_identifier == "plugin-xyz"

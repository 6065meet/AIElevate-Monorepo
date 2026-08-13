"""Tests for the Plugin Marketplace API endpoints."""

from datetime import datetime
from io import BytesIO
from unittest.mock import AsyncMock, patch

import pytest

from app.models.plugins import (
    PluginInstallResponse,
    PluginTaskDetails,
    PluginTaskStatus,
    PluginTaskStatusResponse,
    PluginUploadResponse,
)

# Sample plugin install payload
sample_plugin_ids = ["langgenius/fish_audio_tool:0.0.6@abc123"]

# Sample task response
sample_task_response = PluginTaskStatusResponse(
    task=PluginTaskDetails(
        id="task-123",
        created_at=datetime.utcnow(),
        updated_at=datetime.utcnow(),
        status="running",
        total_plugins=1,
        completed_plugins=0,
        plugins=[
            PluginTaskStatus(
                plugin_unique_identifier=sample_plugin_ids[0],
                plugin_id="langgenius/fish_audio_tool",
                status="running",
                message="Installing",
                icon="icon.jpg",
                labels={"en_US": "Fish Audio Tool"},
            )
        ],
    )
)


@pytest.mark.asyncio
@patch(
    "app.api.v1.endpoints.plugins.plugin_manager.install_plugin", new_callable=AsyncMock
)
async def test_install_plugins_success(mock_install_plugin, test_client):
    """Test the install_plugins endpoint for a successful response."""
    mock_install_plugin.return_value = "task-123"

    response = test_client.post(
        "/api/v1/plugin/install", json={"plugin_unique_identifiers": sample_plugin_ids}
    )

    assert response.status_code == 200
    assert response.json() == PluginInstallResponse(
        task_id="task-123", all_installed=False
    ).model_dump(mode="json")
    mock_install_plugin.assert_called_once_with(sample_plugin_ids)


@pytest.mark.asyncio
@patch(
    "app.api.v1.endpoints.plugins.plugin_manager.install_plugin", new_callable=AsyncMock
)
async def test_install_plugins_failure(mock_install_plugin, test_client):
    """Test the install_plugins endpoint for a failure response."""
    mock_install_plugin.side_effect = Exception("Failed to install")

    response = test_client.post(
        "/api/v1/plugin/install", json={"plugin_unique_identifiers": sample_plugin_ids}
    )

    assert response.status_code == 400
    assert response.json()["detail"] == "Failed to install"
    mock_install_plugin.assert_called_once()


@pytest.mark.asyncio
@patch(
    "app.api.v1.endpoints.plugins.plugin_manager.check_plugin_install_status",
    new_callable=AsyncMock,
)
async def test_get_plugin_install_status_success(mock_check_status, test_client):
    """Test the get_plugin_install_status endpoint for a successful response."""
    mock_check_status.return_value = sample_task_response.model_dump(mode="python")

    response = test_client.get("/api/v1/plugin/install/status/task-123")

    assert response.status_code == 200
    assert response.json() == sample_task_response.model_dump(mode="json")
    mock_check_status.assert_called_once_with("task-123")


@pytest.mark.asyncio
@patch(
    "app.api.v1.endpoints.plugins.plugin_manager.check_plugin_install_status",
    new_callable=AsyncMock,
)
async def test_get_plugin_install_status_not_found(mock_check_status, test_client):
    """Test the get_plugin_install_status endpoint when the task is not found."""
    mock_check_status.side_effect = Exception("Not found")

    response = test_client.get("/api/v1/plugin/install/status/task-404")

    assert response.status_code == 404
    assert response.json()["detail"] == "Task not found"
    mock_check_status.assert_called_once_with("task-404")


@pytest.mark.asyncio
@patch(
    "app.api.v1.endpoints.plugins.plugin_manager.check_plugins_installed",
    new_callable=AsyncMock,
)
async def test_check_plugins_installed_mixed(mock_check, test_client):
    """Test check_plugins_installed endpoint with mixed install states."""
    mock_check.return_value = {"plugin-a": True, "plugin-b": False}

    response = test_client.post(
        "/api/v1/plugin/installed",
        json={"plugin_unique_identifiers": ["plugin-a", "plugin-b"]},
    )

    assert response.status_code == 200
    assert response.json() == {"plugin-a": True, "plugin-b": False}
    mock_check.assert_called_once_with(["plugin-a", "plugin-b"])


@pytest.mark.asyncio
@patch(
    "app.api.v1.endpoints.plugins.plugin_manager.check_plugins_installed",
    new_callable=AsyncMock,
)
async def test_check_plugins_installed_all_true(mock_check, test_client):
    """Test all plugins installed returns all True."""
    mock_check.return_value = {"a": True, "b": True}

    response = test_client.post(
        "/api/v1/plugin/installed", json={"plugin_unique_identifiers": ["a", "b"]}
    )

    assert response.status_code == 200
    assert response.json() == {"a": True, "b": True}
    mock_check.assert_called_once_with(["a", "b"])


@pytest.mark.asyncio
@patch(
    "app.api.v1.endpoints.plugins.plugin_manager.check_plugins_installed",
    new_callable=AsyncMock,
)
async def test_check_plugins_installed_all_false(mock_check, test_client):
    """Test no plugins installed returns all False."""
    mock_check.return_value = {"x": False, "y": False}

    response = test_client.post(
        "/api/v1/plugin/installed", json={"plugin_unique_identifiers": ["x", "y"]}
    )

    assert response.status_code == 200
    assert response.json() == {"x": False, "y": False}
    mock_check.assert_called_once_with(["x", "y"])


@pytest.mark.asyncio
@patch(
    "app.api.v1.endpoints.plugins.plugin_manager.check_plugins_installed",
    new_callable=AsyncMock,
)
async def test_check_plugins_installed_error(mock_check, test_client):
    """Test plugin installed check returns 500 on error."""
    mock_check.side_effect = Exception("boom")

    response = test_client.post(
        "/api/v1/plugin/installed", json={"plugin_unique_identifiers": ["fail-me"]}
    )

    assert response.status_code == 500
    assert response.json()["detail"] == "Internal server error"
    mock_check.assert_called_once_with(["fail-me"])


@pytest.mark.asyncio
@patch(
    "app.api.v1.endpoints.plugins.plugin_manager.upload_plugin_package",
    new_callable=AsyncMock,
)
async def test_upload_plugin_success(mock_upload, test_client):
    """Test the upload_plugin_package endpoint for a successful response."""
    mock_upload.return_value = {
        "unique_identifier": "plugin-123",
    }

    file_content = b"fake plugin bytes"
    response = test_client.post(
        "/api/v1/plugin/upload",
        files={
            "file": ("plugin.pkg", BytesIO(file_content), "application/octet-stream")
        },
    )

    assert response.status_code == 200
    assert response.json() == PluginUploadResponse(
        unique_identifier="plugin-123"
    ).model_dump(mode="json")
    mock_upload.assert_called_once()


@pytest.mark.asyncio
@patch(
    "app.api.v1.endpoints.plugins.plugin_manager.upload_plugin_package",
    new_callable=AsyncMock,
)
async def test_upload_plugin_failure(mock_upload, test_client):
    """Test the upload_plugin_package endpoint for a failure response."""
    mock_upload.side_effect = Exception("upload failed")

    file_content = b"bad bytes"
    response = test_client.post(
        "/api/v1/plugin/upload",
        files={
            "file": ("plugin.pkg", BytesIO(file_content), "application/octet-stream")
        },
    )

    assert response.status_code == 400
    assert response.json()["detail"] == "upload failed"
    mock_upload.assert_called_once()


@pytest.mark.asyncio
@patch(
    "app.api.v1.endpoints.plugins.plugin_manager.install_plugin_from_uploaded_pkg",
    new_callable=AsyncMock,
)
async def test_install_plugins_from_local_pkg_success(mock_local_install, test_client):
    """Test install_plugins endpoint using local pkg flag."""
    mock_local_install.return_value = "local-task-999"

    response = test_client.post(
        "/api/v1/plugin/install",
        json={"plugin_unique_identifiers": sample_plugin_ids, "from_local_pkg": True},
    )

    assert response.status_code == 200
    assert response.json() == PluginInstallResponse(
        task_id="local-task-999", all_installed=False
    ).model_dump(mode="json")
    mock_local_install.assert_called_once_with(sample_plugin_ids)


@pytest.mark.asyncio
@patch(
    "app.api.v1.endpoints.plugins.plugin_manager.install_plugin_from_uploaded_pkg",
    new_callable=AsyncMock,
)
async def test_install_plugins_from_local_pkg_failure(mock_local_install, test_client):
    """Test install_plugins endpoint when local pkg installation fails."""
    mock_local_install.side_effect = Exception("Local install error")

    response = test_client.post(
        "/api/v1/plugin/install",
        json={"plugin_unique_identifiers": sample_plugin_ids, "from_local_pkg": True},
    )

    assert response.status_code == 400
    assert response.json()["detail"] == "Local install error"
    mock_local_install.assert_called_once_with(sample_plugin_ids)

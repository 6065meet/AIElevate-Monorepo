"""Data models for plugin installation and status."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel


class PluginInstallRequest(BaseModel):
    """Request payload for installing plugins."""

    plugin_unique_identifiers: list[str]
    from_local_pkg: bool = False


class PluginTaskStatus(BaseModel):
    """Status of an individual plugin in a task."""

    plugin_unique_identifier: str
    plugin_id: str
    status: Literal["running", "success", "failed"]
    message: str | None
    icon: str | None
    labels: dict[str, str] | None


class PluginInstallResponse(BaseModel):
    """Response after initiating plugin installation."""

    task_id: str
    all_installed: bool


class PluginTaskDetails(BaseModel):
    """Detailed information about a plugin installation task."""

    id: str
    created_at: datetime
    updated_at: datetime
    status: Literal["running", "success", "failed"]
    total_plugins: int
    completed_plugins: int
    plugins: list[PluginTaskStatus]


class PluginTaskStatusResponse(BaseModel):
    """Response from checking a plugin installation task."""

    task: PluginTaskDetails


class PluginUploadResponse(BaseModel):
    """Response from uploading a plugin package."""

    unique_identifier: str

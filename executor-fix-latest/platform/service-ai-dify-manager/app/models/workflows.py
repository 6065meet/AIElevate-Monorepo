"""Data models for the Workflows API response."""

import re

from pydantic import BaseModel, Field, field_validator


class WorkflowResponse(BaseModel):
    """Data model for the Workflows API response."""

    doc_id: str = Field(..., description="The Elastic document ID of the workflow.")
    app_id: str = Field(..., description="The unique identifier of the workflow.")
    app_name: str = Field(..., description="The name of the workflow.")
    api_key: str = Field(..., description="The API key for the workflow.")
    active: bool = Field(..., description="Whether the workflow is active or not.")
    last_workflow_run_id: str | None = Field(
        ..., description="The ID of the last workflow run."
    )

    interval: str | None = Field(
        default="1h",
        description="ISO-like duration string (e.g., '5m', '1d'). Defaults to '1h'.",
    )
    terminate_after: str | None = Field(
        default="1h",
        description="Optional termination ISO-like duration string (e.g., '5m', '1d'). Defaults to null.",  # noqa
    )
    last_run_time: str | None = Field(
        default="1h",
        description="ISO 8601 timestamp of the last execution. Defaults to null.",
    )
    max_retries: int | None = Field(
        default=3, description="Maximum number of retries. Defaults to 3."
    )


class WorkflowListResponse(BaseModel):
    """Data model for the Workflows API response."""

    workflows: list[WorkflowResponse]


class WorkflowRunningResponse(BaseModel):
    """Response model for checking if a workflow is running."""

    is_running: bool = Field(
        ..., description="Whether the workflow is currently running."
    )


class WorkflowCreateRequest(BaseModel):
    """Request model for creating/importing a workflow."""

    mode: str = Field(..., description="Mode for the workflow (e.g., 'workflow')")
    yaml_content: str | None = Field(
        None, description="YAML content for the workflow definition"
    )
    yaml_url: str | None = Field(None, description="Optional URL to the workflow YAML")

    interval: str | None = Field(
        default="1h",
        description="ISO-like duration string (e.g., '5m', '1d'). Defaults to '1h'.",
    )
    terminate_after: str | None = Field(
        default=None,
        description="Optional termination ISO-like duration string (e.g., '5m', '1d'). Defaults to null.",  # noqa
    )
    max_retries: int | None = Field(
        default=3, description="Maximum number of retries. Defaults to 3."
    )

    @field_validator("interval", "terminate_after")
    @classmethod
    def validate_interval(cls, value: str) -> str:
        """Validate the interval format."""
        if not re.match(r"^\d+[smhd]$", value):
            raise ValueError("Invalid interval format. Use format like '5m', '2d'.")
        return value

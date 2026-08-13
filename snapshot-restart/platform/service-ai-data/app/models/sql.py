# app/models/sql_runner.py
"""Pydantic models for internal read-only SQL runner endpoints."""

from typing import Any

from pydantic import BaseModel, Field


class SQLRunRequest(BaseModel):
    """Request to execute a read-only SQL query against a configured SQL connection."""

    connection_id: str = Field(
        ...,
        min_length=1,
        max_length=200,
        description="Connections Service connection ID (must be SQL type).",
    )

    sql: str = Field(
        ...,
        min_length=1,
        max_length=100_000,
        description="Single read-only SQL statement. Use named bind params like :start_date.",  # noqa
    )

    params: dict[str, Any] = Field(
        default_factory=dict,
        description="Bind parameters for :param placeholders. Values only (no identifiers).",  # noqa
    )

    limit: int = Field(
        default=5000,
        ge=1,
        le=50_000,
        description="Maximum rows to return (server-side hard capped too).",
    )

    timeout_ms: int = Field(
        default=10_000,
        ge=100,
        le=60_000,
        description="Statement timeout in ms (best-effort, dialect-specific).",
    )

    explain: bool = Field(
        default=False,
        description="If true, returns an EXPLAIN/plan output (best-effort; may be disabled per dialect).",  # noqa
    )


class SQLRunResponse(BaseModel):
    """Response from a SQL run."""

    rowcount: int
    columns: list[str]
    rows: list[dict[str, Any]]
    truncated: bool = False


class MessageResponse(BaseModel):
    """Generic message response."""

    message: str

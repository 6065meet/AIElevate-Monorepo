"""Pydantic models for feature flag facade API."""

from typing import Any

from pydantic import BaseModel, Field


class EvaluateFlagRequest(BaseModel):
    """Request payload for a single flag evaluation."""

    flag_key: str
    default: Any = None
    context: dict[str, Any] = Field(default_factory=dict)


class EvaluateFlagResponse(BaseModel):
    """Response payload for a single flag evaluation."""

    flag_key: str
    value: Any
    source: str
    reason: dict[str, Any] | None = None


class EvaluateFlagsBatchRequest(BaseModel):
    """Request payload for batch flag evaluations."""

    evaluations: list[EvaluateFlagRequest]


class EvaluateFlagsBatchResponse(BaseModel):
    """Response payload for batch flag evaluations."""

    results: list[EvaluateFlagResponse]


class ServiceHealthResponse(BaseModel):
    """Health endpoint response payload."""

    status: str
    ld_initialized: bool

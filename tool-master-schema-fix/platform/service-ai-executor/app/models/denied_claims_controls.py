"""API models for denied-claims runtime controls."""

from __future__ import annotations

from pydantic import BaseModel, Field


class DeniedClaimsControlsUpdate(BaseModel):
    """Partial update request for denied-claims runtime controls."""

    max_concurrent: int | None = Field(default=None, ge=0)
    scheduler_enabled: bool | None = None
    dispatch_enabled: bool | None = None
    sweep_interval_minutes: int | None = Field(default=None, ge=1)

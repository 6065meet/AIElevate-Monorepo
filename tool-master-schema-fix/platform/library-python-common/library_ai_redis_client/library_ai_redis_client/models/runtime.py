"""Runtime coordination model objects for Redis-backed execution ownership."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Literal

ExecutionRuntimeState = Literal["queued", "dispatched", "running"]


@dataclass(frozen=True, slots=True)
class ExecutionRuntimeRecord:
    """Live execution ownership record for one pipeline subject."""

    pipeline: str
    subject_type: str
    subject_id: str
    state: ExecutionRuntimeState
    owner_service: str
    owner_token: str
    owner_instance_id: str | None = None
    execution_id: str | None = None
    connection_id: str | None = None
    trigger_source: str | None = None
    queued_at: str | None = None
    dispatched_at: str | None = None
    running_at: str | None = None
    updated_at: str | None = None
    metadata: dict[str, Any] | None = None


@dataclass(frozen=True, slots=True)
class ExecutionRuntimeTransitionResult:
    """Result of a runtime ownership transition attempt."""

    accepted: bool
    reason: str
    record: ExecutionRuntimeRecord | None = None

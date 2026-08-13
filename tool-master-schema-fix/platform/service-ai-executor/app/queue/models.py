"""Models for executor queue-service mode."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Literal

QueueClass = Literal["fresh", "rerun"]
WorkerOutcome = Literal["success", "skipped", "failed"]


@dataclass(frozen=True, slots=True)
class EnqueueResult:
    """Result of an enqueue attempt."""

    accepted: bool
    reason: str
    org_id: str


@dataclass(frozen=True, slots=True)
class SweepResult:
    """Result of an enqueue sweep."""

    started: bool
    enqueued: int
    skipped: int
    reason: str = ""


@dataclass(frozen=True, slots=True)
class QueueExecutionItem:
    """One dequeued executor work item."""

    org_id: str
    queue_class: QueueClass
    owner_id: str
    payload: dict[str, Any]


@dataclass(frozen=True, slots=True)
class WorkerRunResult:
    """Normalized executor worker result for one org attempt."""

    outcome: WorkerOutcome
    reason: str | None = None

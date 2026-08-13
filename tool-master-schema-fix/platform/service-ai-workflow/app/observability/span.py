"""Execution tracing span objects."""

from __future__ import annotations

from datetime import UTC, datetime
from time import monotonic
from typing import Any

from haystack.tracing import Span


class ExecutionSpan(Span):
    """Wrapper around step execution data that implements Haystack's Span interface."""

    def __init__(self, step_uuid: str, step_name: str) -> None:
        """Initialize a span for tracking a single execution step."""
        self.step_uuid = step_uuid
        self.step_name = step_name
        self.tags: dict[str, Any] = {}
        self.started_at = datetime.now(UTC)
        self.finished_at: datetime | None = None
        self._started_monotonic = monotonic()
        self.duration_ms: int | None = None

    def set_tag(self, key: str, value: Any) -> None:
        """Store a tag on this span."""
        self.tags[key] = value

    def set_tags(self, tags: dict[str, Any]) -> None:
        """Store multiple tags on this span."""
        self.tags.update(tags)

    def finish(self) -> None:
        """Finalize timestamps for this span once terminal state is known."""
        self.finished_at = datetime.now(UTC)
        self.duration_ms = max(0, int((monotonic() - self._started_monotonic) * 1000))

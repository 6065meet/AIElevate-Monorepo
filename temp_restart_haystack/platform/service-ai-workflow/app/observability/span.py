"""Execution tracing span objects."""

from __future__ import annotations

from typing import Any

from haystack.tracing import Span


class ExecutionSpan(Span):
    """Wrapper around step execution data that implements Haystack's Span interface."""

    def __init__(self, step_uuid: str, step_name: str) -> None:
        """Initialize a span for tracking a single execution step."""
        self.step_uuid = step_uuid
        self.step_name = step_name
        self.tags: dict[str, Any] = {}

    def set_tag(self, key: str, value: Any) -> None:
        """Store a tag on this span."""
        self.tags[key] = value

    def set_tags(self, tags: dict[str, Any]) -> None:
        """Store multiple tags on this span."""
        self.tags.update(tags)

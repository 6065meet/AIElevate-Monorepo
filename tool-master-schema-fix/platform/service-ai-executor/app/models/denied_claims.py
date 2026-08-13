"""Denied-claims executor domain models."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Literal


@dataclass(frozen=True, slots=True)
class ConnectionRunResult:
    """Normalized result for one executor connection attempt."""

    outcome: Literal["ready", "success", "skipped", "failed"]
    reason: str | None = None
    execution_id: str | None = None

"""Queue and state model objects for Redis-backed coordination."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Literal

QueueMembershipState = Literal["queued", "running"]


@dataclass(frozen=True, slots=True)
class QueueMembershipRecord:
    """Active membership record for one logical queue item."""

    item_id: str
    state: QueueMembershipState
    queue_name: str | None = None
    owner_id: str | None = None
    metadata: dict[str, Any] | None = None


@dataclass(frozen=True, slots=True)
class QueueStateEnvelope:
    """Typed wrapper for structured Redis-backed state payloads."""

    item_id: str
    payload: dict[str, Any]

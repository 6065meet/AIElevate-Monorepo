"""BTG request state machine with transition enforcement and audit logging."""

from fastapi import Depends
from library_ai_logging.logging_config import setup_logging

from app.clients.virgo_data_client import VirgoDataClient, get_virgo_data_client
from app.core.config import settings

logger = setup_logging(settings.service_name)

# Valid state transitions for BTG requests.
# Keys are current states; values are the set of allowed target states.
VALID_TRANSITIONS: dict[str, set[str]] = {
    "PENDING": {"APPROVED", "DECLINED", "CLOSED", "EXPIRED"},
    "APPROVED": {"ACTIVE", "FAILED", "CLOSED"},
    "ACTIVE": {"CLOSED", "AUTO_EXPIRED"},
}

# States from which no further transitions are permitted.
TERMINAL_STATES: set[str] = {"DECLINED", "EXPIRED", "FAILED", "CLOSED", "AUTO_EXPIRED"}

# Maps (from_state, to_state) pairs to audit log event_type strings.
# None as from_state represents the initial SUBMITTED event.
TRANSITION_EVENT_MAP: dict[tuple[str | None, str], str] = {
    (None, "PENDING"): "SUBMITTED",
    ("PENDING", "APPROVED"): "APPROVED",
    ("PENDING", "DECLINED"): "DECLINED",
    ("PENDING", "CLOSED"): "CANCELLED",
    ("PENDING", "EXPIRED"): "EXPIRED",
    ("APPROVED", "ACTIVE"): "ACCESS_GRANTED",
    ("APPROVED", "CLOSED"): "CANCELLED",
    ("APPROVED", "FAILED"): "ACCESS_GRANT_FAILED",
    ("ACTIVE", "CLOSED"): "CLOSED",
    ("ACTIVE", "AUTO_EXPIRED"): "AUTO_EXPIRED",
}


class InvalidTransition(Exception):
    """Raised when a state transition is not allowed."""

    def __init__(self, from_state: str, to_state: str):
        self.from_state = from_state
        self.to_state = to_state
        super().__init__(f"Invalid transition: {from_state} → {to_state}")


class BTGStateMachine:
    """Enforces BTG request state transitions and writes audit log entries."""

    def __init__(self, data_client: VirgoDataClient):
        self._data_client = data_client

    async def transition(
        self,
        btg_request_id: str,
        from_state: str,
        to_state: str,
        actor_user_id: str | None = None,
        context: dict | None = None,
    ) -> dict:
        """Execute a state transition with validation and audit logging.

        Args:
            btg_request_id: UUID of the BTG request.
            from_state: Current state of the request.
            to_state: Desired target state.
            actor_user_id: UUID of the user performing the transition
                (None for system actions).
            context: Optional JSON context for the audit log entry.

        Returns:
            The updated BTG request dict from the data service.

        Raises:
            InvalidTransition: If the transition is not valid per VALID_TRANSITIONS,
                or if from_state is a terminal state.

        """
        # Terminal state guard (STAT-04)
        if from_state in TERMINAL_STATES:
            raise InvalidTransition(from_state, to_state)

        # Valid transition check (STAT-01)
        allowed = VALID_TRANSITIONS.get(from_state, set())
        if to_state not in allowed:
            raise InvalidTransition(from_state, to_state)

        # Update BTG request status via data service PATCH
        updated_request = await self._data_client.patch_entity(
            "btg_request",
            btg_request_id,
            {"status": to_state},
        )

        # Write audit log entry (STAT-02)
        event_type = TRANSITION_EVENT_MAP.get(
            (from_state, to_state), f"{from_state}_TO_{to_state}"
        )
        await self._data_client.create_entity(
            "btg_audit_log",
            {
                "btg_request_id": btg_request_id,
                "actor_user_id": actor_user_id,
                "from_state": from_state,
                "to_state": to_state,
                "event_type": event_type,
                "context": context,
            },
        )

        logger.info(
            "BTG state transition completed",
            btg_request_id=btg_request_id,
            from_state=from_state,
            to_state=to_state,
            event_type=event_type,
        )

        return updated_request


def get_btg_state_machine(
    data_client: VirgoDataClient = Depends(get_virgo_data_client),
) -> BTGStateMachine:
    """FastAPI dependency for BTG state machine."""
    return BTGStateMachine(data_client)

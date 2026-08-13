import re
from typing import Tuple
from .exceptions import AthenaFHIRValidationError

ENCOUNTER_ID_PATTERN = re.compile(r"^a-(\d+)\.E-(\d+)$")


def validate_logical_id(logical_id: str) -> None:
    """Validate that a caller-supplied logical ID is a non-empty string."""
    if not logical_id or not isinstance(logical_id, str):
        raise AthenaFHIRValidationError(
            f"Invalid logical ID: {logical_id}. Must be a non-empty string."
        )


def build_encounter_id(practice_id: str | int, encounter_id: str | int) -> str:
    """Build an Athena Encounter logical ID from practice and encounter ID."""
    return f"a-{practice_id}.E-{encounter_id}"


def parse_encounter_id(logical_id: str) -> Tuple[str, str]:
    """
    Parse an Athena Encounter logical ID into (practice_id, encounter_id).

    Raises:
        AthenaFHIRValidationError: If the format is invalid.
    """
    validate_logical_id(logical_id)
    match = ENCOUNTER_ID_PATTERN.match(logical_id)
    if not match:
        raise AthenaFHIRValidationError(
            f"Invalid Encounter logical ID format: {logical_id}. "
            f"Expected format: a-{{practice_id}}.E-{{encounter_id}}"
        )
    return match.group(1), match.group(2)

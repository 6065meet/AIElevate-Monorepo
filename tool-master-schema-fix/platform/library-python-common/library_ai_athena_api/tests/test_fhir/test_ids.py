import pytest
from library_ai_athena_api.fhir.ids import (
    validate_logical_id,
    build_encounter_id,
    parse_encounter_id,
)
from library_ai_athena_api.fhir.exceptions import AthenaFHIRValidationError


def test_validate_logical_id():
    validate_logical_id("123")
    validate_logical_id("a-123.E-456")
    with pytest.raises(AthenaFHIRValidationError):
        validate_logical_id("")
    with pytest.raises(AthenaFHIRValidationError):
        validate_logical_id(None)  # type: ignore


def test_build_encounter_id():
    assert build_encounter_id("195900", "12345") == "a-195900.E-12345"
    assert build_encounter_id(195900, 12345) == "a-195900.E-12345"


def test_parse_encounter_id():
    practice_id, encounter_id = parse_encounter_id("a-195900.E-12345")
    assert practice_id == "195900"
    assert encounter_id == "12345"

    with pytest.raises(AthenaFHIRValidationError):
        parse_encounter_id("12345")
    with pytest.raises(AthenaFHIRValidationError):
        parse_encounter_id("a-195900.12345")

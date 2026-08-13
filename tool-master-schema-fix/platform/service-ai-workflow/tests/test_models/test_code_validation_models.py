"""Tests for the code validation Pydantic models."""

import pytest
from pydantic import ValidationError

from app.models.code_validation import (
    CodeMetadata,
    EnrichedServiceLineData,
    PreparedCodeInput,
)


def test_code_metadata_requires_fields():
    """Require code, type, and description."""
    with pytest.raises(ValidationError):
        CodeMetadata()  # type: ignore[call-arg]


def test_code_metadata_defaults_source():
    """Default source to 'es'."""
    m = CodeMetadata(code="99213", type="CPT4", description="Office visit")
    assert m.source == "es"


def test_code_metadata_rejects_extra_fields():
    """Reject extra fields due to extra='forbid'."""
    with pytest.raises(ValidationError):
        CodeMetadata(  # type: ignore[arg-type]
            code="99213",
            type="CPT4",
            description="Office visit",
            extra_field="nope",
        )


def test_enriched_service_line_data_requires_core_fields():
    """Require svc_line_id, created_at, and claim_id."""
    with pytest.raises(ValidationError):
        EnrichedServiceLineData()  # type: ignore[call-arg]


def test_enriched_service_line_data_defaults_optionals():
    """Default optional fields and dicts/lists."""
    e = EnrichedServiceLineData(
        svc_line_id="01",
        created_at="2024-01-01T00:00:00Z",
        claim_id="C1",
    )
    assert e.original_dx_codes == []
    assert e.original_cpt is None
    assert e.dx_metadata == {}
    assert e.cpt_metadata is None


def test_enriched_service_line_data_accepts_metadata_models():
    """Accept nested CodeMetadata for dx/cpt metadata."""
    dx_meta = CodeMetadata(code="I10", type="ICD10", description="Hypertension")
    cpt_meta = CodeMetadata(code="99214", type="CPT4", description="Office visit")

    e = EnrichedServiceLineData(
        svc_line_id="01",
        created_at="2024-01-01T00:00:00Z",
        claim_id="C1",
        original_dx_codes=["I10"],
        original_cpt="99214",
        dx_metadata={"I10": dx_meta},
        cpt_metadata=cpt_meta,
    )

    assert e.dx_metadata["I10"].description == "Hypertension"
    assert e.cpt_metadata is not None
    assert e.cpt_metadata.code == "99214"


def test_enriched_service_line_data_rejects_extra_fields():
    """Reject extra fields due to extra='forbid'."""
    with pytest.raises(ValidationError):
        EnrichedServiceLineData(  # type: ignore[arg-type]
            svc_line_id="01",
            created_at="2024-01-01T00:00:00Z",
            claim_id="C1",
            extra_field="nope",
        )


def test_prepared_code_input_defaults_lists():
    """Default dx and cpt to empty lists."""
    p = PreparedCodeInput()
    assert p.dx == []
    assert p.cpt == []


def test_prepared_code_input_accepts_values():
    """Accept dx and cpt list values."""
    p = PreparedCodeInput(dx=["I10", "E78.2"], cpt=["99214"])
    assert p.dx == ["I10", "E78.2"]
    assert p.cpt == ["99214"]


def test_prepared_code_input_rejects_extra_fields():
    """Reject extra fields due to extra='forbid'."""
    with pytest.raises(ValidationError):
        PreparedCodeInput(dx=["I10"], cpt=["99214"], extra_field="nope")  # type: ignore[arg-type]

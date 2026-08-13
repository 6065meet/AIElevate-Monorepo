"""Tests for the clinical evidence Pydantic models."""

import pytest
from pydantic import ValidationError

from app.models.clinical_evidence import (
    ClinicalEvidenceBundle,
    MergedClinicalContext,
    NoteLocation,
    ServiceLineEvidence,
)


def test_note_location_accepts_optional_fields():
    """Create NoteLocation with optional fields."""
    nl = NoteLocation(
        source="HOPI", encounter_id="E1", date="2024-10-08", section="HPI"
    )
    assert nl.source == "HOPI"
    assert nl.encounter_id == "E1"
    assert nl.date == "2024-10-08"
    assert nl.section == "HPI"


def test_note_location_allows_none_fields():
    """Create NoteLocation with all fields omitted."""
    nl = NoteLocation()
    assert nl.source is None
    assert nl.encounter_id is None
    assert nl.date is None
    assert nl.section is None


def test_service_line_evidence_requires_required_fields():
    """Raise ValidationError when required fields are missing."""
    with pytest.raises(ValidationError):
        ServiceLineEvidence()  # type: ignore[call-arg]


def test_service_line_evidence_defaults_dx_codes_and_optional_fields():
    """Default dx_codes and allow optional fields."""
    sle = ServiceLineEvidence(
        svc_line_id="01",
        clinical_snippet="Patient reports chest pain.",
        supports_service=True,
    )
    assert sle.svc_line_id == "01"
    assert sle.dx_codes == []
    assert sle.cpt is None
    assert sle.policy_criterion is None
    assert sle.note_location is None
    assert sle.supports_service is True
    assert sle.supports_appeal is None
    assert sle.confidence is None


def test_service_line_evidence_validates_confidence_bounds():
    """Validate confidence is between 0 and 1 inclusive."""
    with pytest.raises(ValidationError):
        ServiceLineEvidence(
            svc_line_id="01",
            clinical_snippet="Snippet",
            supports_service=True,
            confidence=-0.01,
        )
    with pytest.raises(ValidationError):
        ServiceLineEvidence(
            svc_line_id="01",
            clinical_snippet="Snippet",
            supports_service=True,
            confidence=1.01,
        )

    sle = ServiceLineEvidence(
        svc_line_id="01",
        clinical_snippet="Snippet",
        supports_service=True,
        confidence=0.0,
    )
    assert sle.confidence == 0.0


def test_service_line_evidence_embeds_note_location():
    """Accept a nested NoteLocation model."""
    sle = ServiceLineEvidence(
        svc_line_id="01",
        clinical_snippet="Objective findings noted.",
        supports_service=False,
        note_location=NoteLocation(source="Physical Exam", date="2024-10-08"),
    )
    assert sle.note_location is not None
    assert sle.note_location.source == "Physical Exam"
    assert sle.note_location.date == "2024-10-08"


def test_clinical_evidence_bundle_requires_claim_id_and_source():
    """Raise ValidationError when claim_id or source is missing."""
    with pytest.raises(ValidationError):
        ClinicalEvidenceBundle(source="hopi")
    with pytest.raises(ValidationError):
        ClinicalEvidenceBundle(claim_id="C1")


def test_clinical_evidence_bundle_defaults_service_line_evidence():
    """Default service_line_evidence to empty list."""
    ceb = ClinicalEvidenceBundle(claim_id="C1", source="hopi")
    assert ceb.claim_id == "C1"
    assert ceb.source == "hopi"
    assert ceb.narrative_summary is None
    assert ceb.service_line_evidence == []


def test_clinical_evidence_bundle_rejects_extra_fields():
    """Reject extra fields due to extra='forbid'."""
    with pytest.raises(ValidationError):
        ClinicalEvidenceBundle(claim_id="C1", source="hopi", extra_field="nope")


def test_clinical_evidence_bundle_accepts_service_line_evidence_entries():
    """Accept a list of ServiceLineEvidence."""
    ceb = ClinicalEvidenceBundle(
        claim_id="C1",
        source="dap",
        narrative_summary="Chronic condition with objective findings.",
        service_line_evidence=[
            ServiceLineEvidence(
                svc_line_id="01",
                cpt="99214",
                dx_codes=["I10"],
                policy_criterion="Medical necessity",
                clinical_snippet="Hypertension poorly controlled.",
                supports_service=True,
                supports_appeal=True,
                confidence=0.8,
            )
        ],
    )
    assert ceb.service_line_evidence[0].svc_line_id == "01"
    assert ceb.service_line_evidence[0].confidence == 0.8


def test_merged_clinical_context_requires_claim_id():
    """Raise ValidationError when claim_id is missing."""
    with pytest.raises(ValidationError):
        MergedClinicalContext()


def test_merged_clinical_context_defaults_service_line_evidence():
    """Default service_line_evidence to empty list."""
    mcc = MergedClinicalContext(claim_id="C1")
    assert mcc.claim_id == "C1"
    assert mcc.overall_clinical_summary is None
    assert mcc.service_line_evidence == []


def test_merged_clinical_context_rejects_extra_fields():
    """Reject extra fields due to extra='forbid'."""
    with pytest.raises(ValidationError):
        MergedClinicalContext(claim_id="C1", extra_field="nope")

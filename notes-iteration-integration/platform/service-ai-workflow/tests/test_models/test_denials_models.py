"""Tests for the denial synthesis Pydantic models."""

import pytest
from pydantic import ValidationError

from app.models.denial import ClaimLevelDenial, Denial, DeniedServiceLine


def test_claim_level_denial_requires_summary():
    """Require summary for ClaimLevelDenial."""
    with pytest.raises(ValidationError):
        ClaimLevelDenial()  # type: ignore[call-arg]


def test_claim_level_denial_normalizes_list_fields_from_none():
    """Normalize list fields to [] when input is None."""
    m = ClaimLevelDenial(
        summary="Denied due to missing documentation.",
        secondary_denial_categories=None,  # type: ignore[arg-type]
        payer_denial_codes=None,  # type: ignore[arg-type]
    )
    assert m.secondary_denial_categories == []
    assert m.payer_denial_codes == []


def test_claim_level_denial_normalizes_list_fields_from_scalar():
    """Normalize list fields to [scalar] when input is scalar."""
    m = ClaimLevelDenial(
        summary="Denied.",
        secondary_denial_categories="coverage",  # type: ignore[arg-type]
        payer_denial_codes="CO-50",  # type: ignore[arg-type]
    )
    assert m.secondary_denial_categories == ["coverage"]
    assert m.payer_denial_codes == ["CO-50"]


def test_claim_level_denial_validates_confidence_bounds():
    """Validate confidence is between 0 and 1 inclusive."""
    with pytest.raises(ValidationError):
        ClaimLevelDenial(summary="Denied.", confidence=-0.01)
    with pytest.raises(ValidationError):
        ClaimLevelDenial(summary="Denied.", confidence=1.01)

    m = ClaimLevelDenial(summary="Denied.", confidence=0.0)
    assert m.confidence == 0.0


def test_denied_service_line_requires_fields():
    """Require svc_line_id and payer_denial_text."""
    with pytest.raises(ValidationError):
        DeniedServiceLine()  # type: ignore[call-arg]
    with pytest.raises(ValidationError):
        DeniedServiceLine(svc_line_id="01")  # type: ignore[call-arg]


def test_denied_service_line_normalizes_list_fields_from_none():
    """Normalize list fields to [] when input is None."""
    dsl = DeniedServiceLine(
        svc_line_id="01",
        payer_denial_text="Denied: missing modifier.",
        modifiers=None,  # type: ignore[arg-type]
        payer_denial_codes=None,  # type: ignore[arg-type]
        hypothesized_root_causes=None,  # type: ignore[arg-type]
        support_needed=None,  # type: ignore[arg-type]
    )
    assert dsl.modifiers == []
    assert dsl.payer_denial_codes == []
    assert dsl.hypothesized_root_causes == []
    assert dsl.support_needed == []


def test_denied_service_line_normalizes_list_fields_from_scalar():
    """Normalize list fields to [scalar] when input is scalar."""
    dsl = DeniedServiceLine(
        svc_line_id="01",
        payer_denial_text="Denied.",
        modifiers="59",  # type: ignore[arg-type]
        payer_denial_codes="CO-50",  # type: ignore[arg-type]
        hypothesized_root_causes="No auth",  # type: ignore[arg-type]
        support_needed="Submit auth",  # type: ignore[arg-type]
    )
    assert dsl.modifiers == ["59"]
    assert dsl.payer_denial_codes == ["CO-50"]
    assert dsl.hypothesized_root_causes == ["No auth"]
    assert dsl.support_needed == ["Submit auth"]


def test_denied_service_line_validates_confidence_bounds():
    """Validate confidence is between 0 and 1 inclusive."""
    with pytest.raises(ValidationError):
        DeniedServiceLine(
            svc_line_id="01",
            payer_denial_text="Denied.",
            confidence=-0.01,
        )
    with pytest.raises(ValidationError):
        DeniedServiceLine(
            svc_line_id="01",
            payer_denial_text="Denied.",
            confidence=1.01,
        )

    dsl = DeniedServiceLine(
        svc_line_id="01",
        payer_denial_text="Denied.",
        confidence=1.0,
    )
    assert dsl.confidence == 1.0


def test_denial_requires_claim_id_and_claim_level():
    """Require claim_id and claim_level for Denial."""
    with pytest.raises(ValidationError):
        Denial()  # type: ignore[call-arg]
    with pytest.raises(ValidationError):
        Denial(claim_id="C1")  # type: ignore[call-arg]


def test_denial_normalizes_denied_service_lines_from_none():
    """Normalize denied_service_lines to [] when input is None."""
    denial = Denial(
        claim_id="C1",
        claim_level=ClaimLevelDenial(summary="Denied."),
        denied_service_lines=None,  # type: ignore[arg-type]
    )
    assert denial.denied_service_lines == []


def test_denial_accepts_denied_service_lines_list():
    """Accept a list of DeniedServiceLine entries."""
    denial = Denial(
        claim_id="C1",
        claim_level=ClaimLevelDenial(summary="Denied."),
        denied_service_lines=[
            DeniedServiceLine(
                svc_line_id="01",
                cpt="99214",
                payer_denial_text="Denied: duplicate.",
                payer_denial_codes=["CO-18"],
            )
        ],
    )
    assert denial.denied_service_lines[0].svc_line_id == "01"
    assert denial.denied_service_lines[0].payer_denial_codes == ["CO-18"]

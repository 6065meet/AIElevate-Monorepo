"""Tests for the service line remediation and formatting Pydantic models."""

import pytest
from pydantic import ValidationError

from app.models.service_line import (
    CodeSuggestion,
    DocumentationAction,
    LeadServiceLineAnalysis,
    ServiceLineAnalysis,
    ServiceLineDiagnosis,
    ServiceLineOutput,
    ServiceLinePayment,
    ServiceLineProcedure,
)


def test_code_suggestion_requires_fields():
    """Require code_type and action for CodeSuggestion."""
    with pytest.raises(ValidationError):
        CodeSuggestion()


def test_code_suggestion_allows_optional_fields():
    """Allow optional original_code, suggested_code, and reason."""
    cs = CodeSuggestion(
        code_type="CPT",
        action="replace",
        original_code="99214",
        suggested_code="99213",
        reason="Downcode based on documentation.",
    )
    assert cs.code_type == "CPT"
    assert cs.action == "replace"
    assert cs.original_code == "99214"
    assert cs.suggested_code == "99213"
    assert cs.reason == "Downcode based on documentation."


def test_code_suggestion_rejects_extra_fields():
    """Reject extra fields due to extra='forbid'."""
    with pytest.raises(ValidationError):
        CodeSuggestion(  # type: ignore[arg-type]
            code_type="CPT",
            action="add",
            extra_field="nope",
        )


def test_documentation_action_requires_description():
    """Require description for DocumentationAction."""
    with pytest.raises(ValidationError):
        DocumentationAction()


def test_documentation_action_allows_responsible_party():
    """Allow optional responsible_party for DocumentationAction."""
    da = DocumentationAction(
        description="Include progress note documenting symptoms.",
        responsible_party="provider",
    )
    assert da.description.startswith("Include progress note")
    assert da.responsible_party == "provider"


def test_documentation_action_rejects_extra_fields():
    """Reject extra fields due to extra='forbid'."""
    with pytest.raises(ValidationError):
        DocumentationAction(  # type: ignore[arg-type]
            description="Need note.",
            extra_field="nope",
        )


def test_service_line_output_requires_required_fields():
    """Require core fields for ServiceLineOutput."""
    with pytest.raises(ValidationError):
        ServiceLineOutput()


def test_service_line_output_accepts_nested_items():
    """Accept nested submodels and optional analysis."""
    slo = ServiceLineOutput(
        analysis=ServiceLineAnalysis(
            instructions="Add modifier 25 to separate E/M.",
            rationale="Documentation supports distinct E/M.",
        ),
        confidence_score=0.72,
        diagnosis=[
            ServiceLineDiagnosis(
                description="Essential hypertension",
                type="ICD-10",
                value="I10",
            )
        ],
        payment=ServiceLinePayment(
            allowed_amount=120.0,
            billed_amount=180.0,
            denied_amount=60.0,
            paid_amount=60.0,
            potential_amount=60.0,
        ),
        procedure=ServiceLineProcedure(
            description="Office/outpatient visit, established",
            type="CPT",
            value="99214",
        ),
        summary="Add modifier 25 and resubmit with documentation.",
    )

    assert slo.analysis is not None
    assert slo.analysis.instructions.startswith("Add modifier 25")
    assert slo.diagnosis[0].value == "I10"
    assert slo.payment.denied_amount == 60.0
    assert slo.procedure.value == "99214"


def test_service_line_output_rejects_extra_fields():
    """Reject extra fields due to extra='forbid'."""
    with pytest.raises(ValidationError):
        ServiceLineOutput(  # type: ignore[call-arg]
            confidence_score=0.4,
            diagnosis=[
                ServiceLineDiagnosis(
                    description="Essential hypertension",
                    type="ICD-10",
                    value="I10",
                )
            ],
            payment=ServiceLinePayment(
                allowed_amount=10.0,
                billed_amount=10.0,
                denied_amount=0.0,
                paid_amount=10.0,
                potential_amount=0.0,
            ),
            procedure=ServiceLineProcedure(
                description="Test procedure",
                type="CPT",
                value="99213",
            ),
            summary="OK.",
            extra_field="nope",
        )


def test_lead_service_line_analysis_requires_text():
    """Require text for LeadServiceLineAnalysis."""
    with pytest.raises(ValidationError):
        LeadServiceLineAnalysis()


def test_lead_service_line_analysis_rejects_extra_fields():
    """Reject extra fields due to extra='forbid'."""
    with pytest.raises(ValidationError):
        LeadServiceLineAnalysis(text="Analysis.", extra_field="nope")


def test_service_line_analysis_requires_fields():
    """Require instructions and rationale for ServiceLineAnalysis."""
    with pytest.raises(ValidationError):
        ServiceLineAnalysis()


def test_service_line_analysis_rejects_extra_fields():
    """Reject extra fields due to extra='forbid'."""
    with pytest.raises(ValidationError):
        ServiceLineAnalysis(
            instructions="Do X.",
            rationale="Because Y.",
            extra_field="nope",
        )


def test_service_line_diagnosis_requires_fields():
    """Require description, type, and value for ServiceLineDiagnosis."""
    with pytest.raises(ValidationError):
        ServiceLineDiagnosis()


def test_service_line_diagnosis_rejects_extra_fields():
    """Reject extra fields due to extra='forbid'."""
    with pytest.raises(ValidationError):
        ServiceLineDiagnosis(
            description="Essential hypertension",
            type="ICD-10",
            value="I10",
            extra_field="nope",
        )


def test_service_line_payment_requires_fields():
    """Require all payment fields for ServiceLinePayment."""
    with pytest.raises(ValidationError):
        ServiceLinePayment()


def test_service_line_payment_rejects_negative_amounts():
    """Reject negative payment values due to ge=0."""
    with pytest.raises(ValidationError):
        ServiceLinePayment(
            allowed_amount=-1.0,
            billed_amount=10.0,
            denied_amount=0.0,
            paid_amount=10.0,
            potential_amount=0.0,
        )


def test_service_line_procedure_requires_fields():
    """Require description, type, and value for ServiceLineProcedure."""
    with pytest.raises(ValidationError):
        ServiceLineProcedure()


def test_service_line_procedure_rejects_extra_fields():
    """Reject extra fields due to extra='forbid'."""
    with pytest.raises(ValidationError):
        ServiceLineProcedure(
            description="Office visit",
            type="CPT",
            value="99213",
            extra_field="nope",
        )

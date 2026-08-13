"""Tests for deterministic claim-level general provisions evaluator."""

from app.pipelines.process_single_claim_enhanced.service_lines.general_provisions import (  # noqa: E501
    ClaimProvisionFacts,
    evaluate_general_provisions,
)


def _facts(**overrides):
    base = ClaimProvisionFacts(
        claim_id="claim-1",
        contract_id="contract-1",
        payer_id="payer-1",
        organization_id="org-1",
        service_date="2026-01-01",
        submission_date="2026-01-15",
        payment_date="2026-02-01",
        total_billed=500.0,
        total_allowed=300.0,
        total_paid=100.0,
        denied_line_count=1,
        modifier_required_missing_count=0,
        modifier_coding_invalid_count=0,
    )
    for key, value in overrides.items():
        setattr(base, key, value)
    return base


def test_evaluate_general_provisions_timely_filing_compliant():
    """Timely filing is compliant when submission is inside threshold."""
    out = evaluate_general_provisions(
        facts=_facts(),
        contract_provisions=[
            {
                "provision_type": "timely_filing",
                "provision_name": "Timely Filing",
                "threshold": "180 days",
            }
        ],
    )

    assert out["deterministic"] is True
    assert out["overall_compliance"] == "compliant"
    finding = out["provision_findings"][0]
    assert finding["provision_type"] == "timely_filing"
    assert finding["compliance_status"] == "compliant"
    assert finding["triggered"] is False


def test_evaluate_general_provisions_stop_loss_requires_review_when_exceeded():
    """Stop-loss over threshold should trigger deterministic review state."""
    out = evaluate_general_provisions(
        facts=_facts(total_billed=1000.0),
        contract_provisions=[
            {
                "provision_type": "stop_loss",
                "provision_name": "Stop Loss",
                "threshold_amount": 500.0,
            }
        ],
    )

    assert out["overall_compliance"] == "requires_review"
    finding = out["provision_findings"][0]
    assert finding["provision_type"] == "stop_loss"
    assert finding["triggered"] is True
    assert finding["compliance_status"] == "requires_review"


def test_evaluate_general_provisions_underpayment_non_compliant_when_window_expired():
    """Expired appeal window should be marked non-compliant."""
    out = evaluate_general_provisions(
        facts=_facts(payment_date="2024-01-01"),
        contract_provisions=[
            {
                "provision_type": "underpayment_appeal",
                "provision_name": "Underpayment Appeal",
                "appeal_window_days": 180,
            }
        ],
    )

    assert out["overall_compliance"] == "non_compliant"
    finding = out["provision_findings"][0]
    assert finding["provision_type"] == "underpayment_appeal"
    assert finding["compliance_status"] == "non_compliant"
    assert finding["triggered"] is True


def test_evaluate_general_provisions_underpayment_requires_review_when_data_missing():
    """Missing appeal inputs should not trigger and should require review."""
    out = evaluate_general_provisions(
        facts=_facts(payment_date=None),
        contract_provisions=[
            {
                "provision_type": "underpayment_appeal",
                "provision_name": "Underpayment Appeal",
                "appeal_window_days": 180,
            }
        ],
    )

    assert out["overall_compliance"] == "requires_review"
    finding = out["provision_findings"][0]
    assert finding["provision_type"] == "underpayment_appeal"
    assert finding["compliance_status"] == "requires_review"
    assert finding["triggered"] is False


def test_billing_limitation_requires_review_for_denied_lines():
    """Denied lines should trigger billing-limitation review."""
    out = evaluate_general_provisions(
        facts=_facts(denied_line_count=2),
        contract_provisions=[
            {
                "provision_type": "billing_limitation",
                "provision_name": "Billing Limitation",
            }
        ],
    )

    assert out["overall_compliance"] == "requires_review"
    finding = out["provision_findings"][0]
    assert finding["provision_type"] == "billing_limitation"
    assert finding["triggered"] is True
    assert finding["compliance_status"] == "requires_review"


def test_billing_limitation_not_applicable_without_denials():
    """No denied lines should leave billing limitation not applicable."""
    out = evaluate_general_provisions(
        facts=_facts(denied_line_count=0),
        contract_provisions=[
            {
                "provision_type": "billing_limitation",
                "provision_name": "Billing Limitation",
            }
        ],
    )

    assert out["overall_compliance"] == "compliant"
    finding = out["provision_findings"][0]
    assert finding["provision_type"] == "billing_limitation"
    assert finding["triggered"] is False
    assert finding["compliance_status"] == "not_applicable"


def test_evaluate_general_provisions_no_rows_returns_not_applicable_findings():
    """No provisions should return not-applicable defaults for all known types."""
    out = evaluate_general_provisions(
        facts=_facts(),
        contract_provisions=[],
    )

    assert out["overall_compliance"] == "compliant"
    assert len(out["provision_findings"]) == 5
    assert {finding["compliance_status"] for finding in out["provision_findings"]} == {
        "not_applicable"
    }

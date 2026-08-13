"""Tests for enhanced downstream contract adapter."""

from datetime import datetime
from unittest.mock import patch

import pytest

import app.pipelines.process_single_claim_enhanced.downstream_contract_adapter as adapter_module  # noqa: E501


@pytest.mark.asyncio
async def test_downstream_adapter_maps_enhanced_recommendation_to_legacy_shape():
    """Adapter should produce service_line_data expected by downstream nodes."""
    node = adapter_module.DownstreamContractAdapterNode()

    service_lines_results = [
        {
            "reference_id": "R1",
            "action_path": "appeal_admin",
            "denial_root_cause": "medical_necessity",
            "reasoning": "Reasoning",
            "recommended_icd10_codes": ["I10"],
            "recommended_procedure_code": None,
            "summary": "Appeal this line.",
            "confidence_score": 0.7,
        }
    ]
    original_service_lines = [
        {
            "submission": {
                "referenceId": "R1",
                "procedureCode": "99213",
                "procedureDescription": "Office visit",
                "amountBilled": 100,
                "diagnosisCodes": [{"code": "I10"}],
            },
            "remittance": {
                "status": "denial",
                "paidAmount": 0,
                "allowedAmount": 80,
            },
        }
    ]

    with patch.object(
        adapter_module,
        "datetime",
        wraps=adapter_module.datetime,
    ) as mock_datetime:
        mock_datetime.now.return_value = datetime.fromisoformat(
            "2025-01-02T03:04:05+00:00"
        )
        out = await node.run_async(
            service_lines_results=service_lines_results,
            original_service_lines=original_service_lines,
            coverage_by_line={},
        )

    assert "service_line_data" in out
    assert len(out["service_line_data"]) == 1
    mapped = out["service_line_data"][0]
    assert mapped["svc_line_id"] == "R1"
    assert mapped["procedure"]["value"] == "99213"
    assert mapped["summary"] == "Appeal this line."
    assert mapped["created_at"] == "2025-01-02T03:04:05Z"
    assert mapped["payment"]["allowed_amount"] == 80.0
    assert "enhanced_recommendation" in mapped


@pytest.mark.asyncio
async def test_downstream_adapter_prefers_enhanced_coverage_line_when_present():
    """Adapter should preserve line-level enhanced coverage when available."""
    node = adapter_module.DownstreamContractAdapterNode()

    out = await node.run_async(
        service_lines_results=[
            {
                "reference_id": "R1",
                "action_path": "appeal_admin",
                "denial_root_cause": "medical_necessity",
                "reasoning": "Reasoning",
                "recommended_icd10_codes": ["I10"],
                "recommended_procedure_code": None,
                "summary": "Appeal this line.",
                "confidence_score": 0.7,
            }
        ],
        original_service_lines=[
            {
                "submission": {
                    "referenceId": "R1",
                    "procedureCode": "99213",
                    "procedureDescription": "Office visit",
                    "amountBilled": 100,
                    "diagnosisCodes": [{"code": "I10"}],
                },
                "remittance": {
                    "status": "denial",
                    "paidAmount": 0,
                    "allowedAmount": 80,
                },
            }
        ],
        coverage_by_line={
            "R1": {
                "reference_id": "R1",
                "procedure_code": "99213",
                "diagnosis_codes": ["I10"],
                "selected_policy_id": "POL-1",
                "coverage_outcome": "meets_medical_policy",
                "coverage_reason": "CPT and diagnosis both matched policy.",
                "policy_evidence": [],
                "confidence": 0.91,
            }
        },
    )

    mapped = out["service_line_data"][0]
    assert mapped["coverage"]["coverage_outcome"] == "meets_medical_policy"
    assert mapped["coverage"]["policy_plan_id"] == "POL-1"
    assert mapped["coverage"]["confidence"] == 0.91


@pytest.mark.asyncio
async def test_downstream_adapter_stamps_created_at_for_legacy_save_contract():
    """Adapter should restore the legacy created_at field on each recommendation."""
    node = adapter_module.DownstreamContractAdapterNode()

    with patch.object(
        adapter_module,
        "datetime",
        wraps=adapter_module.datetime,
    ) as mock_datetime:
        mock_datetime.now.return_value = datetime.fromisoformat(
            "2025-01-02T03:04:05+00:00"
        )
        out = await node.run_async(
            service_lines_results=[
                {
                    "reference_id": "R1",
                    "summary": "Appeal this line.",
                    "reasoning": "Reasoning",
                    "confidence_score": 0.7,
                    "recommended_icd10_codes": ["I10"],
                }
            ],
            original_service_lines=[
                {
                    "submission": {
                        "referenceId": "R1",
                        "procedureCode": "99213",
                        "procedureDescription": "Office visit",
                        "amountBilled": 100,
                        "diagnosisCodes": [{"code": "I10"}],
                    },
                    "remittance": {
                        "status": "denial",
                        "paidAmount": 0,
                        "allowedAmount": 80,
                    },
                }
            ],
            coverage_by_line={},
        )

    assert out["service_line_data"][0]["created_at"] == "2025-01-02T03:04:05Z"


@pytest.mark.asyncio
async def test_downstream_adapter_supports_bundling_denial_root_cause():
    """Adapter should support bundling as a valid denial_root_cause."""
    node = adapter_module.DownstreamContractAdapterNode()

    service_lines_results = [
        {
            "reference_id": "R1",
            "action_path": "appeal_admin",
            "denial_root_cause": "bundling",
            "reasoning": "Services bundled per policy rules",
            "recommended_icd10_codes": [],
            "recommended_procedure_code": None,
            "summary": "Appeal payload bundling.",
            "confidence_score": 0.85,
        }
    ]
    original_service_lines = [
        {
            "submission": {
                "referenceId": "R1",
                "procedureCode": "99213",
                "procedureDescription": "Office visit",
                "amountBilled": 150,
                "diagnosisCodes": [{"code": "I10"}],
            },
            "remittance": {
                "status": "denial",
                "paidAmount": 0,
                "allowedAmount": 120,
            },
        }
    ]

    with patch.object(
        adapter_module,
        "datetime",
        wraps=adapter_module.datetime,
    ) as mock_datetime:
        mock_datetime.now.return_value = datetime.fromisoformat(
            "2025-01-02T03:04:05+00:00"
        )
        out = await node.run_async(
            service_lines_results=service_lines_results,
            original_service_lines=original_service_lines,
            coverage_by_line={},
        )

    assert "service_line_data" in out
    assert len(out["service_line_data"]) == 1
    mapped = out["service_line_data"][0]
    assert mapped["svc_line_id"] == "R1"
    assert "enhanced_recommendation" in mapped
    assert mapped["enhanced_recommendation"]["denial_root_cause"] == "bundling"


@pytest.mark.asyncio
async def test_downstream_adapter_supports_payment_included_denial_root_cause():
    """Adapter should support payment_included_in_another_service as valid."""
    node = adapter_module.DownstreamContractAdapterNode()

    service_lines_results = [
        {
            "reference_id": "R1",
            "action_path": "appeal_admin",
            "denial_root_cause": "payment_included_in_another_service",
            "reasoning": "Payment was bundled into another billed service.",
            "recommended_icd10_codes": [],
            "recommended_procedure_code": None,
            "summary": "Review bundled-payment denial.",
            "confidence_score": 0.8,
        }
    ]
    original_service_lines = [
        {
            "submission": {
                "referenceId": "R1",
                "procedureCode": "99213",
                "procedureDescription": "Office visit",
                "amountBilled": 150,
                "diagnosisCodes": [{"code": "I10"}],
            },
            "remittance": {
                "status": "denial",
                "paidAmount": 0,
                "allowedAmount": 120,
            },
        }
    ]

    out = await node.run_async(
        service_lines_results=service_lines_results,
        original_service_lines=original_service_lines,
        coverage_by_line={},
    )

    mapped = out["service_line_data"][0]
    assert mapped["svc_line_id"] == "R1"
    assert (
        mapped["enhanced_recommendation"]["denial_root_cause"]
        == "payment_included_in_another_service"
    )

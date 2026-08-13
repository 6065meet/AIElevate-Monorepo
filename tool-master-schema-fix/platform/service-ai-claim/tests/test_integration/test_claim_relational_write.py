"""Integration-style tests for Elasticsearch and PostgreSQL dual writes."""

from unittest.mock import AsyncMock, MagicMock

import pytest
from httpx import HTTPStatusError, Request, Response

from app.managers.claims import ClaimsManager


@pytest.fixture
def dual_write_claim_payload():
    """Return a representative claim payload used for relational parity checks."""
    return {
        "id": "claim-123",
        "organization_id": "org-123",
        "status": "complete",
        "summary": "Sample claim",
        "contract_id": "contract-123",
        "contract_name": "Contract 123",
        "modifiers": [{"id": "mod-claim-1", "name": "Claim modifier"}],
        "provisions": [{"id": "prov-claim-1", "name": "Claim provision"}],
        "encounter": {
            "id": "enc-123",
            "checkin": "2024-01-01T00:00:00Z",
            "checkout": "2024-01-01T01:00:00Z",
        },
        "patient": {
            "id": "pat-123",
            "firstname": "John",
            "lastname": "Doe",
            "birthdate": "1990-01-01",
            "sex": "M",
        },
        "provider": {"npi": "1234567890", "firstname": "Ada", "lastname": "Doc"},
        "payer": {"id": "payer-123", "name": "Payer"},
        "services": [
            {
                "id": "svc-123",
                "dates": {
                    "start": "2024-01-01T00:00:00Z",
                    "end": "2024-01-01T01:00:00Z",
                },
                "procedure": {
                    "value": "99213",
                    "type": "CPT",
                    "description": "Office visit",
                },
                "modifiers": [{"id": "mod-service-1", "name": "Service modifier"}],
                "provisions": [{"id": "prov-service-1", "name": "Service provision"}],
                "payment": {
                    "billed_amount": 100.0,
                    "allowed_amount": 80.0,
                    "paid_amount": 50.0,
                    "denied_amount": 30.0,
                    "potential_amount": 0.0,
                },
                "diagnosis": [{"value": "E11.9", "pointer_position": 1}],
                "adjustments": [
                    {
                        "carc_code": "PR1",
                        "rarc_code": "N123",
                        "amount": 30.0,
                        "description": "Coinsurance",
                    }
                ],
                "coverage": {
                    "coverage_outcome": "covered",
                    "coverage_reason": "active",
                    "confidence": 0.99,
                },
                "recommendation": {
                    "summary": "Appeal",
                    "confidence_score": 0.9,
                },
            }
        ],
        "service_totals": {
            "billed_amount": 100.0,
            "allowed_amount": 80.0,
            "paid_amount": 50.0,
            "denied_amount": 30.0,
            "potential_amount": 0.0,
        },
        "recommendation": {
            "summary": "Appeal",
            "confidence_score": 0.9,
        },
    }


@pytest.mark.asyncio
async def test_upsert_claim_relational_field_parity_when_flag_enabled(
    dual_write_claim_payload,
):
    """Claim upsert mirrors equivalent claim data to PostgreSQL when enabled."""
    data_client = AsyncMock()
    data_client.search_docs.return_value = {"hits": {"hits": []}}
    data_client.bulk_create.return_value = {"failed": []}
    relational_client = AsyncMock()
    relational_client.query_table.return_value = {"items": [], "total": 0}
    relational_client.get_row.side_effect = HTTPStatusError(
        "not found",
        request=Request("GET", "http://relational"),
        response=Response(status_code=404),
    )
    manager = ClaimsManager(
        data_client=data_client,
        relational_data_client=relational_client,
    )
    manager._is_relational_db_enabled = AsyncMock(return_value=True)

    mock_claim = MagicMock()
    mock_claim.model_dump.return_value = dual_write_claim_payload

    result = await manager.upsert_claim(mock_claim)

    assert result == {"success": True, "created": True}

    data_client.create_document.assert_not_called()
    data_client.bulk_create.assert_not_called()

    relational_org_id = manager._relational_id(
        manager.RELATIONAL_ORGANIZATION_TABLE,
        dual_write_claim_payload["organization_id"],
    )
    relational_tables = {
        call.args[0]: call.args[2]
        for call in relational_client.upsert_row.await_args_list
    }
    relational_rows = [
        (call.args[0], call.args[1], call.args[2])
        for call in relational_client.upsert_row.await_args_list
    ]

    assert (
        relational_tables["organization"]["name"]
        == dual_write_claim_payload["organization_id"]
    )
    assert relational_tables["organization"]["status"] == "active"
    assert relational_tables["claim"]["organization_id"] == relational_org_id
    assert relational_tables["claim"]["status"] == dual_write_claim_payload["status"]
    assert relational_tables["claim"]["summary"] == dual_write_claim_payload["summary"]
    assert relational_tables["claim"]["contract_id"] == "contract-123"
    assert relational_tables["claim"]["billed_amount"] == 100.0
    assert relational_tables["claim_service"]["procedure_code"] == "99213"
    assert relational_tables["claim_service"]["billed_amount"] == 100.0
    assert relational_tables["service_adjustment"]["amount"] == 30.0
    assert relational_tables["service_diagnosis"]["diagnosis_code"] == "E11.9"
    assert relational_tables["service_coverage"]["coverage_outcome"] == "covered"
    assert relational_tables["service_recommendation"]["summary"] == "Appeal"
    assert (
        relational_tables["encounter"]["checkin"]
        == dual_write_claim_payload["encounter"]["checkin"]
    )
    assert (
        relational_tables["encounter"]["checkout"]
        == dual_write_claim_payload["encounter"]["checkout"]
    )

    modifier_rows = [
        data for table, _, data in relational_rows if table == "contract_modifier"
    ]
    provision_rows = [
        data for table, _, data in relational_rows if table == "contract_provision"
    ]
    assert {
        (row["external_id"], row["contract_id"], row["name"]) for row in modifier_rows
    } == {
        ("mod-claim-1", "contract-123", "Claim modifier"),
        ("mod-service-1", "contract-123", "Service modifier"),
    }
    assert {
        (row["external_id"], row["contract_id"], row["name"]) for row in provision_rows
    } == {
        ("prov-claim-1", "contract-123", "Claim provision"),
        ("prov-service-1", "contract-123", "Service provision"),
    }
    assert "claim_modifier" in relational_tables
    assert "claim_provision" in relational_tables
    assert "claim_service_modifier" in relational_tables
    assert "claim_service_provision" in relational_tables

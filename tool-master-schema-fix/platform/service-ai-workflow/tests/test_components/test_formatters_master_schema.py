"""Tests for master schema formatter components."""

import asyncio
from unittest.mock import AsyncMock, patch

import pytest

from app.pipelines.master_schema.formatters import (
    ClaimFormatterNode,
    DAPFormatterNode,
    DiagnosisCodeEnricherNode,
    DiagnosisCodeExtractorNode,
    EncounterTimestampFormatterNode,
    FrontendEncounterFormatterNode,
    HOPIFormatterNode,
    OrdersFormatterNode,
    PhysicalExamFormatterNode,
    combine_claim_and_remittance,
    extract_claim_notes,
    extract_diagnosis_codes,
    format_claim_trans_adjustments,
    format_trans_detail,
    map_loop2000b,
    map_loop2400,
    parse_rarcs,
    safe_float,
    safe_int_str,
    safe_str,
    unify_835_lines,
)


class TestUtilityFunctions:
    """Test utility functions."""

    def test_safe_float_valid_values(self):
        """Test safe_float with valid numeric values."""
        assert safe_float(42.5) == 42.5
        assert safe_float("100.75") == 100.75
        assert safe_float(0) == 0.0

    def test_safe_float_empty_values(self):
        """Test safe_float with empty/None values."""
        assert safe_float(None) == 0.0
        assert safe_float("") == 0.0
        assert safe_float("   ") == 0.0

    def test_safe_float_invalid_values(self):
        """Test safe_float with invalid values."""
        assert safe_float("not_a_number") == 0.0
        assert safe_float({}) == 0.0

    def test_safe_str_valid_values(self):
        """Test safe_str with valid string values."""
        assert safe_str("hello") == "hello"
        assert safe_str("  trimmed  ") == "trimmed"
        assert safe_str(123) == "123"

    def test_safe_str_empty_values(self):
        """Test safe_str with empty/None values."""
        assert safe_str(None) is None
        assert safe_str("") is None
        assert safe_str("   ") is None

    def test_safe_int_str_valid_numeric_values(self):
        """Test safe_int_str with numeric values (int and float)."""
        assert safe_int_str(2338835) == "2338835"
        assert safe_int_str(2338835.0) == "2338835"
        assert safe_int_str(123.99) == "123"  # Truncates decimal
        assert safe_int_str("456.0") == "456"
        assert safe_int_str("789") == "789"

    def test_safe_int_str_empty_values(self):
        """Test safe_int_str with empty/None values."""
        assert safe_int_str(None) is None
        assert safe_int_str("") is None

    def test_safe_int_str_invalid_values(self):
        """Test safe_int_str with invalid values falls back to string."""
        # Non-numeric strings return as-is if not empty
        assert safe_int_str("ABC123") == "ABC123"
        assert safe_int_str("not_a_number") == "not_a_number"


class TestTransDetailFormatting:
    """Test transaction detail formatting."""

    def test_format_trans_detail_with_amounts(self):
        """Test formatting trans_detail with realistic amounts."""
        records = [
            {
                "trans_id": "T123",
                "allowed_amt": "250.00",
                "paid_amt": "200.00",
                "adj_amt": "50.00",
                "deduct_amt": "25.00",
            },
            {
                "trans_id": "T124",
                "allowed_amt": 150.5,
                "paid_amt": 150.5,
                "adj_amt": 0,
                "deduct_amt": None,
            },
        ]

        result = format_trans_detail(records)

        assert len(result) == 2
        assert result[0]["allowed_amt"] == 250.0
        assert result[0]["paid_amt"] == 200.0
        assert result[0]["adj_amt"] == 50.0
        assert result[0]["deduct_amt"] == 25.0
        assert result[1]["allowed_amt"] == 150.5
        assert result[1]["deduct_amt"] == 0.0

    def test_format_trans_detail_empty_list(self):
        """Test formatting empty trans_detail list."""
        result = format_trans_detail([])
        assert result == []


class TestClaimTransAdjustments:
    """Test claim trans adjustments formatting."""

    def test_format_claim_trans_adjustments(self):
        """Test formatting adjustments with realistic CARC data."""
        records = [
            {
                "group_code": "PR",
                "reason_code": "1",
                "reason_code_amt": "50.00",
                "description": "Deductible Amount",
            },
            {
                "group_code": "CO",
                "reason_code": "45",
                "reason_code_amt": 25.5,
                "description": "Charge exceeds fee schedule",
            },
        ]

        result = format_claim_trans_adjustments(records)

        assert len(result) == 2
        assert result[0]["reason_code_amt"] == 50.0
        assert result[1]["reason_code_amt"] == 25.5


class TestRARCParsing:
    """Test RARC code parsing."""

    def test_parse_rarcs_with_valid_codes(self):
        """Test parsing RARC codes from semicolon-separated string."""
        rarc_string = "N123 (Benefit adjusted); M456 (Additional info required)"
        result = parse_rarcs(rarc_string)

        assert len(result) == 2
        assert result[0]["code"] == "N123"
        assert result[0]["description"] == "Benefit adjusted"
        assert result[1]["code"] == "M456"
        assert result[1]["description"] == "Additional info required"

    def test_parse_rarcs_filters_invalid_codes(self):
        """Test that only N/M codes are kept."""
        rarc_string = "N123 (Valid); INVALID123; M456 (Also valid)"
        result = parse_rarcs(rarc_string)

        assert len(result) == 2
        assert all(r["code"].startswith(("N", "M")) for r in result)

    def test_parse_rarcs_empty_input(self):
        """Test parsing empty/None RARC input."""
        assert parse_rarcs(None) == []
        assert parse_rarcs("") == []


class TestUnify835Lines:
    """Test 835 remittance unification logic."""

    def test_unify_835_lines_basic(self):
        """Test unifying trans_detail with adjustments."""
        trans_detail = [
            {
                "charge_id": "CHG001",
                "allowed_amt": 200.0,
                "paid_amt": 175.0,
                "trans_status": "P",
                "ln_lvl_remarks": "N123 (Test remark)",
                "create_timestamp": "2024-01-15",
            }
        ]

        adjustments = [
            {
                "charge_id": "CHG001",
                "group_code": "PR",
                "reason_code": "1",
                "description": "Deductible",
                "reason_code_amt": 25.0,
            }
        ]

        result = unify_835_lines(trans_detail, adjustments)

        assert len(result) == 1
        assert result[0]["referenceId"] == "CHG001"
        assert result[0]["allowed_amt"] == 200.0
        assert result[0]["paid_amt"] == 175.0
        assert len(result[0]["carcs"]) == 1
        assert result[0]["carcs"][0]["code"] == "PR1"
        assert result[0]["carcs"][0]["amount"] == 25.0

    def test_unify_835_lines_multiple_adjustments(self):
        """Test unifying with multiple CARCs per service line."""
        trans_detail = [
            {
                "charge_id": "CHG001",
                "allowed_amt": 300.0,
                "paid_amt": 250.0,
                "trans_status": "P",
            }
        ]

        adjustments = [
            {
                "charge_id": "CHG001",
                "group_code": "PR",
                "reason_code": "1",
                "description": "Deductible",
                "reason_code_amt": 25.0,
            },
            {
                "charge_id": "CHG001",
                "group_code": "PR",
                "reason_code": "2",
                "description": "Coinsurance",
                "reason_code_amt": 25.0,
            },
        ]

        result = unify_835_lines(trans_detail, adjustments)

        assert len(result[0]["carcs"]) == 2


class TestCombineClaimAndRemittance:
    """Test combining submission and remittance data."""

    def test_combine_claim_and_remittance(self):
        """Test combining submission lines with remittance data."""
        submission_lines = [
            {
                "referenceId": "CHG001",
                "lineNumber": "1",
                "procedureCode": "99213",
                "amountBilled": 200.0,
            },
            {
                "referenceId": "CHG002",
                "lineNumber": "2",
                "procedureCode": "99214",
                "amountBilled": 300.0,
            },
        ]

        remittance_list = [
            {
                "referenceId": "CHG001",
                "allowed_amt": 175.0,
                "paid_amt": 150.0,
                "status": "P",
                "carcs": [{"code": "PR1", "amount": 25.0}],
                "rarcs": [],
            }
        ]

        result = combine_claim_and_remittance(submission_lines, remittance_list)

        assert len(result) == 2
        assert result[0]["submission"]["referenceId"] == "CHG001"
        assert result[0]["remittance"]["allowedAmount"] == 175.0
        assert result[0]["remittance"]["paidAmount"] == 150.0
        assert result[0]["remittance"]["status"] == "paid-or-adjusted"
        # CHG002 has no remittance data, should have defaults
        assert result[1]["remittance"]["allowedAmount"] == 0.0

    def test_combine_handles_denial_status(self):
        """Test that denial status is properly mapped."""
        submission_lines = [{"referenceId": "CHG001"}]
        remittance_list = [
            {
                "referenceId": "CHG001",
                "allowed_amt": 0,
                "paid_amt": 0,
                "status": "A",  # Adjusted/Denied
                "carcs": [],
                "rarcs": [],
            }
        ]

        result = combine_claim_and_remittance(submission_lines, remittance_list)
        assert result[0]["remittance"]["status"] == "denial"


class TestClaimNotesExtraction:
    """Test claim notes extraction."""

    def test_extract_claim_notes_from_json(self):
        """Test extracting notes from extra_narrative_data JSON."""
        row = {
            "extra_narrative_data": (
                '[{"extra_narrative_data":"First note"},'
                '{"extra_narrative_data":"Second note"}]'
            )
        }

        result = extract_claim_notes(row)

        assert result == ["First note", "Second note"]

    def test_extract_claim_notes_filters_empty(self):
        """Test that empty notes are filtered out."""
        row = {
            "extra_narrative_data": (
                '[{"extra_narrative_data":"Valid note"},'
                '{"extra_narrative_data":""},'
                '{"extra_narrative_data":"  "}]'
            )
        }

        result = extract_claim_notes(row)
        assert result == ["Valid note"]

    def test_extract_claim_notes_invalid_json(self):
        """Test handling invalid JSON gracefully."""
        row = {"extra_narrative_data": "not valid json"}
        result = extract_claim_notes(row)
        assert result is None


class TestDiagnosisCodeExtraction:
    """Test diagnosis code extraction."""

    def test_extract_diagnosis_codes_full_set(self):
        """Test extracting all 12 diagnosis codes."""
        row = {
            "diagnosis_code_id_1": "E11.9",
            "diagnosis_code_id_2": "I10",
            "diagnosis_code_id_3": "Z79.4",
            "diagnosis_code_id_4": "M79.3",
        }

        primary, secondary = extract_diagnosis_codes(row)

        assert primary == "E11.9"
        assert len(secondary) == 3
        assert "I10" in secondary
        assert "Z79.4" in secondary

    def test_extract_diagnosis_codes_filters_none(self):
        """Test that None/empty codes are filtered."""
        row = {
            "diagnosis_code_id_1": "E11.9",
            "diagnosis_code_id_2": None,
            "diagnosis_code_id_3": "",
            "diagnosis_code_id_4": "  ",
            "diagnosis_code_id_5": "I10",
        }

        primary, secondary = extract_diagnosis_codes(row)

        assert primary == "E11.9"
        assert len(secondary) == 1
        assert secondary[0] == "I10"


class TestLoop2000BMapping:
    """Test loop 2000B mapping."""

    def test_map_loop2000b_complete(self):
        """Test mapping loop2000b with complete patient/payer data."""
        row = {
            "resp_party_entity_type": "P",
            "group_nbr": "GRP123",
            "policy_nbr": "POL456",
            "patient_last_name": "Doe",
            "patient_first_name": "John",
            "patient_mi": "A",
            "resp_party_address_line_1": "123 Main St",
            "resp_party_city": "Springfield",
            "resp_party_state": "IL",
            "resp_party_zip": "62701",
            "patient_birthdate": "1980-05-15",
            "patient_sex": "M",
            "claim_payer_name": "Blue Cross",
            "payer_nbr": "12345",
            "payer_city": "Chicago",
        }

        result = map_loop2000b(row)

        assert result["loop2000b"]["subscriber"]["payerResponsibility"] == "P"
        assert result["loop2000b"]["subscriber"]["policyGroupNumber"] == "GRP123"
        assert result["loop2000b"]["patient"]["lastName"] == "Doe"
        assert result["loop2000b"]["patient"]["firstName"] == "John"
        assert result["loop2000b"]["patient"]["zip"] == "62701"
        assert result["loop2000b"]["payer"]["name"] == "Blue Cross"


class TestLoop2400Mapping:
    """Test loop 2400 service line mapping."""

    @pytest.mark.parametrize(
        ("line_row", "claim_row", "expected_service_date"),
        [
            ({"servicedate": "06/25/2026"}, {}, "2026-06-25"),
            ({"fromdate": "06/25/26"}, {}, "2026-06-25"),
            ({"servicedate": "2026-06-25T12:00:00Z"}, {}, "2026-06-25"),
            ({}, {}, None),
        ],
    )
    def test_map_loop2400_normalizes_or_omits_source_service_date(
        self, line_row, claim_row, expected_service_date
    ):
        """Normalize Athena line dates and leave genuinely unavailable dates absent."""
        result = map_loop2400([line_row], claim_row)

        assert result[0]["serviceDate"] == expected_service_date

    def test_map_loop2400_uses_athena_claim_service_date_fallback(self):
        """Athena claim date fills a procedure line that omits its own date."""
        result = map_loop2400(
            [
                {
                    "sequence_nbr": 1,
                }
            ],
            {"billed_service_date": "06/25/2026"},
        )

        assert result[0]["serviceDate"] == "2026-06-25"

    def test_map_loop2400_rejects_unrecognized_service_date(self):
        """Invalid dates must fail rather than silently reaching ICD-10 analysis."""
        with pytest.raises(ValueError, match="Unsupported service date format"):
            map_loop2400([{"sequence_nbr": 7, "servicedate": "not-a-date"}], {})

    def test_map_loop2400_with_diagnosis_resolution(self):
        """Test service line mapping with diagnosis pointer resolution."""
        loop2300_row = {
            "diagnosis_code_id_1": "E11.9",
            "diagnosis_code_id_2": "I10",
            "diagnosis_code_id_3": "Z79.4",
        }

        service_lines = [
            {
                "sequence_nbr": 1,
                "hcpcs_procedure_code": "99213",
                "hcpcs_modifier_1": "25",
                "hcpcs_procedure_description": "Office visit",
                "line_charges": 150.0,
                "units_of_service": 1,
                "diag_code_pointer_1": "1",
                "diag_code_pointer_2": "2",
                "service_from_date": "20240115",
                "charge_id": "CHG001",
            }
        ]

        result = map_loop2400(service_lines, loop2300_row)

        assert len(result) == 1
        assert result[0]["lineNumber"] == "1"
        assert result[0]["procedureCode"] == "99213"
        assert result[0]["modifiers"] == ["25"]
        assert result[0]["diagnosisPointers"] == ["1", "2"]
        assert result[0]["diagnosisCodes"] == ["E11.9", "I10"]
        assert result[0]["serviceDate"] == "2024-01-15"

    def test_map_loop2400_filters_empty_modifiers(self):
        """Test that empty modifiers are filtered out."""
        loop2300_row = {}
        service_lines = [
            {
                "sequence_nbr": 1,
                "hcpcs_procedure_code": "99213",
                "hcpcs_modifier_1": "25",
                "hcpcs_modifier_2": None,
                "hcpcs_modifier_3": "",
                "line_charges": 150.0,
            }
        ]

        result = map_loop2400(service_lines, loop2300_row)
        assert result[0]["modifiers"] == ["25"]


class TestClaimFormatterNode:
    """Test ClaimFormatterNode component."""

    @pytest.fixture
    def sample_claim_data(self):
        """Provide realistic sample claim data."""
        return {
            "trans_detail": [
                {
                    "charge_id": "CHG001",
                    "allowed_amt": "200.00",
                    "paid_amt": "175.00",
                    "trans_status": "P",
                    "create_timestamp": "2024-01-15",
                }
            ],
            "adjustments": [
                {
                    "charge_id": "CHG001",
                    "group_code": "PR",
                    "reason_code": "1",
                    "description": "Deductible",
                    "reason_code_amt": "25.00",
                }
            ],
            "loop_2300_2000a": [
                {
                    "claim_id": "CLM123",
                    "diagnosis_code_id_1": "E11.9",
                    "diagnosis_code_id_2": "I10",
                    "total_line_charges": 200.0,
                    "bill_to_name": "Test Provider",
                    "service_fac_npi_nbr": "1234567890",
                    "phys_last_name": "Smith",
                    "phys_first_name": "John",
                    "rend_phys_npi_nbr": "0987654321",
                }
            ],
            "loop_2000b": [
                {
                    "patient_last_name": "Doe",
                    "patient_first_name": "Jane",
                    "claim_payer_name": "Blue Cross",
                    "patient_control_nbr": "CTL123",
                    "claim_id_nbr": "123456",
                    "create_timestamp": "2024-01-15T10:00:00",
                    "modify_timestamp": "2024-01-15T11:00:00",
                }
            ],
            "loop_2400": [
                {
                    "sequence_nbr": 1,
                    "hcpcs_procedure_code": "99213",
                    "line_charges": 200.0,
                    "units_of_service": 1,
                    "diag_code_pointer_1": "1",
                    "service_from_date": "20240115",
                    "charge_id": "CHG001",
                }
            ],
        }

    def test_claim_formatter_node_async(self, sample_claim_data):
        """Test ClaimFormatterNode with realistic claim data."""
        node = ClaimFormatterNode()

        result = asyncio.run(
            node.run_async(
                trans_detail=sample_claim_data["trans_detail"],
                adjustments=sample_claim_data["adjustments"],
                loop_2300_2000a=sample_claim_data["loop_2300_2000a"],
                loop_2000b=sample_claim_data["loop_2000b"],
                loop_2400=sample_claim_data["loop_2400"],
            )
        )

        claim = result["claim_object"]["claim"]

        # Verify totals are calculated correctly
        assert claim["totalClaimChargeAmount"] == 200.0
        assert claim["claimPaymentAmount"] == 175.0
        assert claim["patientResponsibilityAmount"] == 25.0
        assert claim["createTimestamp"] == "2024-01-15T10:00:00.000000"
        assert claim["modifyTimestamp"] == "2024-01-15T11:00:00.000000"

        # Verify service lines are combined
        assert len(claim["serviceLines"]) == 1
        service_line = claim["serviceLines"][0]
        assert service_line["submission"]["procedureCode"] == "99213"
        assert service_line["remittance"]["paidAmount"] == 175.0
        assert len(service_line["remittance"]["carcs"]) == 1

    @pytest.mark.parametrize(
        ("create_timestamp", "modify_timestamp", "expected_create", "expected_modify"),
        [
            (
                "03/14/2025 16:03:02.403",
                "03/15/2025 08:09:10.123456",
                "2025-03-14T16:03:02.403000",
                "2025-03-15T08:09:10.123456",
            ),
            (
                "03/14/2025.000",
                "03/15/2025",
                "2025-03-14T00:00:00.000000",
                "2025-03-15T00:00:00.000000",
            ),
        ],
    )
    def test_claim_formatter_normalizes_athena_timestamps(
        self,
        sample_claim_data,
        create_timestamp,
        modify_timestamp,
        expected_create,
        expected_modify,
    ):
        """Athena claim dates are emitted as ISO datetimes like NextGen's."""
        sample_claim_data["loop_2000b"][0].update(
            create_timestamp=create_timestamp,
            modify_timestamp=modify_timestamp,
        )

        result = asyncio.run(
            ClaimFormatterNode().run_async(
                trans_detail=sample_claim_data["trans_detail"],
                adjustments=sample_claim_data["adjustments"],
                loop_2300_2000a=sample_claim_data["loop_2300_2000a"],
                loop_2000b=sample_claim_data["loop_2000b"],
                loop_2400=sample_claim_data["loop_2400"],
            )
        )

        claim = result["claim_object"]["claim"]
        assert claim["createTimestamp"] == expected_create
        assert claim["modifyTimestamp"] == expected_modify

    def test_claim_formatter_node_sync_wrapper_requires_async(self, sample_claim_data):
        """Test that sync wrapper enforces async usage."""
        node = ClaimFormatterNode()

        with pytest.raises(NotImplementedError, match="only supports async execution"):
            node.run(
                trans_detail=sample_claim_data["trans_detail"],
                adjustments=sample_claim_data["adjustments"],
                loop_2300_2000a=sample_claim_data["loop_2300_2000a"],
                loop_2000b=sample_claim_data["loop_2000b"],
                loop_2400=sample_claim_data["loop_2400"],
            )


class TestDiagnosisCodeExtractorNode:
    """Test DiagnosisCodeExtractorNode component."""

    def test_diagnosis_code_extractor_node(self):
        """Test extracting diagnosis codes from claim object."""
        claim_object = {
            "claim": {
                "loop2300": {
                    "primaryDiagnosisCode": "E11.9",
                    "diagnosisCodes": ["I10", "Z79.4", "M79.3"],
                }
            }
        }

        node = DiagnosisCodeExtractorNode()
        result = asyncio.run(node.run_async(claim_object))

        assert len(result["dx_codes"]) == 4
        assert result["dx_codes"][0] == "E11.9"
        assert "I10" in result["dx_codes"]

    def test_diagnosis_code_extractor_deduplicates(self):
        """Test that duplicate codes are removed."""
        claim_object = {
            "claim": {
                "loop2300": {
                    "primaryDiagnosisCode": "E11.9",
                    "diagnosisCodes": ["E11.9", "I10", "I10"],
                }
            }
        }

        node = DiagnosisCodeExtractorNode()
        result = asyncio.run(node.run_async(claim_object))

        assert len(result["dx_codes"]) == 2


class TestDiagnosisCodeEnricherNode:
    """Test DiagnosisCodeEnricherNode component."""

    def test_diagnosis_code_enricher_node(self):
        """Test enriching claim with diagnosis descriptions."""
        es_response = {
            "hits": {
                "hits": [
                    {
                        "_inner_hits": {
                            "dx": {
                                "hits": {
                                    "hits": [
                                        {
                                            "_source": {
                                                "code": "E11.9",
                                                "description": (
                                                    "Type 2 diabetes mellitus "
                                                    "without complications"
                                                ),
                                            }
                                        }
                                    ]
                                }
                            }
                        }
                    },
                    {
                        "_inner_hits": {
                            "dx": {
                                "hits": {
                                    "hits": [
                                        {
                                            "_source": {
                                                "code": "I10",
                                                "description": "Essential hypertension",
                                            }
                                        }
                                    ]
                                }
                            }
                        }
                    },
                ]
            }
        }

        claim_object = {
            "claim": {
                "loop2300": {
                    "primaryDiagnosisCode": "E11.9",
                    "diagnosisCodes": ["I10"],
                },
                "serviceLines": [
                    {
                        "submission": {
                            "diagnosisCodes": [],
                        }
                    }
                ],
            }
        }

        node = DiagnosisCodeEnricherNode()
        result = asyncio.run(node.run_async(es_response, claim_object))

        enriched_claim = result["enriched_claim_object"]
        service_line_dx = enriched_claim["claim"]["serviceLines"][0]["submission"][
            "diagnosisCodes"
        ]

        assert len(service_line_dx) == 2
        assert service_line_dx[0]["code"] == "E11.9"
        assert "diabetes" in service_line_dx[0]["description"].lower()


class TestEncounterTimestampFormatterNode:
    """Test EncounterTimestampFormatterNode component."""

    def test_encounter_timestamp_formatter(self):
        """Test timestamp formatting and 4-month calculation."""
        timestamp_data = [{"create_timestamp": "2024-05-15 14:30:00.123456"}]

        node = EncounterTimestampFormatterNode()
        result = asyncio.run(node.run_async(timestamp_data))

        assert "encounter_timestamp" in result
        assert "ts_four_months_ago" in result
        assert "2024-05-15" in result["encounter_timestamp"]
        assert "2024-01-15" in result["ts_four_months_ago"]

    def test_encounter_timestamp_handles_iso_format(self):
        """Test handling ISO format with T separator."""
        timestamp_data = [{"create_timestamp": "2024-05-15T14:30:00.123"}]

        node = EncounterTimestampFormatterNode()
        result = asyncio.run(node.run_async(timestamp_data))

        assert result["encounter_timestamp"] == "2024-05-15 14:30:00.123"

    def test_encounter_timestamp_handles_athena_date_with_millis_suffix(self):
        """Test handling Athena's date-only billed service date shape."""
        timestamp_data = [{"create_timestamp": "07/10/2026.000"}]

        node = EncounterTimestampFormatterNode()
        result = asyncio.run(node.run_async(timestamp_data))

        assert result["encounter_timestamp"] == "2026-07-10 00:00:00.000"
        assert result["ts_four_months_ago"] == "2026-03-10 00:00:00.000"

    def test_encounter_timestamp_year_rollback(self):
        """Test that 4-month calculation rolls back year correctly."""
        timestamp_data = [{"create_timestamp": "2024-02-15 10:00:00"}]

        node = EncounterTimestampFormatterNode()
        result = asyncio.run(node.run_async(timestamp_data))

        assert "2023-10-15" in result["ts_four_months_ago"]


class TestClinicalDataFormatters:
    """Test clinical data formatter nodes."""

    def test_physical_exam_formatter_with_data(self):
        """Test PhysicalExamFormatterNode with data."""
        physical_exam_data = [
            {
                "create_timestamp": "2024-01-15",
                "ExamFindings": "Normal",
                "ExamResult": "Neg",
                "ExamName": "Heart",
            }
        ]

        node = PhysicalExamFormatterNode()
        result = asyncio.run(node.run_async(physical_exam_data))

        assert "physical_exam_history" in result
        assert len(result["physical_exam_history"]["physical_exam_history"]) == 1

    def test_physical_exam_formatter_empty(self):
        """Test PhysicalExamFormatterNode with empty data."""
        node = PhysicalExamFormatterNode()
        result = asyncio.run(node.run_async([]))

        assert result["physical_exam_history"]["physical_exam_history"] == []

    def test_dap_formatter_groups_and_sorts(self):
        """Test DAPFormatterNode groups by encounter and sorts."""
        dap_data = [
            {
                "enc_id": "ENC001",
                "DAP": "D",
                "Description": "Type 2 Diabetes",
                "diagnosis_code_id": "E11.9",
                "PriorityDisplay": "1",
                "create_timestamp": "2024-01-15 10:00:00",
            },
            {
                "enc_id": "ENC001",
                "DAP": "A",
                "Description": "Patient reports improved glucose control",
                "diagnosis_code_id": "E11.9",
                "PriorityDisplay": "1",
                "create_timestamp": "2024-01-15 10:00:00",
            },
            {
                "enc_id": "ENC001",
                "DAP": "P",
                "Description": "Continue current medications",
                "diagnosis_code_id": "E11.9",
                "PriorityDisplay": "1",
                "create_timestamp": "2024-01-15 10:00:00",
            },
        ]

        node = DAPFormatterNode()
        result = asyncio.run(node.run_async(dap_data))

        dap_entries = result["dap_data"]["dap"]
        assert len(dap_entries) == 1
        assert dap_entries[0]["Diagnosis"]["Code"] == "E11.9"
        assert (
            dap_entries[0]["Assessment"] == "Patient reports improved glucose control"
        )
        assert dap_entries[0]["Plan"] == "Continue current medications"

    def test_orders_formatter_with_data(self):
        """Test OrdersFormatterNode with data."""
        orders_data = [
            {
                "create_timestamp": "2024-01-15",
                "actClass": "OBS",
                "actDescription": "Lab order",
            }
        ]

        node = OrdersFormatterNode()
        result = asyncio.run(node.run_async(orders_data))

        assert len(result["orders_history"]["orders"]) == 1

    def test_hopi_formatter_with_data(self):
        """Test HOPIFormatterNode with data."""
        hopi_data = [
            {
                "create_timestamp": "2024-01-15",
                "ChiefComplaint": "Headache",
                "Note": "Started 3 days ago",
            }
        ]

        node = HOPIFormatterNode()
        result = asyncio.run(node.run_async(hopi_data))

        assert len(result["hopi_history"]["hopi"]) == 1

    def test_frontend_encounter_formatter_with_data(self):
        """Test FrontendEncounterFormatterNode with data."""
        encounter_data = [
            {
                "checkin_datetime": "2024-01-15 09:00:00",
                "checkout_datetime": "2024-01-15 10:00:00",
                "enc_nbr": "12345",
            }
        ]

        node = FrontendEncounterFormatterNode()
        result = asyncio.run(node.run_async(encounter_data))

        assert len(result["patient_encounter"]["patient_encounter"]) == 1


class TestX837ReconstructorNode:
    """Tests for X837ReconstructorNode."""

    def test_x837_reconstructor_basic(self):
        """Test basic 837 reconstruction."""
        from app.pipelines.master_schema.formatters import X837ReconstructorNode

        loop_2300_2000a = [
            {"seg_name": "CLM", "seg_value": "CLM*1234*100"},
        ]
        loop_2400 = [
            {"seg_name": "SV1", "seg_value": "SV1*HC:99213*100"},
        ]
        loop_2000b = [
            {"seg_name": "NM1", "seg_value": "NM1*IL*1*SMITH"},
        ]

        node = X837ReconstructorNode()
        result = asyncio.run(node.run_async(loop_2300_2000a, loop_2400, loop_2000b))

        assert "original_837" in result
        assert "loop2000s" in result
        assert isinstance(result["original_837"], str)

    def test_x837_reconstructor_with_valid_data(self):
        """Test 837 reconstruction with properly structured data."""
        from app.pipelines.master_schema.formatters import X837ReconstructorNode

        loop_2300_2000a = [{"seg_name": "CLM", "seg_value": "CLM*1234*100"}]
        loop_2400 = [{"seg_name": "SV1", "seg_value": "SV1*"}]
        loop_2000b = [{"seg_name": "NM1", "seg_value": "NM1*"}]

        node = X837ReconstructorNode()
        result = asyncio.run(node.run_async(loop_2300_2000a, loop_2400, loop_2000b))

        assert "original_837" in result


class TestMasterSchemaAssemblerNode:
    """Tests for MasterSchemaAssemblerNode."""

    def test_assembler_combines_all_data(self):
        """Test assembler combines all pipeline data."""
        import json

        from app.pipelines.master_schema.formatters import (
            MasterSchemaAssemblerNode,
        )

        node = MasterSchemaAssemblerNode()
        result = asyncio.run(
            node.run_async(
                claim_id="CLM-123",
                trans_id="TXN-456",
                org_id="ORG-789",
                encounter_id="ENC-001",
                claim_object={"claim": {"trans_detail": []}},
                dap={"dap": []},
                phys_ex={"physical_exam": []},
                hopi={"hopi": []},
                orders={"orders": []},
                original_837="ISA*...",
                loop2000s="LOOPS",
                patient_encounter={"patient_encounter": []},
                clinical_notes=[],
            )
        )

        assert "result" in result
        json_string = result["result"]
        assert isinstance(json_string, str)
        master_schema = json.loads(json_string)
        assert master_schema["claim_id"] == "CLM-123"
        assert master_schema["trans_id"] == "TXN-456"
        assert master_schema["org_id"] == "ORG-789"
        assert master_schema["encounter_id"] == "ENC-001"
        assert "claim" in master_schema
        assert "clinical" in master_schema
        assert "misc" in master_schema

    def test_assembler_sync_wrapper_requires_async(self):
        """Test assembler sync wrapper enforces async usage."""
        from app.pipelines.master_schema.formatters import (
            MasterSchemaAssemblerNode,
        )

        node = MasterSchemaAssemblerNode()
        with pytest.raises(NotImplementedError, match="only supports async execution"):
            node.run(
                claim_id="CLM-SYNC",
                trans_id="TXN-SYNC",
                org_id="ORG-SYNC",
                encounter_id="ENC-SYNC",
                claim_object={"claim": {}},
                dap={},
                phys_ex={},
                hopi={},
                orders={},
                original_837="",
                loop2000s="",
                patient_encounter={"patient_encounter": {}},
                clinical_notes=[],
            )

    def test_master_schema_assembler_clinical_notes_conditional(self):
        """Test that assembler includes clinical_notes only when flag is enabled."""
        import json

        from app.pipelines.master_schema.formatters.assembly import (
            PROCESS_SINGLE_CLAIM_ENHANCED_FLAG_KEY,
            MasterSchemaAssemblerNode,
        )

        node = MasterSchemaAssemblerNode()
        notes = [{"text": "note1"}]

        # Case 1: Flag Disabled
        with patch(
            "app.pipelines.master_schema.formatters.assembly.feature_flag_service",
            new_callable=AsyncMock,
        ) as mock_ff:
            mock_ff.is_enabled.return_value = False
            result = asyncio.run(
                node.run_async(
                    claim_id="C1",
                    trans_id="T1",
                    org_id="O1",
                    encounter_id="E1",
                    claim_object={"claim": {}},
                    dap={},
                    phys_ex={},
                    hopi={},
                    orders={},
                    original_837="",
                    loop2000s="",
                    patient_encounter={},
                    clinical_notes=notes,
                )
            )
            master_schema = json.loads(result["result"])
            assert "clinical_notes" not in master_schema["clinical"]["historical"]
            mock_ff.is_enabled.assert_called_with(
                PROCESS_SINGLE_CLAIM_ENHANCED_FLAG_KEY, default=False
            )

        # Case 2: Flag Enabled
        with patch(
            "app.pipelines.master_schema.formatters.assembly.feature_flag_service",
            new_callable=AsyncMock,
        ) as mock_ff:
            mock_ff.is_enabled.return_value = True
            result = asyncio.run(
                node.run_async(
                    claim_id="C1",
                    trans_id="T1",
                    org_id="O1",
                    encounter_id="E1",
                    claim_object={"claim": {}},
                    dap={},
                    phys_ex={},
                    hopi={},
                    orders={},
                    original_837="",
                    loop2000s="",
                    patient_encounter={},
                    clinical_notes=notes,
                )
            )
            master_schema = json.loads(result["result"])
            assert "clinical_notes" in master_schema["clinical"]["historical"]
            assert master_schema["clinical"]["historical"]["clinical_notes"] == notes

    def test_master_schema_assembler_normalizes_naive_clinical_note_timestamps(self):
        """Normalize enhanced clinical-note timestamps before persistence."""
        import json

        from app.pipelines.master_schema.formatters.assembly import (
            MasterSchemaAssemblerNode,
        )

        node = MasterSchemaAssemblerNode()
        notes = [
            {
                "enc_id": "E1",
                "create_timestamp": "2026-04-20T15:56:15.357000",
            }
        ]

        with patch(
            "app.pipelines.master_schema.formatters.assembly.feature_flag_service",
            new_callable=AsyncMock,
        ) as mock_ff:
            mock_ff.is_enabled.return_value = True
            result = asyncio.run(
                node.run_async(
                    claim_id="C1",
                    trans_id="T1",
                    org_id="O1",
                    encounter_id="E1",
                    claim_object={"claim": {}},
                    dap={},
                    phys_ex={},
                    hopi={},
                    orders={},
                    original_837="",
                    loop2000s="",
                    patient_encounter={},
                    clinical_notes=notes,
                )
            )

        master_schema = json.loads(result["result"])
        assert (
            master_schema["clinical"]["historical"]["clinical_notes"][0][
                "create_timestamp"
            ]
            == "2026-04-20T15:56:15.357000+00:00"
        )

    def test_master_schema_assembler_policy_enrichment_absent_when_none(self):
        """Test policy_bot_enrichment absent when policy_enrichment is None."""
        import json

        from app.pipelines.master_schema.formatters.assembly import (
            MasterSchemaAssemblerNode,
        )

        node = MasterSchemaAssemblerNode()

        with patch(
            "app.pipelines.master_schema.formatters.assembly.feature_flag_service",
            new_callable=AsyncMock,
        ) as mock_ff:
            mock_ff.is_enabled.return_value = False
            result = asyncio.run(
                node.run_async(
                    claim_id="C1",
                    trans_id="T1",
                    org_id="O1",
                    encounter_id="E1",
                    claim_object={"claim": {}},
                    dap={},
                    phys_ex={},
                    hopi={},
                    orders={},
                    original_837="",
                    loop2000s="",
                    patient_encounter={},
                    clinical_notes=[],
                    policy_enrichment=None,
                )
            )
        master_schema = json.loads(result["result"])
        assert "policy_bot_enrichment" not in master_schema
        assert "policy_bot_enrichment_timestamp" not in master_schema

    def test_master_schema_assembler_policy_enrichment_included_when_present(self):
        """Test policy_bot_enrichment included when policy_enrichment has data."""
        import json

        from app.pipelines.master_schema.formatters.assembly import (
            MasterSchemaAssemblerNode,
        )

        node = MasterSchemaAssemblerNode()
        enrichment_data = {
            "policy_bot_enrichment": [{"policy_id": "P1", "matched": True}],
            "policy_bot_enrichment_timestamp": "2026-04-15T00:00:00+00:00",
        }

        with patch(
            "app.pipelines.master_schema.formatters.assembly.feature_flag_service",
            new_callable=AsyncMock,
        ) as mock_ff:
            mock_ff.is_enabled.return_value = False
            result = asyncio.run(
                node.run_async(
                    claim_id="C1",
                    trans_id="T1",
                    org_id="O1",
                    encounter_id="E1",
                    claim_object={"claim": {}},
                    dap={},
                    phys_ex={},
                    hopi={},
                    orders={},
                    original_837="",
                    loop2000s="",
                    patient_encounter={},
                    clinical_notes=[],
                    policy_enrichment=enrichment_data,
                )
            )
        master_schema = json.loads(result["result"])
        assert (
            master_schema["policy_bot_enrichment"]
            == enrichment_data["policy_bot_enrichment"]
        )
        assert (
            master_schema["policy_bot_enrichment_timestamp"]
            == enrichment_data["policy_bot_enrichment_timestamp"]
        )


class TestAdditionalFormatterCoverage:
    """Additional tests to improve coverage of formatter functions."""

    def test_combine_claim_and_remittance_with_full_data(self):
        """Test combine_claim_and_remittance with comprehensive data."""
        from app.pipelines.master_schema.formatters import (
            combine_claim_and_remittance,
        )

        # Both parameters are lists, not dicts
        submission_lines = [
            {
                "referenceId": "REF-001",
                "diagnosisCodes": ["E11.9"],
                "amountBilled": "100.00",
            }
        ]

        remittance_list = [
            {
                "referenceId": "REF-001",
                "allowed_amt": "80.0",
                "paid_amt": "75.0",
                "carcs": [],
            }
        ]

        result = combine_claim_and_remittance(submission_lines, remittance_list)

        assert len(result) == 1
        service_line = result[0]
        assert "submission" in service_line
        assert "remittance" in service_line
        assert service_line["remittance"]["allowedAmount"] == 80.0
        assert service_line["remittance"]["paidAmount"] == 75.0

    def test_format_trans_detail_with_null_amounts(self):
        """Test format_trans_detail handles null amounts."""
        from app.pipelines.master_schema.formatters import format_trans_detail

        trans_detail_records = [
            {
                "service_line_number": 1,
                "allowed_amt": None,
                "paid_amt": "",
                "adj_amt": "invalid",
                "deduct_amt": "20.0",
            }
        ]

        result = format_trans_detail(trans_detail_records)

        assert len(result) == 1
        assert result[0]["allowed_amt"] == 0.0
        assert result[0]["paid_amt"] == 0.0
        assert result[0]["adj_amt"] == 0.0
        assert result[0]["deduct_amt"] == 20.0

    def test_claim_formatter_node_with_empty_loops(self):
        """Test ClaimFormatterNode handles empty loop data."""
        from app.pipelines.master_schema.formatters import ClaimFormatterNode

        node = ClaimFormatterNode()
        result = asyncio.run(
            node.run_async(
                trans_detail=[],
                adjustments=[],
                loop_2300_2000a=[],
                loop_2400=[],
                loop_2000b=[],
            )
        )

        assert "claim_object" in result
        claim_object = result["claim_object"]
        # claim_object has structure: {"claim": {...}}
        assert "claim" in claim_object
        claim = claim_object["claim"]
        assert "loop2300" in claim
        assert "serviceLines" in claim

    def test_dap_formatter_with_empty_data(self):
        """Test DAPFormatterNode handles empty data."""
        from app.pipelines.master_schema.formatters import DAPFormatterNode

        dap_data = []

        node = DAPFormatterNode()
        result = asyncio.run(node.run_async(dap_data))

        # Should not crash, should handle gracefully
        assert "dap_data" in result

    def test_orders_formatter_with_various_act_classes(self):
        """Test OrdersFormatterNode with different activity classes."""
        from app.pipelines.master_schema.formatters import OrdersFormatterNode

        orders_data = [
            {
                "create_timestamp": "2024-01-15",
                "actClass": "OBS",
                "actDescription": "Lab test",
            },
            {
                "create_timestamp": "2024-01-14",
                "actClass": "PROC",
                "actDescription": "Procedure",
            },
            {
                "create_timestamp": "2024-01-13",
                "actClass": "SPLY",
                "actDescription": "Supply order",
            },
        ]

        node = OrdersFormatterNode()
        result = asyncio.run(node.run_async(orders_data))

        assert len(result["orders_history"]["orders"]) == 3


class TestFormatterSyncWrappers:
    """Sync wrapper tests for formatter nodes that are async-only."""

    @pytest.mark.parametrize(
        ("node", "args"),
        [
            (DiagnosisCodeExtractorNode(), ({"claim": {}},)),
            (DiagnosisCodeEnricherNode(), ({}, {"claim": {}})),
            (
                EncounterTimestampFormatterNode(),
                ([{"create_timestamp": "2024-01-01 00:00:00"}],),
            ),
            (PhysicalExamFormatterNode(), ([],)),
            (DAPFormatterNode(), ([],)),
            (OrdersFormatterNode(), ([],)),
            (HOPIFormatterNode(), ([],)),
            (FrontendEncounterFormatterNode(), ([],)),
        ],
    )
    def test_sync_wrapper_requires_async(self, node, args):
        """Formatter sync wrappers should enforce async execution."""
        with pytest.raises(NotImplementedError, match="only supports async execution"):
            node.run(*args)

    def test_x837_and_output_formatter_sync_wrappers_require_async(self):
        """Additional wrapper coverage for X837 and OutputFormatter."""
        from app.pipelines.master_schema.formatters import (
            OutputFormatterNode,
            X837ReconstructorNode,
        )

        with pytest.raises(NotImplementedError, match="only supports async execution"):
            X837ReconstructorNode().run([], [], [])
        with pytest.raises(NotImplementedError, match="only supports async execution"):
            asyncio.run(OutputFormatterNode().run({"claim": {}}, {"ok": True}))


class TestFormatterEdgeCases:
    """Edge-case branches for formatter internals."""

    def test_encounter_timestamp_formatter_empty_inputs(self):
        """Empty timestamp payload should return empty formatted values."""
        node = EncounterTimestampFormatterNode()
        assert asyncio.run(node.run_async([])) == {
            "ts_four_months_ago": "",
            "encounter_timestamp": "",
        }
        assert asyncio.run(node.run_async([{"create_timestamp": ""}])) == {
            "ts_four_months_ago": "",
            "encounter_timestamp": "",
        }

    def test_encounter_timestamp_formatter_day_overflow_adjustment(self):
        """4-month subtraction should handle invalid day by stepping backward."""
        node = EncounterTimestampFormatterNode()
        result = asyncio.run(
            node.run_async([{"create_timestamp": "2024-03-31 10:00:00"}])
        )
        assert result["ts_four_months_ago"].startswith("2023-11-30")

    def test_dap_formatter_priority_fallback_and_unknown_date(self):
        """DAP formatter should handle missing timestamp and priority fallback."""
        node = DAPFormatterNode()
        result = asyncio.run(
            node.run_async(
                [
                    {
                        "enc_id": None,
                        "DAP": "D",
                        "Description": "Unknown timestamp diagnosis",
                        "diagnosis_code_id": "I10",
                        "create_timestamp": None,
                    }
                ]
            )
        )
        entry = result["dap_data"]["dap"][0]
        assert entry["EncounterDate"] == "unknown"
        assert entry["DiagnosisPriority"] == 999

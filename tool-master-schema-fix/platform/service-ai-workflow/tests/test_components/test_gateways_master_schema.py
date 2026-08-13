"""Tests for master schema gateway components."""

import asyncio
import json
from unittest.mock import AsyncMock, MagicMock

import pytest
from pydantic import BaseModel

from app.pipelines.master_schema.gateways import (
    AdjustmentsRetrieverNode,
    DAPRetrieverNode,
    DiagnosisCodeRetrieverNode,
    ElasticsearchPusherNode,
    EncounterRetrieverNode,
    EncounterTimestampRetrieverNode,
    FrontendEncounterRetrieverNode,
    HOPIRetrieverNode,
    Loop2000BRetrieverNode,
    Loop2300And2000ARetrieverNode,
    Loop2400RetrieverNode,
    OrdersRetrieverNode,
    PhysicalExamRetrieverNode,
    TransDetailRetrieverNode,
    normalize_nulls_to_empty_strings,
)
from app.utils.schema_query_builder import SchemaQueryBuilder


class _NormalizeAddressModel(BaseModel):
    street: str | None = None
    apt: str | None = None


class _NormalizePersonModel(BaseModel):
    name: str | None = None
    middle: str | None = None
    address: _NormalizeAddressModel | None = None


class _NormalizeServiceLineModel(BaseModel):
    code: str | None = None
    description: str | None = None


class _NormalizeClaimModel(BaseModel):
    serviceLines: list[_NormalizeServiceLineModel] | None = None


class _NormalizeRootModel(BaseModel):
    claim: _NormalizeClaimModel | None = None


def _safe_schema_gateway_init(self, data_client=None):
    """Test-local init that avoids Haystack/super() constructor issues."""
    self.data_client = data_client or MagicMock()
    self.query_builder = SchemaQueryBuilder()


@pytest.fixture(autouse=True)
def _patch_schema_gateway_constructors(monkeypatch):
    """Patch schema-aware gateway constructors for test-only instantiation."""
    for node_cls in [
        AdjustmentsRetrieverNode,
        DAPRetrieverNode,
        EncounterRetrieverNode,
        EncounterTimestampRetrieverNode,
        FrontendEncounterRetrieverNode,
        HOPIRetrieverNode,
        Loop2000BRetrieverNode,
        Loop2300And2000ARetrieverNode,
        Loop2400RetrieverNode,
        OrdersRetrieverNode,
        PhysicalExamRetrieverNode,
        TransDetailRetrieverNode,
    ]:
        monkeypatch.setattr(node_cls, "__init__", _safe_schema_gateway_init)


class TestNormalizeNullsToEmptyStrings:
    """Test the normalize_nulls_to_empty_strings utility function."""

    def test_normalize_none_to_none(self):
        """Test that a top-level None stays None without schema context."""
        assert normalize_nulls_to_empty_strings(None) is None

    def test_normalize_none_string_annotation_to_empty_string(self):
        """Test that string-typed None values become empty strings."""
        assert normalize_nulls_to_empty_strings(None, str) == ""

    def test_normalize_dict_with_nulls(self):
        """Test dict normalization stringifies nulls for string-typed fields."""
        input_dict = {
            "name": "John",
            "middle": None,
            "address": {"street": "Main", "apt": None},
        }
        result = normalize_nulls_to_empty_strings(input_dict, _NormalizePersonModel)
        assert result["middle"] == ""
        assert result["address"]["apt"] == ""
        assert result["name"] == "John"

    def test_normalize_list_with_nulls(self):
        """Test list normalization uses item type annotations."""
        input_list = ["a", None, "b", None]
        result = normalize_nulls_to_empty_strings(input_list, list[str])
        assert result == ["a", "", "b", ""]

    def test_normalize_nested_structure(self):
        """Test deeply nested structure preserves keys and stringifies nulls."""
        input_data = {
            "claim": {
                "serviceLines": [
                    {"code": "99213", "description": None},
                    {"code": None, "description": "Visit"},
                ]
            }
        }
        result = normalize_nulls_to_empty_strings(input_data, _NormalizeRootModel)
        assert result["claim"]["serviceLines"][0] == {
            "code": "99213",
            "description": "",
        }
        assert result["claim"]["serviceLines"][1] == {
            "code": "",
            "description": "Visit",
        }


class TestEncounterRetrieverNode:
    """Test EncounterRetrieverNode component."""

    def test_initialization_default(self):
        """Test node initialization with default data_client."""
        node = EncounterRetrieverNode()
        assert node.data_client is not None

    def test_initialization_with_client(self):
        """Test node initialization with provided data_client."""
        mock_client = MagicMock()
        node = EncounterRetrieverNode(data_client=mock_client)
        assert node.data_client is mock_client

    def test_sql_query_construction(self):
        """Test that correct SQL query is constructed."""
        mock_client = MagicMock()
        mock_client.execute_sql = AsyncMock(
            return_value={"rows": [{"person_id": "P123", "enc_id": "E456"}]}
        )

        node = EncounterRetrieverNode(data_client=mock_client)
        result = asyncio.run(
            node.run_async(claim_id="CLM001", connection_id="conn1", org_id="org1")
        )

        # Verify SQL was called with correct parameters
        mock_client.execute_sql.assert_awaited_once()
        call_kwargs = mock_client.execute_sql.call_args[1]
        assert call_kwargs["connection_id"] == "conn1"
        assert "SELECT person_id, enc_id FROM dbo.claims" in call_kwargs["sql"]
        assert "WHERE claim_id = 'CLM001'" in call_kwargs["sql"]

        # Verify result
        assert result["person_id"] == "P123"
        assert result["enc_id"] == "E456"

    def test_successful_retrieval(self):
        """Test successful encounter retrieval."""
        mock_client = MagicMock()
        mock_client.execute_sql = AsyncMock(
            return_value={"rows": [{"person_id": "P123", "enc_id": "E456"}]}
        )

        node = EncounterRetrieverNode(data_client=mock_client)
        result = asyncio.run(
            node.run_async(claim_id="CLM001", connection_id="conn1", org_id="org1")
        )

        assert result["person_id"] == "P123"
        assert result["enc_id"] == "E456"

    def test_no_rows_raises_error(self):
        """Test that RuntimeError is raised when no rows found."""
        mock_client = MagicMock()
        mock_client.execute_sql = AsyncMock(return_value={"rows": []})

        node = EncounterRetrieverNode(data_client=mock_client)

        with pytest.raises(RuntimeError, match="Encounter retrieval failed"):
            asyncio.run(
                node.run_async(claim_id="CLM001", connection_id="conn1", org_id="org1")
            )

    def test_database_error_wrapped(self):
        """Test that database errors are wrapped in RuntimeError."""
        mock_client = MagicMock()
        mock_client.execute_sql = AsyncMock(
            side_effect=Exception("Database connection failed")
        )

        node = EncounterRetrieverNode(data_client=mock_client)

        with pytest.raises(RuntimeError, match="Encounter retrieval failed"):
            asyncio.run(
                node.run_async(claim_id="CLM001", connection_id="conn1", org_id="org1")
            )

    def test_sync_wrapper_requires_async(self):
        """Test that sync run method enforces async usage."""
        mock_client = MagicMock()
        mock_client.execute_sql = AsyncMock(
            return_value={"rows": [{"person_id": "P123", "enc_id": "E456"}]}
        )

        node = EncounterRetrieverNode(data_client=mock_client)
        with pytest.raises(NotImplementedError, match="only supports async execution"):
            node.run(claim_id="CLM001", connection_id="conn1", org_id="org1")


class TestTransDetailRetrieverNode:
    """Test TransDetailRetrieverNode component."""

    def test_sql_query_uses_trans_id(self):
        """Test SQL query includes trans_id filter."""
        mock_client = MagicMock()
        mock_client.execute_sql = AsyncMock(return_value={"rows": []})

        node = TransDetailRetrieverNode(data_client=mock_client)
        asyncio.run(node.run_async(trans_id="T123", connection_id="conn1"))

        call_kwargs = mock_client.execute_sql.call_args[1]
        assert "WHERE trans_id = 'T123'" in call_kwargs["sql"]
        assert "dbo.trans_detail" in call_kwargs["sql"]

    def test_returns_multiple_records(self):
        """Test that multiple trans_detail records are returned."""
        mock_client = MagicMock()
        mock_client.execute_sql = AsyncMock(
            return_value={
                "rows": [
                    {"trans_id": "T123", "allowed_amt": 200},
                    {"trans_id": "T123", "allowed_amt": 150},
                ]
            }
        )

        node = TransDetailRetrieverNode(data_client=mock_client)
        result = asyncio.run(node.run_async(trans_id="T123", connection_id="conn1"))

        assert len(result["trans_detail"]) == 2


class TestAdjustmentsRetrieverNode:
    """Test AdjustmentsRetrieverNode component."""

    def test_sql_includes_reason_code_join(self):
        """Test that SQL includes LEFT JOIN with reason_code_mstr."""
        mock_client = MagicMock()
        mock_client.execute_sql = AsyncMock(return_value={"rows": []})

        node = AdjustmentsRetrieverNode(data_client=mock_client)
        asyncio.run(node.run_async(trans_id="T123", connection_id="conn1"))

        call_kwargs = mock_client.execute_sql.call_args[1]
        sql = call_kwargs["sql"]
        assert "dbo.claim_trans_adjustments" in sql
        assert "dbo.reason_code_mstr" in sql
        assert "LEFT JOIN" in sql
        assert "ROW_NUMBER()" in sql

    def test_returns_adjustments_with_descriptions(self):
        """Test that adjustments include reason code descriptions."""
        mock_client = MagicMock()
        mock_client.execute_sql = AsyncMock(
            return_value={
                "rows": [
                    {
                        "group_code": "PR",
                        "reason_code": "1",
                        "description": "Deductible",
                    }
                ]
            }
        )

        node = AdjustmentsRetrieverNode(data_client=mock_client)
        result = asyncio.run(node.run_async(trans_id="T123", connection_id="conn1"))

        assert result["adjustments"][0]["description"] == "Deductible"


class TestLoop2300And2000ARetrieverNode:
    """Test Loop2300And2000ARetrieverNode component."""

    def test_sql_includes_all_diagnosis_codes(self):
        """Test SQL includes all 12 diagnosis code fields."""
        mock_client = MagicMock()
        mock_client.execute_sql = AsyncMock(return_value={"rows": []})

        node = Loop2300And2000ARetrieverNode(data_client=mock_client)
        asyncio.run(node.run_async(claim_id="CLM001", connection_id="conn1"))

        call_kwargs = mock_client.execute_sql.call_args[1]
        sql = call_kwargs["sql"]

        # Check all 12 diagnosis codes are selected
        for i in range(1, 13):
            assert f"diagnosis_code_id_{i}" in sql

    def test_sql_includes_provider_fields(self):
        """Test SQL includes provider and facility fields."""
        mock_client = MagicMock()
        mock_client.execute_sql = AsyncMock(return_value={"rows": []})

        node = Loop2300And2000ARetrieverNode(data_client=mock_client)
        asyncio.run(node.run_async(claim_id="CLM001", connection_id="conn1"))

        call_kwargs = mock_client.execute_sql.call_args[1]
        sql = call_kwargs["sql"]

        assert "phys_last_name" in sql
        assert "rend_phys_npi_nbr" in sql
        assert "service_fac_npi_nbr" in sql
        assert "bill_to_name" in sql

    def test_sql_includes_claim_totals_subquery(self):
        """Test SQL includes subquery for claim totals."""
        mock_client = MagicMock()
        mock_client.execute_sql = AsyncMock(return_value={"rows": []})

        node = Loop2300And2000ARetrieverNode(data_client=mock_client)
        asyncio.run(node.run_async(claim_id="CLM001", connection_id="conn1"))

        call_kwargs = mock_client.execute_sql.call_args[1]
        sql = call_kwargs["sql"]

        assert "total_line_charges" in sql
        assert "extra_narrative_data" in sql
        assert "STRING_AGG" in sql


class TestLoop2000BRetrieverNode:
    """Test Loop2000BRetrieverNode component."""

    def test_sql_includes_payer_joins(self):
        """Test SQL includes joins to person_payer and payer_mstr."""
        mock_client = MagicMock()
        mock_client.execute_sql = AsyncMock(return_value={"rows": []})

        node = Loop2000BRetrieverNode(data_client=mock_client)
        asyncio.run(node.run_async(claim_id="CLM001", connection_id="conn1"))

        call_kwargs = mock_client.execute_sql.call_args[1]
        sql = call_kwargs["sql"]

        assert "dbo.person_payer" in sql
        assert "dbo.payer_mstr" in sql
        assert "LEFT JOIN" in sql

    def test_returns_patient_and_payer_data(self):
        """Test that patient and payer data are returned."""
        mock_client = MagicMock()
        mock_client.execute_sql = AsyncMock(
            return_value={
                "rows": [
                    {
                        "patient_last_name": "Doe",
                        "claim_payer_name": "Blue Cross",
                        "payer_nbr": "12345",
                    }
                ]
            }
        )

        node = Loop2000BRetrieverNode(data_client=mock_client)
        result = asyncio.run(node.run_async(claim_id="CLM001", connection_id="conn1"))

        assert result["loop_2000b"][0]["patient_last_name"] == "Doe"
        assert result["loop_2000b"][0]["claim_payer_name"] == "Blue Cross"


class TestLoop2400RetrieverNode:
    """Test Loop2400RetrieverNode component."""

    def test_sql_includes_service_item_join(self):
        """Test SQL includes OUTER APPLY for service item descriptions."""
        mock_client = MagicMock()
        mock_client.execute_sql = AsyncMock(return_value={"rows": []})

        node = Loop2400RetrieverNode(data_client=mock_client)
        asyncio.run(node.run_async(claim_id="CLM001", connection_id="conn1"))

        call_kwargs = mock_client.execute_sql.call_args[1]
        sql = call_kwargs["sql"]

        assert "OUTER APPLY" in sql
        assert "service_item_mstr" in sql
        assert "hcpcs_procedure_description" in sql

    def test_sql_orders_by_sequence(self):
        """Test SQL orders results by sequence_nbr."""
        mock_client = MagicMock()
        mock_client.execute_sql = AsyncMock(return_value={"rows": []})

        node = Loop2400RetrieverNode(data_client=mock_client)
        asyncio.run(node.run_async(claim_id="CLM001", connection_id="conn1"))

        call_kwargs = mock_client.execute_sql.call_args[1]
        sql = call_kwargs["sql"]

        assert "ORDER BY sequence_nbr ASC" in sql


class TestDiagnosisCodeRetrieverNode:
    """Test DiagnosisCodeRetrieverNode component."""

    def test_initialization_with_custom_index(self):
        """Test initialization with custom index name."""
        node = DiagnosisCodeRetrieverNode(index="custom_medical_codes")
        assert node.index == "custom_medical_codes"

    def test_empty_codes_returns_empty_response(self):
        """Test that empty code list returns empty response without ES query."""
        mock_client = MagicMock()
        mock_client.search_docs = AsyncMock()

        node = DiagnosisCodeRetrieverNode(data_client=mock_client)
        result = asyncio.run(node.run_async(dx_codes=[]))

        # Should not call ES
        mock_client.search_docs.assert_not_awaited()
        assert result["es_response"]["hits"]["hits"] == []

    def test_query_body_structure(self):
        """Test that ES query body is correctly structured."""
        mock_client = MagicMock()
        mock_client.search_docs = AsyncMock(return_value={"hits": {"hits": []}})

        node = DiagnosisCodeRetrieverNode(data_client=mock_client)
        asyncio.run(node.run_async(dx_codes=["E11.9", "I10"]))

        call_kwargs = mock_client.search_docs.call_args[1]
        query_body = call_kwargs["query_body"]

        assert query_body["size"] == 100
        assert "nested" in query_body["query"]["bool"]["should"][0]
        assert query_body["query"]["bool"]["should"][0]["nested"]["path"] == "codes"

    def test_query_includes_inner_hits(self):
        """Test that query includes inner_hits for nested results."""
        mock_client = MagicMock()
        mock_client.search_docs = AsyncMock(return_value={"hits": {"hits": []}})

        node = DiagnosisCodeRetrieverNode(data_client=mock_client)
        asyncio.run(node.run_async(dx_codes=["E11.9"]))

        call_kwargs = mock_client.search_docs.call_args[1]
        query_body = call_kwargs["query_body"]
        nested_query = query_body["query"]["bool"]["should"][0]["nested"]

        assert "inner_hits" in nested_query
        assert nested_query["inner_hits"]["name"] == "dx"

    def test_elasticsearch_error_returns_empty(self):
        """Test that ES errors are caught and empty response returned."""
        mock_client = MagicMock()
        mock_client.search_docs = AsyncMock(
            side_effect=Exception("ES connection failed")
        )

        node = DiagnosisCodeRetrieverNode(data_client=mock_client)
        result = asyncio.run(node.run_async(dx_codes=["E11.9"]))

        # Should return empty response, not raise
        assert result["es_response"]["hits"]["hits"] == []


class TestEncounterTimestampRetrieverNode:
    """Test EncounterTimestampRetrieverNode component."""

    def test_sql_uses_top_1_and_order_by(self):
        """Test SQL uses TOP 1 and orders by timestamp DESC."""
        mock_client = MagicMock()
        mock_client.execute_sql = AsyncMock(return_value={"rows": []})

        node = EncounterTimestampRetrieverNode(data_client=mock_client)
        asyncio.run(node.run_async(enc_id="E123", connection_id="conn1"))

        call_kwargs = mock_client.execute_sql.call_args[1]
        sql = call_kwargs["sql"]

        assert "SELECT TOP 1 create_timestamp" in sql
        assert "ORDER BY create_timestamp DESC" in sql
        assert "WHERE enc_id = 'E123'" in sql


class TestClinicalDataRetrievers:
    """Test clinical data retriever nodes (PhysicalExam, DAP, Orders, HOPI)."""

    def test_physical_exam_sql_filters_correctly(self):
        """Test PhysicalExamRetrieverNode SQL filtering logic."""
        mock_client = MagicMock()
        mock_client.execute_sql = AsyncMock(return_value={"rows": []})

        node = PhysicalExamRetrieverNode(data_client=mock_client)
        asyncio.run(
            node.run_async(
                person_id="P123",
                encounter_timestamp="2024-01-15 10:00:00.000",
                connection_id="conn1",
            )
        )

        call_kwargs = mock_client.execute_sql.call_args[1]
        sql = call_kwargs["sql"]

        assert "dbo.[PhysExamExtPop_]" in sql
        assert "WHERE person_id = 'P123'" in sql
        assert "CAST('2024-01-15 10:00:00.000' AS DATETIME2)" in sql
        assert "ExamResult != 'Neg'" in sql
        assert "ExamFindings IS NOT NULL" in sql

    def test_dap_sql_uses_timestamp_casting(self):
        """Test DAPRetrieverNode uses DATETIME2 casting."""
        mock_client = MagicMock()
        mock_client.execute_sql = AsyncMock(return_value={"rows": []})

        node = DAPRetrieverNode(data_client=mock_client)
        asyncio.run(
            node.run_async(
                person_id="P123",
                encounter_timestamp="2024-01-15 10:00:00.000",
                connection_id="conn1",
            )
        )

        call_kwargs = mock_client.execute_sql.call_args[1]
        sql = call_kwargs["sql"]

        assert "dbo.[CARD_DAP_]" in sql
        assert "CAST" in sql
        assert "AS DATETIME2" in sql

    def test_orders_sql_includes_all_fields(self):
        """Test OrdersRetrieverNode SQL includes all required fields."""
        mock_client = MagicMock()
        mock_client.execute_sql = AsyncMock(return_value={"rows": []})

        node = OrdersRetrieverNode(data_client=mock_client)
        asyncio.run(
            node.run_async(
                person_id="P123",
                encounter_timestamp="2024-01-15 10:00:00.000",
                connection_id="conn1",
            )
        )

        call_kwargs = mock_client.execute_sql.call_args[1]
        sql = call_kwargs["sql"]

        assert "actClass" in sql
        assert "actDescription" in sql
        assert "actStatus" in sql
        assert "dbo.[order_]" in sql

    def test_hopi_sql_uses_column_aliases(self):
        """Test HOPIRetrieverNode SQL uses column aliases."""
        mock_client = MagicMock()
        mock_client.execute_sql = AsyncMock(return_value={"rows": []})

        node = HOPIRetrieverNode(data_client=mock_client)
        asyncio.run(
            node.run_async(
                person_id="P123",
                encounter_timestamp="2024-01-15 10:00:00.000",
                connection_id="conn1",
            )
        )

        call_kwargs = mock_client.execute_sql.call_args[1]
        sql = call_kwargs["sql"]

        assert "txt_chief_complaint AS ChiefComplaint" in sql
        assert "txt_note AS Note" in sql
        assert "dbo.[hopi_ex_]" in sql


class TestFrontendEncounterRetrieverNode:
    """Test FrontendEncounterRetrieverNode component."""

    def test_sql_selects_frontend_fields(self):
        """Test SQL selects fields needed for frontend."""
        mock_client = MagicMock()
        mock_client.execute_sql = AsyncMock(return_value={"rows": []})

        node = FrontendEncounterRetrieverNode(data_client=mock_client)
        asyncio.run(node.run_async(enc_id="E123", connection_id="conn1"))

        call_kwargs = mock_client.execute_sql.call_args[1]
        sql = call_kwargs["sql"]

        assert "checkin_datetime" in sql
        assert "checkout_datetime" in sql
        assert "enc_nbr" in sql
        assert "practice_id" in sql
        assert "person_id" in sql


class TestElasticsearchPusherNode:
    """Test ElasticsearchPusherNode component."""

    def test_initialization_with_custom_index(self):
        """Test initialization with custom index."""
        node = ElasticsearchPusherNode(index="custom_index")
        assert node.index == "custom_index"

    def test_parses_json_and_preserves_schema_valid_nulls(self):
        """Test that persisted documents keep nullable fields as null."""
        mock_client = MagicMock()
        mock_client.search_docs = AsyncMock(return_value={"hits": {"hits": []}})
        mock_client.create_document = AsyncMock(
            return_value={"doc_id": "doc123", "result": "created"}
        )

        master_schema_json = json.dumps(
            {
                "claim_id": "CLM001",
                "encounter_id": "ENC001",
                "trans_id": "TRX001",
                "org_id": "ORG001",
                "status": None,
                "claim": {
                    "claimIdNumber": None,
                    "serviceLines": [
                        {
                            "submission": {
                                "modifiers": None,
                                "diagnosisPointers": None,
                            }
                        }
                    ],
                },
            }
        )

        node = ElasticsearchPusherNode(index="test_index", data_client=mock_client)
        asyncio.run(node.run_async(master_schema_json))

        # Verify search was performed first and create was called
        mock_client.search_docs.assert_awaited_once()
        mock_client.create_document.assert_awaited_once()
        call_kwargs = mock_client.create_document.call_args[1]

        doc_body = call_kwargs["document_body"]
        assert doc_body["status"] is None
        assert doc_body["claim"]["claimIdNumber"] is None
        submission = doc_body["claim"]["serviceLines"][0]["submission"]
        assert submission["modifiers"] is None
        assert submission["diagnosisPointers"] is None

    def test_returns_save_result(self):
        """Test that save result is returned."""
        mock_client = MagicMock()
        mock_client.search_docs = AsyncMock(return_value={"hits": {"hits": []}})
        mock_client.create_document = AsyncMock(
            return_value={
                "doc_id": "doc123",
                "index": "test_index",
                "result": "created",
            }
        )

        master_schema_json = json.dumps({"claim_id": "CLM001", "org_id": "ORG001"})

        node = ElasticsearchPusherNode(index="test_index", data_client=mock_client)
        result = asyncio.run(node.run_async(master_schema_json))

        assert result["save_result"]["doc_id"] == "doc123"
        assert result["save_result"]["result"] == "created"

    def test_updates_existing_document(self):
        """Test that an existing document is updated instead of creating a new one."""
        mock_client = MagicMock()
        mock_client.search_docs = AsyncMock(
            return_value={"hits": {"hits": [{"_id": "existing123", "_source": {}}]}}
        )
        mock_client.update_document = AsyncMock(
            return_value={
                "doc_id": "existing123",
                "index": "test_index",
                "result": "updated",
            }
        )

        master_schema_json = json.dumps({"claim_id": "CLM001", "org_id": "ORG001"})

        node = ElasticsearchPusherNode(index="test_index", data_client=mock_client)
        result = asyncio.run(node.run_async(master_schema_json))

        mock_client.search_docs.assert_awaited_once()
        mock_client.update_document.assert_awaited_once_with(
            index="test_index",
            doc_id="existing123",
            document_body={"claim_id": "CLM001", "org_id": "ORG001"},
        )
        mock_client.create_document.assert_not_called()
        assert result["save_result"]["result"] == "updated"
        assert result["save_result"]["doc_id"] == "existing123"

    def test_invalid_json_raises_error(self):
        """Test that invalid JSON raises RuntimeError."""
        mock_client = MagicMock()

        node = ElasticsearchPusherNode(index="test_index", data_client=mock_client)

        with pytest.raises(RuntimeError, match="Failed to save master schema"):
            asyncio.run(node.run_async("invalid json {"))

    def test_elasticsearch_error_wrapped(self):
        """Test that ES errors are wrapped in RuntimeError."""
        mock_client = MagicMock()
        mock_client.search_docs = AsyncMock(return_value={"hits": {"hits": []}})
        mock_client.create_document = AsyncMock(
            side_effect=Exception("ES indexing failed")
        )

        master_schema_json = json.dumps({"claim_id": "CLM001", "org_id": "ORG001"})

        node = ElasticsearchPusherNode(index="test_index", data_client=mock_client)

        with pytest.raises(RuntimeError, match="Failed to save master schema"):
            asyncio.run(node.run_async(master_schema_json))


class TestAdditionalGatewayCoverage:
    """Additional tests for complete gateway coverage."""

    def test_normalize_handles_nested_structures(self):
        """Test nested normalization keeps non-string nulls unchanged."""

        class _NestedLevel(BaseModel):
            level3: str | None = None
            values: list[int | None] | None = None

        class _NestedRoot(BaseModel):
            level1: _NestedLevel | None = None

        input_data = {
            "level1": {"level3": None, "values": [1, None]},
        }

        result = normalize_nulls_to_empty_strings(input_data, _NestedRoot)

        assert result["level1"]["level3"] == ""
        assert result["level1"]["values"] == [1, None]

    def test_normalize_preserves_other_types(self):
        """Test normalize_nulls_to_empty_strings preserves non-None types."""
        input_data = {
            "string": "value",
            "number": 42,
            "float": 3.14,
            "bool": True,
            "zero": 0,
            "empty_string": "",
        }

        result = normalize_nulls_to_empty_strings(input_data)

        assert result["string"] == "value"
        assert result["number"] == 42
        assert result["float"] == 3.14
        assert result["bool"] is True
        assert result["zero"] == 0
        assert result["empty_string"] == ""

    def test_diagnosis_code_retriever_empty_codes(self):
        """Test DiagnosisCodeRetrieverNode with empty code list."""
        mock_client = MagicMock()

        node = DiagnosisCodeRetrieverNode(data_client=mock_client)
        result = asyncio.run(node.run_async(dx_codes=[]))

        # Should return empty hits without calling ES
        assert result["es_response"]["hits"]["hits"] == []

    def test_encounter_retriever_handles_no_results(self):
        """Test EncounterRetrieverNode handles empty result set."""
        mock_client = MagicMock()
        mock_client.execute_sql = AsyncMock(return_value={"rows": []})

        node = EncounterRetrieverNode(data_client=mock_client)

        with pytest.raises(RuntimeError, match="Encounter retrieval failed"):
            asyncio.run(
                node.run_async(
                    claim_id="MISSING",
                    connection_id="CONN-001",
                    org_id="ORG-001",
                )
            )


class TestGatewaySyncWrappers:
    """Sync wrapper tests for master schema gateway nodes."""

    @pytest.mark.parametrize(
        ("node_cls", "kwargs"),
        [
            (
                TransDetailRetrieverNode,
                {"trans_id": "T1", "connection_id": "c1"},
            ),
            (
                AdjustmentsRetrieverNode,
                {"trans_id": "T1", "connection_id": "c1"},
            ),
            (
                Loop2300And2000ARetrieverNode,
                {"claim_id": "C1", "connection_id": "c1"},
            ),
            (
                Loop2000BRetrieverNode,
                {"claim_id": "C1", "connection_id": "c1"},
            ),
            (
                Loop2400RetrieverNode,
                {"claim_id": "C1", "connection_id": "c1"},
            ),
            (
                DiagnosisCodeRetrieverNode,
                {"dx_codes": ["E11.9"]},
            ),
            (
                EncounterTimestampRetrieverNode,
                {"enc_id": "E1", "connection_id": "c1"},
            ),
            (
                PhysicalExamRetrieverNode,
                {
                    "person_id": "P1",
                    "encounter_timestamp": "2024-01-01 00:00:00.000",
                    "connection_id": "c1",
                },
            ),
            (
                DAPRetrieverNode,
                {
                    "person_id": "P1",
                    "encounter_timestamp": "2024-01-01 00:00:00.000",
                    "connection_id": "c1",
                },
            ),
            (
                OrdersRetrieverNode,
                {
                    "person_id": "P1",
                    "encounter_timestamp": "2024-01-01 00:00:00.000",
                    "connection_id": "c1",
                },
            ),
            (
                HOPIRetrieverNode,
                {
                    "person_id": "P1",
                    "encounter_timestamp": "2024-01-01 00:00:00.000",
                    "connection_id": "c1",
                },
            ),
            (
                FrontendEncounterRetrieverNode,
                {"enc_id": "E1", "connection_id": "c1"},
            ),
            (
                ElasticsearchPusherNode,
                {"master_schema_json": "{}"},
            ),
        ],
    )
    def test_sync_wrapper_requires_async(self, node_cls, kwargs):
        """All sync run wrappers should enforce async execution."""
        node = node_cls(data_client=MagicMock())
        with pytest.raises(NotImplementedError, match="only supports async execution"):
            node.run(**kwargs)


class TestGatewayErrorPaths:
    """Exercise retriever RuntimeError branches for better coverage."""

    @pytest.mark.parametrize(
        ("node_cls", "kwargs", "expected"),
        [
            (
                TransDetailRetrieverNode,
                {"trans_id": "T1", "connection_id": "c1"},
                "Transaction detail retrieval failed",
            ),
            (
                AdjustmentsRetrieverNode,
                {"trans_id": "T1", "connection_id": "c1"},
                "Adjustments retrieval failed",
            ),
            (
                Loop2300And2000ARetrieverNode,
                {"claim_id": "C1", "connection_id": "c1"},
                "Loop 2300/2000A retrieval failed",
            ),
            (
                Loop2000BRetrieverNode,
                {"claim_id": "C1", "connection_id": "c1"},
                "Loop 2000B retrieval failed",
            ),
            (
                Loop2400RetrieverNode,
                {"claim_id": "C1", "connection_id": "c1"},
                "Loop 2400 retrieval failed",
            ),
            (
                EncounterTimestampRetrieverNode,
                {"enc_id": "E1", "connection_id": "c1"},
                "Encounter timestamp retrieval failed",
            ),
            (
                PhysicalExamRetrieverNode,
                {
                    "person_id": "P1",
                    "encounter_timestamp": "2024-01-01 00:00:00.000",
                    "connection_id": "c1",
                },
                "Physical exam retrieval failed",
            ),
            (
                DAPRetrieverNode,
                {
                    "person_id": "P1",
                    "encounter_timestamp": "2024-01-01 00:00:00.000",
                    "connection_id": "c1",
                },
                "DAP retrieval failed",
            ),
            (
                OrdersRetrieverNode,
                {
                    "person_id": "P1",
                    "encounter_timestamp": "2024-01-01 00:00:00.000",
                    "connection_id": "c1",
                },
                "Orders retrieval failed",
            ),
            (
                HOPIRetrieverNode,
                {
                    "person_id": "P1",
                    "encounter_timestamp": "2024-01-01 00:00:00.000",
                    "connection_id": "c1",
                },
                "HOPI retrieval failed",
            ),
            (
                FrontendEncounterRetrieverNode,
                {"enc_id": "E1", "connection_id": "c1"},
                "Frontend encounter retrieval failed",
            ),
        ],
    )
    def test_run_async_wraps_database_errors(self, node_cls, kwargs, expected):
        """Retriever SQL failures should be wrapped in RuntimeError with details."""
        mock_client = MagicMock()
        db_error = Exception("db connection refused: 503 Service Unavailable")
        mock_client.execute_sql = AsyncMock(side_effect=db_error)
        node = node_cls(data_client=mock_client)

        with pytest.raises(RuntimeError, match=expected):
            asyncio.run(node.run_async(**kwargs))

        # Verify the error message includes the exception details
        try:
            asyncio.run(node.run_async(**kwargs))
        except RuntimeError as e:
            error_msg = str(e)
            assert expected in error_msg
            assert (
                "db connection refused" in error_msg
                or "Service Unavailable" in error_msg
            )

    @pytest.mark.asyncio
    async def test_loop_2000b_retriever_includes_http_503_in_error(self):
        """Loop 2000B errors should include HTTP 503 details for debugging."""
        mock_client = MagicMock()
        http_error = Exception("HTTPError: 503 Service Temporarily Unavailable")
        mock_client.execute_sql = AsyncMock(side_effect=http_error)
        node = Loop2000BRetrieverNode(data_client=mock_client)

        with pytest.raises(RuntimeError) as exc_info:
            await node.run_async(claim_id="C1", connection_id="c1")

        error_msg = str(exc_info.value)
        assert "Loop 2000B retrieval failed" in error_msg
        assert "503" in error_msg
        assert "Service Temporarily Unavailable" in error_msg

    @pytest.mark.asyncio
    async def test_physical_exam_retriever_includes_timeout_in_error(self):
        """Physical exam errors should include timeout details."""
        mock_client = MagicMock()
        timeout_error = Exception("TimeoutError: Connection timeout after 30s")
        mock_client.execute_sql = AsyncMock(side_effect=timeout_error)
        node = PhysicalExamRetrieverNode(data_client=mock_client)

        with pytest.raises(RuntimeError) as exc_info:
            await node.run_async(
                person_id="P1",
                encounter_timestamp="2024-01-01 00:00:00.000",
                connection_id="c1",
            )

        error_msg = str(exc_info.value)
        assert "Physical exam retrieval failed" in error_msg
        assert "TimeoutError" in error_msg
        assert "30s" in error_msg

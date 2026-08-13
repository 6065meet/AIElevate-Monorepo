"""Tests for schema-driven query utilities."""

from unittest.mock import AsyncMock, MagicMock

import pytest

from app.utils.schema_aware_retriever import SchemaAwareRetrieverNode
from app.utils.schema_query_builder import SchemaQueryBuilder, SchemaQueryBuilderError


class TestSchemaQueryBuilder:
    """Validate query rendering from generated master schema metadata."""

    def test_get_named_statement_renders_root_sql_statement(self):
        """Named SQL statements should substitute uppercase placeholders."""
        builder = SchemaQueryBuilder()

        sql = builder.get_named_statement(
            "q_encounter_bootstrap_by_claim_id",
            claim_id="CLM001",
        )

        assert "SELECT person_id, enc_id FROM dbo.claims" in sql
        assert "WHERE claim_id = 'CLM001'" in sql

    def test_get_named_statement_renders_structured_query_spec(self):
        """Structured root query specs should render into executable SQL."""
        builder = SchemaQueryBuilder()

        sql = builder.get_named_statement(
            "q_clinical_note_image_metadata_by_enc_id",
            enc_id="ENC123",
        )

        assert "SELECT t.enc_id" in sql
        assert "FROM dbo.patient_images t" in sql
        assert "WHERE t.enc_id = 'ENC123'" in sql
        assert "ORDER BY t.create_timestamp DESC" in sql

    def test_get_query_renders_field_level_query_spec(self):
        """Field-level schema queries should render with normalized placeholders."""
        builder = SchemaQueryBuilder()

        sql = builder.get_query(
            "clinical.historical.hopi",
            person_id="P123",
            encounter_timestamp="2024-01-15 10:00:00.000",
        )

        assert "txt_chief_complaint AS ChiefComplaint" in sql
        assert "FROM dbo.[hopi_ex_]" in sql
        assert "person_id = 'P123'" in sql
        assert "CAST('2024-01-15 10:00:00.000' AS DATETIME2)" in sql

    def test_get_query_raises_when_schema_path_missing(self):
        """Missing metadata should surface as a clear schema error."""
        builder = SchemaQueryBuilder()

        with pytest.raises(SchemaQueryBuilderError, match="schema_path='missing.path'"):
            builder.get_query("missing.path", claim_id="CLM001")

    def test_get_named_statement_raises_when_placeholder_missing(self):
        """Missing statement placeholders should be surfaced clearly."""
        builder = SchemaQueryBuilder()

        with pytest.raises(SchemaQueryBuilderError, match="RUN_BY_TIMESTAMP"):
            builder.get_named_statement("q_denied_claims_remediation_batch")


class DummySchemaRetriever(SchemaAwareRetrieverNode):
    """Small test double for schema-aware execution helpers."""

    statement_id = "q_encounter_bootstrap_by_claim_id"


@pytest.mark.asyncio
async def test_schema_aware_retriever_executes_named_statement():
    """Base retriever should render SQL and pass it to the data client."""
    data_client = MagicMock()
    data_client.execute_sql = AsyncMock(return_value={"rows": [{"enc_id": "E1"}]})

    node = DummySchemaRetriever(data_client=data_client)
    rows = await node.query_from_named_statement(
        connection_id="conn1",
        claim_id="CLM001",
    )

    assert rows == [{"enc_id": "E1"}]
    call_kwargs = data_client.execute_sql.call_args.kwargs
    assert call_kwargs["connection_id"] == "conn1"
    assert "WHERE claim_id = 'CLM001'" in call_kwargs["sql"]

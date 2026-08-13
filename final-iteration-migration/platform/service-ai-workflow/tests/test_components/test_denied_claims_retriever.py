"""Tests for DeniedClaimsRetrieverNode."""

from datetime import datetime, timedelta
from unittest.mock import AsyncMock, patch

import pytest

from app.components.gateways.denied_claims_retriever import DeniedClaimsRetrieverNode


class TestDeniedClaimsRetrieverNode:
    """Test DeniedClaimsRetrieverNode class."""

    @pytest.fixture
    def mock_data_client(self):
        """Create a mock DataServiceClient."""
        return AsyncMock()

    @pytest.fixture
    def retriever(self, mock_data_client):
        """Create a DeniedClaimsRetrieverNode instance with mocked client."""
        return DeniedClaimsRetrieverNode(data_client=mock_data_client)

    @pytest.mark.asyncio
    async def test_run_success_retrieves_claims(self, retriever, mock_data_client):
        """Test successful retrieval of denied claims."""
        mock_data_client.execute_sql.return_value = {
            "rows": [
                {
                    "claim_id": "claim1",
                    "claim_create_timestamp": datetime.now(),
                    "denial_timestamp": datetime.now(),
                    "trans_id": "trans1",
                },
                {
                    "claim_id": "claim2",
                    "claim_create_timestamp": datetime.now(),
                    "denial_timestamp": datetime.now(),
                    "trans_id": "trans2",
                },
            ]
        }

        result = await retriever.run(connection_id="conn1", org_id="org1")

        assert len(result["claims"]) == 2
        assert result["claims"][0].claim_id == "claim1"
        assert result["claims"][1].claim_id == "claim2"
        assert result["claims"][0].org_id == "org1"

    @pytest.mark.asyncio
    async def test_run_with_custom_timestamp(self, retriever, mock_data_client):
        """Test retrieval with custom run_by_timestamp."""
        mock_data_client.execute_sql.return_value = {"rows": []}

        await retriever.run(
            connection_id="conn1",
            org_id="org1",
            run_by_timestamp="2023-01-01 12:00:00.000",
        )

        call_args = mock_data_client.execute_sql.call_args
        sql = call_args[1]["sql"]
        assert "2023-01-01 12:00:00.000" in sql

    @pytest.mark.asyncio
    async def test_run_defaults_to_one_year_ago(self, retriever, mock_data_client):
        """Test that timestamp defaults to 1 year ago if not provided."""
        mock_data_client.execute_sql.return_value = {"rows": []}

        await retriever.run(connection_id="conn1", org_id="org1")

        call_args = mock_data_client.execute_sql.call_args
        sql = call_args[1]["sql"]

        # Check that SQL contains a date string from approximately 1 year ago
        one_year_ago = datetime.now() - timedelta(days=365)
        year_string = one_year_ago.strftime("%Y")
        assert year_string in sql

    @pytest.mark.asyncio
    async def test_run_sets_org_id_on_claims(self, retriever, mock_data_client):
        """Test that org_id is set on each claim."""
        mock_data_client.execute_sql.return_value = {
            "rows": [
                {
                    "claim_id": "claim1",
                    "claim_create_timestamp": datetime.now(),
                    "denial_timestamp": datetime.now(),
                    "trans_id": "trans1",
                }
            ]
        }

        result = await retriever.run(connection_id="conn1", org_id="org_test_123")

        assert result["claims"][0].org_id == "org_test_123"

    @pytest.mark.asyncio
    async def test_run_empty_result(self, retriever, mock_data_client):
        """Test when no claims are returned."""
        mock_data_client.execute_sql.return_value = {"rows": []}

        result = await retriever.run(connection_id="conn1", org_id="org1")

        assert result["claims"] == []

    @pytest.mark.asyncio
    async def test_run_no_rows_key(self, retriever, mock_data_client):
        """Test handling when response has no 'rows' key."""
        mock_data_client.execute_sql.return_value = {}

        result = await retriever.run(connection_id="conn1", org_id="org1")

        assert result["claims"] == []

    @pytest.mark.asyncio
    async def test_run_skips_malformed_rows(self, retriever, mock_data_client):
        """Test that malformed rows are skipped."""
        mock_data_client.execute_sql.return_value = {
            "rows": [
                {
                    "claim_id": "claim1",
                    "claim_create_timestamp": datetime.now(),
                    "denial_timestamp": datetime.now(),
                    "trans_id": "trans1",
                },
                {
                    "claim_id": "claim2"
                    # Missing required fields
                },
                {
                    "claim_id": "claim3",
                    "claim_create_timestamp": datetime.now(),
                    "denial_timestamp": datetime.now(),
                    "trans_id": "trans3",
                },
            ]
        }

        result = await retriever.run(connection_id="conn1", org_id="org1")

        assert len(result["claims"]) == 2
        assert result["claims"][0].claim_id == "claim1"
        assert result["claims"][1].claim_id == "claim3"

    @pytest.mark.asyncio
    async def test_run_converts_claim_id_to_string(self, retriever, mock_data_client):
        """Test that claim_id is converted to string."""
        mock_data_client.execute_sql.return_value = {
            "rows": [
                {
                    "claim_id": 12345,
                    "claim_create_timestamp": datetime.now(),
                    "denial_timestamp": datetime.now(),
                    "trans_id": 67890,
                }
            ]
        }

        result = await retriever.run(connection_id="conn1", org_id="org1")

        assert result["claims"][0].claim_id == "12345"
        assert result["claims"][0].trans_id == "67890"

    @pytest.mark.asyncio
    async def test_run_handles_exception(self, retriever, mock_data_client):
        """Test that exceptions are re-raised."""
        mock_data_client.execute_sql.side_effect = Exception("SQL execution failed")

        with pytest.raises(RuntimeError) as exc_info:
            await retriever.run(connection_id="conn1", org_id="org1")

        assert "Denied claims retrieval failed" in str(exc_info.value)

    @pytest.mark.asyncio
    async def test_run_sql_includes_complex_query(self, retriever, mock_data_client):
        """Test that the SQL query includes the complex logic."""
        mock_data_client.execute_sql.return_value = {"rows": []}

        await retriever.run(connection_id="conn1", org_id="org1")

        call_args = mock_data_client.execute_sql.call_args
        sql = call_args[1]["sql"]

        # Check for key parts of the complex query
        assert "DeniedServiceLines" in sql
        assert "UnresolvedDeniedLines" in sql
        assert "paid_amt = 0" in sql
        assert "allowed_amt = 0" in sql

    @pytest.mark.asyncio
    async def test_run_uses_correct_connection_id(self, retriever, mock_data_client):
        """Test that the correct connection_id is used."""
        mock_data_client.execute_sql.return_value = {"rows": []}

        await retriever.run(connection_id="conn_test_123", org_id="org1")

        call_args = mock_data_client.execute_sql.call_args
        assert call_args[1]["connection_id"] == "conn_test_123"

    @pytest.mark.asyncio
    async def test_run_with_default_data_client(self):
        """Test that retriever creates default DataServiceClient if not provided."""
        client_path = (
            "app.components.gateways.denied_claims_retriever.DataServiceClient"
        )
        with patch(client_path) as mock_class:
            mock_instance = AsyncMock()
            mock_class.return_value = mock_instance
            mock_instance.execute_sql.return_value = {"rows": []}

            retriever = DeniedClaimsRetrieverNode()
            await retriever.run(connection_id="conn1", org_id="org1")

            mock_class.assert_called_once_with(timeout=70)

    @pytest.mark.asyncio
    async def test_run_sets_timeout_in_execute_sql(self, retriever, mock_data_client):
        """Test that timeout is set in execute_sql call."""
        mock_data_client.execute_sql.return_value = {"rows": []}

        await retriever.run(connection_id="conn1", org_id="org1")

        call_args = mock_data_client.execute_sql.call_args
        assert call_args[1]["timeout_ms"] == 60000

    @pytest.mark.asyncio
    async def test_run_multiple_claims_all_parsed(self, retriever, mock_data_client):
        """Test parsing of multiple claims."""
        now = datetime.now()
        mock_data_client.execute_sql.return_value = {
            "rows": [
                {
                    "claim_id": f"claim{i}",
                    "claim_create_timestamp": now,
                    "denial_timestamp": now,
                    "trans_id": f"trans{i}",
                }
                for i in range(10)
            ]
        }

        result = await retriever.run(connection_id="conn1", org_id="org1")

        assert len(result["claims"]) == 10
        for i, claim in enumerate(result["claims"]):
            assert claim.claim_id == f"claim{i}"
            assert claim.trans_id == f"trans{i}"

    @pytest.mark.asyncio
    async def test_run_preserves_datetime_fields(self, retriever, mock_data_client):
        """Test that datetime fields are preserved."""
        claim_create = datetime(2024, 1, 1, 12, 0, 0)
        denial = datetime(2024, 1, 2, 12, 0, 0)

        mock_data_client.execute_sql.return_value = {
            "rows": [
                {
                    "claim_id": "claim1",
                    "claim_create_timestamp": claim_create,
                    "denial_timestamp": denial,
                    "trans_id": "trans1",
                }
            ]
        }

        result = await retriever.run(connection_id="conn1", org_id="org1")

        assert result["claims"][0].claim_create_timestamp == claim_create
        assert result["claims"][0].denial_timestamp == denial

    @pytest.mark.asyncio
    async def test_run_handles_missing_claim_id(self, retriever, mock_data_client):
        """Test handling of row missing claim_id."""
        mock_data_client.execute_sql.return_value = {
            "rows": [
                {
                    # Missing claim_id
                    "claim_create_timestamp": datetime.now(),
                    "denial_timestamp": datetime.now(),
                    "trans_id": "trans1",
                }
            ]
        }

        result = await retriever.run(connection_id="conn1", org_id="org1")

        assert result["claims"] == []

    @pytest.mark.asyncio
    async def test_run_handles_string_conversion_error(
        self, retriever, mock_data_client
    ):
        """Test handling when claim_id cannot be converted to string."""

        class NonStringable:
            def __str__(self):
                raise ValueError("Cannot convert")

        mock_data_client.execute_sql.return_value = {
            "rows": [
                {
                    "claim_id": NonStringable(),
                    "claim_create_timestamp": datetime.now(),
                    "denial_timestamp": datetime.now(),
                    "trans_id": "trans1",
                }
            ]
        }

        result = await retriever.run(connection_id="conn1", org_id="org1")

        # Should skip this malformed row
        assert result["claims"] == []

    @pytest.mark.asyncio
    async def test_run_timestamp_formatting(self, retriever, mock_data_client):
        """Test that timestamp formatting is correct in SQL."""
        mock_data_client.execute_sql.return_value = {"rows": []}

        await retriever.run(connection_id="conn1", org_id="org1")

        call_args = mock_data_client.execute_sql.call_args
        sql = call_args[1]["sql"]

        # Check format is "YYYY-MM-DD HH:MM:SS.mmm"
        import re

        pattern = r"\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}\.\d{3}"
        assert re.search(pattern, sql) is not None

    @pytest.mark.asyncio
    async def test_run_with_none_timestamp_parameter(self, retriever, mock_data_client):
        """Test explicitly passing None for timestamp."""
        mock_data_client.execute_sql.return_value = {"rows": []}

        await retriever.run(connection_id="conn1", org_id="org1", run_by_timestamp=None)

        call_args = mock_data_client.execute_sql.call_args
        sql = call_args[1]["sql"]

        # Should have a default timestamp
        import re

        pattern = r"\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}\.\d{3}"
        assert re.search(pattern, sql) is not None

    @pytest.mark.asyncio
    async def test_run_sql_query_structure(self, retriever, mock_data_client):
        """Test that SQL query has correct CTE structure."""
        mock_data_client.execute_sql.return_value = {"rows": []}

        await retriever.run(connection_id="conn1", org_id="org1")

        call_args = mock_data_client.execute_sql.call_args
        sql = call_args[1]["sql"]

        # Check for CTEs
        ctes = [
            "DeniedServiceLines",
            "UnresolvedDeniedLines",
            "LatestDeniedPerCharge",
            "LatestUnresolvedDeniedLines",
            "DeniedWithClaimTransID",
            "FinalResult",
            "DedupedFinal",
        ]
        for cte in ctes:
            assert cte in sql

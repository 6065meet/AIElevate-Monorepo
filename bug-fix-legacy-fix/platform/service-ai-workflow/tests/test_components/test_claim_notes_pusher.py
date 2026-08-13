"""Tests for ClaimNotesPusherNode."""

import json
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.components.gateways.claim_notes_pusher import ClaimNotesPusherNode


class TestClaimNotesPusherNode:
    """Test ClaimNotesPusherNode class."""

    @pytest.fixture
    def pusher(self):
        """Create a ClaimNotesPusherNode instance."""
        return ClaimNotesPusherNode()

    @pytest.fixture
    def sample_master_schema(self):
        """Create a sample master schema JSON."""
        return json.dumps(
            {
                "misc": {
                    "patient_encounter": [
                        {"person_id": "person_123", "practice_id": "practice_456"}
                    ]
                }
            }
        )

    @pytest.fixture
    def sample_claim_data(self):
        """Create sample claim data with recommendations."""
        return {
            "recommendation": {
                "summary": "Resubmit with late filing exception request"
            },
            "services": [
                {
                    "recommendation": {
                        "procedure": {"value": "33229"},
                        "analysis": {
                            "summary": "Denial is administrative, not clinical"
                        },
                    }
                },
                {
                    "recommendation": {
                        "procedure": {"value": "99152"},
                        "analysis": {
                            "summary": (
                                "Contact payer to resubmit if within grace period"
                            )
                        },
                    }
                },
            ],
        }

    @pytest.mark.asyncio
    async def test_run_sync_raises_not_implemented(self, pusher):
        """Test that sync run() raises NotImplementedError."""
        with pytest.raises(NotImplementedError, match="async execution"):
            pusher.run(
                claim_data={},
                claim_id="claim1",
                org_id="org1",
                master_schema_json="{}",
            )

    @pytest.mark.asyncio
    async def test_skip_when_is_notes_false(self, pusher):
        """Test that notes push is skipped when is_notes='false'."""
        result = await pusher.run_async(
            claim_data={},
            claim_id="claim1",
            org_id="org1",
            is_notes="false",
            master_schema_json="{}",
        )

        assert result["result"]["status"] == "skipped"
        assert result["result"]["message"] == "Notes push disabled"

    @pytest.mark.asyncio
    async def test_skip_when_is_notes_False(self, pusher):
        """Test that notes push is skipped for is_notes='False' (case insensitive)."""
        result = await pusher.run_async(
            claim_data={},
            claim_id="claim1",
            org_id="org1",
            is_notes="False",
            master_schema_json="{}",
        )

        assert result["result"]["status"] == "skipped"

    @pytest.mark.asyncio
    async def test_successful_notes_push(
        self, pusher, sample_master_schema, sample_claim_data
    ):
        """Test successful notes push to claim service."""
        mock_response = MagicMock()
        mock_response.json.return_value = {"note_id": "note_123", "status": "created"}

        with patch("app.components.gateways.claim_notes_pusher.APIClient") as MockAPI:
            mock_client = AsyncMock()
            mock_client.__aenter__.return_value = mock_client
            mock_client.__aexit__.return_value = None
            mock_client.post.return_value = mock_response
            MockAPI.return_value = mock_client

            result = await pusher.run_async(
                claim_data=sample_claim_data,
                claim_id="claim1",
                org_id="org1",
                connection_id="conn1",
                is_notes="true",
                master_schema_json=sample_master_schema,
            )

            assert result["result"]["status"] == "success"
            assert result["result"]["claim_id"] == "claim1"
            assert result["result"]["org_id"] == "org1"
            assert "service_response" in result["result"]

            # Verify API call was made
            mock_client.post.assert_called_once()
            call_args = mock_client.post.call_args
            assert call_args[1]["endpoint"] == "/api/v1/claims/claim1/notes"

    @pytest.mark.asyncio
    async def test_build_payload_with_person_and_practice_ids(
        self, pusher, sample_master_schema, sample_claim_data
    ):
        """Test that payload correctly extracts person_id and practice_id.

        from master_schema.
        """
        mock_response = MagicMock()
        mock_response.json.return_value = {"note_id": "note_123"}

        with patch("app.components.gateways.claim_notes_pusher.APIClient") as MockAPI:
            mock_client = AsyncMock()
            mock_client.__aenter__.return_value = mock_client
            mock_client.__aexit__.return_value = None
            mock_client.post.return_value = mock_response
            MockAPI.return_value = mock_client

            await pusher.run_async(
                claim_data=sample_claim_data,
                claim_id="claim1",
                org_id="org1",
                connection_id="conn1",
                is_notes="true",
                master_schema_json=sample_master_schema,
            )

            # Verify payload contains correct person_id and practice_id
            call_args = mock_client.post.call_args
            payload = call_args[1]["data"]
            assert payload["noteContent"]["personId"] == "person_123"
            assert payload["noteContent"]["practiceId"] == "practice_456"

    @pytest.mark.asyncio
    async def test_build_payload_with_recommendations(
        self, pusher, sample_master_schema, sample_claim_data
    ):
        """Test that payload correctly includes claim and service line.

        recommendations.
        """
        mock_response = MagicMock()
        mock_response.json.return_value = {"note_id": "note_123"}

        with patch("app.components.gateways.claim_notes_pusher.APIClient") as MockAPI:
            mock_client = AsyncMock()
            mock_client.__aenter__.return_value = mock_client
            mock_client.__aexit__.return_value = None
            mock_client.post.return_value = mock_response
            MockAPI.return_value = mock_client

            await pusher.run_async(
                claim_data=sample_claim_data,
                claim_id="claim1",
                org_id="org1",
                is_notes="true",
                master_schema_json=sample_master_schema,
            )

            # Verify payload text field
            call_args = mock_client.post.call_args
            payload = call_args[1]["data"]
            text_field = payload["noteContent"]["text"]

            assert "Resubmit with late filing exception request" in text_field
            assert "procedure 33229" in text_field
            assert "Denial is administrative, not clinical" in text_field
            assert "procedure 99152" in text_field

    @pytest.mark.asyncio
    async def test_build_payload_with_empty_recommendations(
        self, pusher, sample_master_schema
    ):
        """Test payload building with missing recommendations (should not fail)."""
        claim_data = {}  # No recommendations
        mock_response = MagicMock()
        mock_response.json.return_value = {"note_id": "note_123"}

        with patch("app.components.gateways.claim_notes_pusher.APIClient") as MockAPI:
            mock_client = AsyncMock()
            mock_client.__aenter__.return_value = mock_client
            mock_client.__aexit__.return_value = None
            mock_client.post.return_value = mock_response
            MockAPI.return_value = mock_client

            result = await pusher.run_async(
                claim_data=claim_data,
                claim_id="claim1",
                org_id="org1",
                is_notes="true",
                master_schema_json=sample_master_schema,
            )

            assert result["result"]["status"] == "success"
            # Verify it still creates a valid payload
            call_args = mock_client.post.call_args
            payload = call_args[1]["data"]
            assert "noteContent" in payload
            assert "text" in payload["noteContent"]

    @pytest.mark.asyncio
    async def test_error_handling_invalid_master_schema_json(
        self, pusher, sample_claim_data
    ):
        """Test error handling when master_schema_json is invalid."""
        result = await pusher.run_async(
            claim_data=sample_claim_data,
            claim_id="claim1",
            org_id="org1",
            is_notes="true",
            master_schema_json="invalid json",
        )

        assert result["result"]["status"] == "failed"
        assert "Notes push failed" in result["result"]["message"]
        assert "error" in result["result"]

    @pytest.mark.asyncio
    async def test_error_handling_missing_patient_encounter(
        self, pusher, sample_claim_data
    ):
        """Test error handling when master_schema_json missing patient_encounter."""
        invalid_schema = json.dumps({"misc": {}})  # Missing patient_encounter

        result = await pusher.run_async(
            claim_data=sample_claim_data,
            claim_id="claim1",
            org_id="org1",
            is_notes="true",
            master_schema_json=invalid_schema,
        )

        assert result["result"]["status"] == "failed"
        assert "error" in result["result"]

    @pytest.mark.asyncio
    async def test_error_handling_api_failure(
        self, pusher, sample_master_schema, sample_claim_data
    ):
        """Test error handling when API call fails."""
        with patch("app.components.gateways.claim_notes_pusher.APIClient") as MockAPI:
            mock_client = AsyncMock()
            mock_client.__aenter__.return_value = mock_client
            mock_client.__aexit__.return_value = None
            mock_client.post.side_effect = Exception("Connection timeout")
            MockAPI.return_value = mock_client

            result = await pusher.run_async(
                claim_data=sample_claim_data,
                claim_id="claim1",
                org_id="org1",
                is_notes="true",
                master_schema_json=sample_master_schema,
            )

            assert result["result"]["status"] == "failed"
            assert "Connection timeout" in result["result"]["error"]

    @pytest.mark.asyncio
    async def test_payload_structure_required_fields(
        self, pusher, sample_master_schema, sample_claim_data
    ):
        """Test that payload contains all required fields."""
        mock_response = MagicMock()
        mock_response.json.return_value = {"note_id": "note_123"}

        with patch("app.components.gateways.claim_notes_pusher.APIClient") as MockAPI:
            mock_client = AsyncMock()
            mock_client.__aenter__.return_value = mock_client
            mock_client.__aexit__.return_value = None
            mock_client.post.return_value = mock_response
            MockAPI.return_value = mock_client

            await pusher.run_async(
                claim_data=sample_claim_data,
                claim_id="claim1",
                org_id="org1",
                connection_id="conn1",
                is_notes="true",
                master_schema_json=sample_master_schema,
            )

            call_args = mock_client.post.call_args
            payload = call_args[1]["data"]

            # Verify top-level fields
            assert "connectionId" in payload
            assert "createdBy" in payload
            assert "timestamp" in payload
            assert "noteContent" in payload

            # Verify noteContent fields
            note_content = payload["noteContent"]
            assert "personId" in note_content
            assert "practiceId" in note_content
            assert "subject" in note_content
            assert "text" in note_content
            assert "createTimestamp" in note_content
            assert "modifyTimestamp" in note_content

    @pytest.mark.asyncio
    async def test_connection_id_in_payload(
        self, pusher, sample_master_schema, sample_claim_data
    ):
        """Test that connection_id is properly included in payload."""
        mock_response = MagicMock()
        mock_response.json.return_value = {"note_id": "note_123"}

        with patch("app.components.gateways.claim_notes_pusher.APIClient") as MockAPI:
            mock_client = AsyncMock()
            mock_client.__aenter__.return_value = mock_client
            mock_client.__aexit__.return_value = None
            mock_client.post.return_value = mock_response
            MockAPI.return_value = mock_client

            await pusher.run_async(
                claim_data=sample_claim_data,
                claim_id="claim1",
                org_id="org1",
                connection_id="my_connection_123",
                is_notes="true",
                master_schema_json=sample_master_schema,
            )

            call_args = mock_client.post.call_args
            payload = call_args[1]["data"]
            assert payload["connectionId"] == "my_connection_123"

"""Tests for ClaimNotesPusherNode."""

import json
from unittest.mock import AsyncMock, MagicMock

import pytest

from app.components.gateways.claim_notes import ClaimNotesPusherNode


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
        mock_response.model_dump.return_value = {
            "note_id": "note_123",
            "status": "created",
        }

        mock_client = AsyncMock()
        mock_client.create_claim_note = AsyncMock(return_value=mock_response)
        pusher.claim_client = mock_client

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

        mock_client.create_claim_note.assert_awaited_once()
        args, kwargs = mock_client.create_claim_note.call_args
        assert kwargs["claim_id"] == "claim1"

    @pytest.mark.asyncio
    async def test_build_payload_with_person_and_practice_ids(
        self, pusher, sample_master_schema, sample_claim_data
    ):
        """Test that payload correctly extracts person_id and practice_id.

        from master_schema.
        """
        mock_response = MagicMock()
        mock_response.model_dump.return_value = {"note_id": "note_123"}

        mock_client = AsyncMock()
        mock_client.create_claim_note = AsyncMock(return_value=mock_response)
        pusher.claim_client = mock_client

        await pusher.run_async(
            claim_data=sample_claim_data,
            claim_id="claim1",
            org_id="org1",
            connection_id="conn1",
            is_notes="true",
            master_schema_json=sample_master_schema,
        )

        call_args = mock_client.create_claim_note.call_args
        note_request = call_args.kwargs["note_request"]
        assert note_request.note_content.person_id == "person_123"
        assert note_request.note_content.practice_id == "prac"

    @pytest.mark.asyncio
    async def test_build_payload_with_recommendations(
        self, pusher, sample_master_schema, sample_claim_data
    ):
        """Test that payload correctly includes claim and service line.

        recommendations.
        """
        mock_response = MagicMock()
        mock_response.model_dump.return_value = {"note_id": "note_123"}

        mock_client = AsyncMock()
        mock_client.create_claim_note = AsyncMock(return_value=mock_response)
        pusher.claim_client = mock_client

        await pusher.run_async(
            claim_data=sample_claim_data,
            claim_id="claim1",
            org_id="org1",
            is_notes="true",
            master_schema_json=sample_master_schema,
        )

        call_args = mock_client.create_claim_note.call_args
        note_request = call_args.kwargs["note_request"]
        text_field = note_request.note_content.text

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
        mock_response.model_dump.return_value = {"note_id": "note_123"}

        mock_client = AsyncMock()
        mock_client.create_claim_note = AsyncMock(return_value=mock_response)
        pusher.claim_client = mock_client

        result = await pusher.run_async(
            claim_data=claim_data,
            claim_id="claim1",
            org_id="org1",
            is_notes="true",
            master_schema_json=sample_master_schema,
        )

        assert result["result"]["status"] == "success"
        call_args = mock_client.create_claim_note.call_args
        note_request = call_args.kwargs["note_request"]
        assert note_request.note_content is not None
        assert note_request.note_content.text is not None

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
        mock_client = AsyncMock()
        mock_client.create_claim_note.side_effect = Exception("Connection timeout")
        pusher.claim_client = mock_client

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
        mock_response.model_dump.return_value = {"note_id": "note_123"}

        mock_client = AsyncMock()
        mock_client.create_claim_note = AsyncMock(return_value=mock_response)
        pusher.claim_client = mock_client

        await pusher.run_async(
            claim_data=sample_claim_data,
            claim_id="claim1",
            org_id="org1",
            connection_id="conn1",
            is_notes="true",
            master_schema_json=sample_master_schema,
        )

        call_args = mock_client.create_claim_note.call_args
        note_request = call_args.kwargs["note_request"]

        assert note_request.connection_id == "conn1"
        assert note_request.created_by == "ai-system-001"
        assert note_request.timestamp is not None
        assert note_request.note_content is not None

        note_content = note_request.note_content
        assert note_content.person_id == "person_123"
        assert note_content.practice_id == "prac"
        assert note_content.subject
        assert note_content.text is not None
        assert note_content.create_timestamp is not None
        assert note_content.modify_timestamp is not None

    @pytest.mark.asyncio
    async def test_connection_id_in_payload(
        self, pusher, sample_master_schema, sample_claim_data
    ):
        """Test that connection_id is properly included in payload."""
        mock_response = MagicMock()
        mock_response.model_dump.return_value = {"note_id": "note_123"}

        mock_client = AsyncMock()
        mock_client.create_claim_note = AsyncMock(return_value=mock_response)
        pusher.claim_client = mock_client

        await pusher.run_async(
            claim_data=sample_claim_data,
            claim_id="claim1",
            org_id="org1",
            connection_id="my_connection_123",
            is_notes="true",
            master_schema_json=sample_master_schema,
        )

        call_args = mock_client.create_claim_note.call_args
        note_request = call_args.kwargs["note_request"]
        assert note_request.connection_id == "my_connection_123"

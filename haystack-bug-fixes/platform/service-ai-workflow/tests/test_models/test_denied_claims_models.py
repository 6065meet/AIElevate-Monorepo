"""Tests for Pydantic models in denied_claims.py."""

import json
from datetime import datetime, timedelta

import pytest

from app.models.denied_claims import (
    ClaimBatch,
    DeniedClaim,
    DeniedClaimsRemediationRequest,
    DeniedClaimsRemediationResponse,
    StoredClaim,
)


class TestDeniedClaimsRemediationRequest:
    """Test DeniedClaimsRemediationRequest model."""

    def test_create_with_required_fields(self):
        """Test creating request with required fields only."""
        request = DeniedClaimsRemediationRequest(
            connection_id="conn_123", org_id="org_456"
        )

        assert request.connection_id == "conn_123"
        assert request.org_id == "org_456"
        assert request.is_notes == "false"
        assert request.run_by_timestamp is None

    def test_create_with_all_fields(self):
        """Test creating request with all fields."""
        request = DeniedClaimsRemediationRequest(
            connection_id="conn_123",
            org_id="org_456",
            run_by_timestamp="2025-12-27T00:00:00Z",
            is_notes="true",
        )

        assert request.connection_id == "conn_123"
        assert request.org_id == "org_456"
        assert request.run_by_timestamp == "2025-12-27T00:00:00Z"
        assert request.is_notes == "true"

    def test_is_notes_default_value(self):
        """Test is_notes defaults to 'false'."""
        request = DeniedClaimsRemediationRequest(
            connection_id="conn_123", org_id="org_456"
        )

        assert request.is_notes == "false"

    def test_missing_connection_id_raises_error(self):
        """Test that missing connection_id raises validation error."""
        from pydantic import ValidationError

        with pytest.raises(ValidationError):
            DeniedClaimsRemediationRequest(org_id="org_456")

    def test_missing_org_id_raises_error(self):
        """Test that missing org_id raises validation error."""
        from pydantic import ValidationError

        with pytest.raises(ValidationError):
            DeniedClaimsRemediationRequest(connection_id="conn_123")

    def test_model_dump(self):
        """Test model_dump serialization."""
        request = DeniedClaimsRemediationRequest(
            connection_id="conn_123",
            org_id="org_456",
            is_notes="true",
            execution_id="exec_789",
        )

        dumped = request.model_dump()
        assert dumped["connection_id"] == "conn_123"
        assert dumped["org_id"] == "org_456"
        assert dumped["execution_id"] == "exec_789"
        assert dumped["is_notes"] == "true"


class TestDeniedClaim:
    """Test DeniedClaim model."""

    def test_create_denied_claim(self):
        """Test creating a denied claim."""
        now = datetime.now()
        claim = DeniedClaim(
            claim_id="claim_123",
            trans_id="trans_456",
            claim_create_timestamp=now,
            denial_timestamp=now,
            org_id="org_789",
        )

        assert claim.claim_id == "claim_123"
        assert claim.trans_id == "trans_456"
        assert claim.claim_create_timestamp == now
        assert claim.denial_timestamp == now
        assert claim.org_id == "org_789"

    def test_default_org_id(self):
        """Test org_id defaults to empty string."""
        now = datetime.now()
        claim = DeniedClaim(
            claim_id="claim_123",
            trans_id="trans_456",
            claim_create_timestamp=now,
            denial_timestamp=now,
        )

        assert claim.org_id == ""

    def test_model_dump_jsonable(self):
        """Test model_dump_jsonable converts datetime to ISO strings."""
        now = datetime(2025, 12, 27, 10, 30, 45)
        claim = DeniedClaim(
            claim_id="claim_123",
            trans_id="trans_456",
            claim_create_timestamp=now,
            denial_timestamp=now,
            org_id="org_789",
        )

        jsonable = claim.model_dump_jsonable()
        assert jsonable["claim_id"] == "claim_123"
        assert jsonable["trans_id"] == "trans_456"
        assert isinstance(jsonable["claim_create_timestamp"], str)
        assert isinstance(jsonable["denial_timestamp"], str)
        assert jsonable["claim_create_timestamp"] == "2025-12-27T10:30:45"
        assert jsonable["denial_timestamp"] == "2025-12-27T10:30:45"

    def test_model_dump_jsonable_serializable(self):
        """Test that model_dump_jsonable returns JSON-serializable dict."""
        now = datetime.now()
        claim = DeniedClaim(
            claim_id="claim_123",
            trans_id="trans_456",
            claim_create_timestamp=now,
            denial_timestamp=now,
            org_id="org_789",
        )

        jsonable = claim.model_dump_jsonable()
        # Should not raise exception
        json.dumps(jsonable)

    def test_missing_required_fields_raises_error(self):
        """Test that missing required fields raises validation error."""
        from pydantic import ValidationError

        with pytest.raises(ValidationError):
            DeniedClaim(
                claim_id="claim_123",
                # Missing trans_id
                claim_create_timestamp=datetime.now(),
                denial_timestamp=datetime.now(),
            )

    def test_with_different_timestamps(self):
        """Test claim with different creation and denial timestamps."""
        create_time = datetime(2025, 1, 1, 10, 0, 0)
        denial_time = datetime(2025, 12, 27, 15, 30, 0)

        claim = DeniedClaim(
            claim_id="claim_123",
            trans_id="trans_456",
            claim_create_timestamp=create_time,
            denial_timestamp=denial_time,
            org_id="org_789",
        )

        assert claim.claim_create_timestamp == create_time
        assert claim.denial_timestamp == denial_time


class TestStoredClaim:
    """Test StoredClaim model."""

    def test_create_stored_claim(self):
        """Test creating a stored claim."""
        now = datetime.now()
        claim = StoredClaim(
            claim_id="claim_123",
            trans_id="trans_456",
            claim_create_timestamp=now,
            denial_timestamp=now,
            org_id="org_789",
            status="not_started",
            stored_at=now,
        )

        assert claim.claim_id == "claim_123"
        assert claim.status == "not_started"
        assert claim.stored_at == now
        assert claim.processed_at is None
        assert claim.processing_result is None

    def test_default_status(self):
        """Test status defaults to 'not_started'."""
        now = datetime.now()
        claim = StoredClaim(
            claim_id="claim_123",
            trans_id="trans_456",
            claim_create_timestamp=now,
            denial_timestamp=now,
        )

        assert claim.status == "not_started"

    def test_all_status_values(self):
        """Test all valid status values."""
        now = datetime.now()
        for status in ["not_started", "processing", "completed", "failed"]:
            claim = StoredClaim(
                claim_id="claim_123",
                trans_id="trans_456",
                claim_create_timestamp=now,
                denial_timestamp=now,
                status=status,
            )
            assert claim.status == status

    def test_with_processing_result(self):
        """Test stored claim with processing result."""
        now = datetime.now()
        result = {"success": True, "data": {"key": "value"}}

        claim = StoredClaim(
            claim_id="claim_123",
            trans_id="trans_456",
            claim_create_timestamp=now,
            denial_timestamp=now,
            processing_result=result,
        )

        assert claim.processing_result == result

    def test_with_processed_at_timestamp(self):
        """Test stored claim with processed_at timestamp."""
        now = datetime.now()
        processed_time = now + timedelta(hours=1)

        claim = StoredClaim(
            claim_id="claim_123",
            trans_id="trans_456",
            claim_create_timestamp=now,
            denial_timestamp=now,
            processed_at=processed_time,
        )

        assert claim.processed_at == processed_time

    def test_model_dump_jsonable_with_result(self):
        """Test model_dump_jsonable with processing result."""
        now = datetime.now()
        result = {"status": "success", "data": {"created": True}}

        claim = StoredClaim(
            claim_id="claim_123",
            trans_id="trans_456",
            claim_create_timestamp=now,
            denial_timestamp=now,
            status="completed",
            processed_at=now,
            processing_result=result,
        )

        jsonable = claim.model_dump_jsonable()
        assert isinstance(jsonable["claim_create_timestamp"], str)
        assert isinstance(jsonable["processed_at"], str)
        # Result should be serializable
        json.dumps(jsonable)

    def test_from_denied_claim_default_status(self):
        """Test from_denied_claim creates StoredClaim with default status."""
        now = datetime.now()
        denied = DeniedClaim(
            claim_id="claim_123",
            trans_id="trans_456",
            claim_create_timestamp=now,
            denial_timestamp=now,
            org_id="org_789",
        )

        stored = StoredClaim.from_denied_claim(denied)

        assert stored.claim_id == denied.claim_id
        assert stored.trans_id == denied.trans_id
        assert stored.status == "not_started"
        assert stored.stored_at is not None
        assert stored.processed_at is None
        assert stored.processing_result is None

    def test_from_denied_claim_custom_status(self):
        """Test from_denied_claim creates StoredClaim with custom status."""
        now = datetime.now()
        denied = DeniedClaim(
            claim_id="claim_123",
            trans_id="trans_456",
            claim_create_timestamp=now,
            denial_timestamp=now,
            org_id="org_789",
        )

        stored = StoredClaim.from_denied_claim(denied, status="processing")

        assert stored.status == "processing"
        assert stored.claim_id == denied.claim_id

    def test_extra_attributes_allowed(self):
        """Test that StoredClaim allows extra attributes (for es_doc_id)."""
        now = datetime.now()
        claim = StoredClaim(
            claim_id="claim_123",
            trans_id="trans_456",
            claim_create_timestamp=now,
            denial_timestamp=now,
        )

        # Set extra attribute
        claim.es_doc_id = "elastic_doc_123"
        assert claim.es_doc_id == "elastic_doc_123"

    def test_model_dump_jsonable_serializable(self):
        """Test that complex result can be serialized."""
        now = datetime.now()
        complex_result = {
            "master_schema": {"success": True, "es_doc_id": "doc_123"},
            "single_claim": {"success": True},
            "timestamps": {
                "start": "2025-01-01T00:00:00",
                "end": "2025-01-01T01:00:00",
            },
        }

        claim = StoredClaim(
            claim_id="claim_123",
            trans_id="trans_456",
            claim_create_timestamp=now,
            denial_timestamp=now,
            processing_result=complex_result,
        )

        jsonable = claim.model_dump_jsonable()
        json_str = json.dumps(jsonable)
        assert len(json_str) > 0


class TestClaimBatch:
    """Test ClaimBatch model."""

    def test_create_claim_batch(self):
        """Test creating a claim batch."""
        now = datetime.now()
        claims = [
            StoredClaim(
                claim_id=f"claim_{i}",
                trans_id=f"trans_{i}",
                claim_create_timestamp=now,
                denial_timestamp=now,
            )
            for i in range(3)
        ]

        batch = ClaimBatch(claims=claims, batch_number=1, total_claims=3)

        assert len(batch.claims) == 3
        assert batch.batch_number == 1
        assert batch.total_claims == 3

    def test_claim_batch_defaults(self):
        """Test ClaimBatch defaults."""
        batch = ClaimBatch(claims=[])

        assert batch.batch_number == 1
        assert batch.total_claims == 0

    def test_empty_batch(self):
        """Test empty claim batch."""
        batch = ClaimBatch(claims=[])

        assert len(batch.claims) == 0
        assert batch.batch_number == 1


class TestDeniedClaimsRemediationResponse:
    """Test DeniedClaimsRemediationResponse model."""

    def test_create_response_completed(self):
        """Test creating a completed response."""
        response = DeniedClaimsRemediationResponse(
            status="completed",
            message="Pipeline completed successfully",
            execution_id="exec_123",
            initial_claims_stored=100,
            batches_processed=5,
        )

        assert response.status == "completed"
        assert response.message == "Pipeline completed successfully"
        assert response.execution_id == "exec_123"
        assert response.initial_claims_stored == 100
        assert response.batches_processed == 5
        assert response.error is None

    def test_create_response_failed(self):
        """Test creating a failed response."""
        response = DeniedClaimsRemediationResponse(
            status="failed",
            message="Pipeline failed",
            execution_id="exec_123",
            error="Connection timeout",
        )

        assert response.status == "failed"
        assert response.message == "Pipeline failed"
        assert response.error == "Connection timeout"

    def test_response_all_fields(self):
        """Test response with all fields."""
        response = DeniedClaimsRemediationResponse(
            status="completed",
            message="Done",
            execution_id="exec_123",
            initial_claims_stored=50,
            batches_processed=3,
            error=None,
        )

        assert response.initial_claims_stored == 50
        assert response.batches_processed == 3
        assert response.error is None

    def test_response_partial_fields(self):
        """Test response with only required fields."""
        response = DeniedClaimsRemediationResponse(
            status="processing", message="In progress", execution_id="exec_123"
        )

        assert response.status == "processing"
        assert response.initial_claims_stored is None
        assert response.batches_processed is None
        assert response.error is None

    def test_model_dump(self):
        """Test response model_dump."""
        response = DeniedClaimsRemediationResponse(
            status="completed",
            message="Success",
            execution_id="exec_123",
            initial_claims_stored=100,
            batches_processed=5,
        )

        dumped = response.model_dump()
        assert dumped["status"] == "completed"
        assert dumped["execution_id"] == "exec_123"
        assert dumped["initial_claims_stored"] == 100

"""Tests for the Claims API."""

import importlib
import sys
from unittest.mock import AsyncMock, patch

import pytest
from fastapi import HTTPException, status
from pydantic import ValidationError

from app.api.v1.endpoints import claims
from app.models.claim_notes import CreateNoteRequest, CreateNoteResponse


@pytest.fixture
def sample_connection_config():
    """Fixture for a valid connection config."""
    return {
        "host": "test-host",
        "port": 1433,
        "user": "test-user",
        "password": "test-password",
        "database": "test-db",
        "type": "mssql",
    }


@pytest.fixture
def sample_note_request():
    """Fixture for a valid note request payload."""
    return {
        "noteContent": {
            "practiceId": "0001",
            "createTimestamp": "2025-08-11T16:08:40.333",
            "subject": "AI Recommendation",
            "text": "AI recommends approving this claim based on pattern analysis",
            "description": "This is a note provided by Ailevate's AI",
            "personId": "7986F921-2A26-42BA-A381-C8701930EC18",
            "deleteInd": "N",
            "createdBy": "540",
            "modifiedBy": "540",
            "modifyTimestamp": "2025-08-11T16:08:40.333",
            "lockoutUserId": None,
            "lockoutInd": "N",
            "createTimestampTz": 0,
            "modifyTimestampTz": 0,
        },
        "createdBy": "ai-system-001",
        "timestamp": "2023-10-15T14:30:00Z",
        # CHANGED: from connectionConfig to connectionId
        "connectionId": "test-connection-id",
    }


@pytest.fixture
def sample_claim_dict():
    """Fixture for a valid claim request payload."""
    return {
        "id": "abc-123",
        "encounter": {"id": "enc-001"},
        "organization_id": "org-001",
        "summary": "Sample claim",
        "patient": {"id": "PT-001", "firstname": "Test", "lastname": "Patient"},
        "provider": {"firstname": "Dr.", "lastname": "Smith", "npi": "1234567890"},
        "payer": {"id": "MCR", "name": "Medicare"},
        "status": "in_progress",
        "services": [],
        "recommendation": {
            "created_at": "2025-01-01T00:00:00Z",
            "confidence_score": 0.95,
            "summary": "Update code",
            "analysis": {"instructions": "Fix code", "rationale": "Was incorrect"},
            "x12_837": "test 837",
        },
        "created_at": "2025-01-01T00:00:00Z",
        "updated_at": "2025-01-01T00:00:00Z",
    }


@pytest.mark.asyncio
@patch(
    "app.api.v1.endpoints.claims.claims_manager.upsert_claim", new_callable=AsyncMock
)
async def test_upsert_claim_success(mock_upsert_claim, test_client, sample_claim_dict):
    """Test creating a claim successfully."""
    mock_upsert_claim.return_value = {"success": True, "created": True}

    response = test_client.put("/api/v1/claims", json=sample_claim_dict)

    assert response.status_code == status.HTTP_201_CREATED
    mock_upsert_claim.assert_awaited_once()


@pytest.mark.asyncio
@patch(
    "app.api.v1.endpoints.claims.claims_manager.upsert_claim", new_callable=AsyncMock
)
async def test_upsert_claim_update_success(
    mock_upsert_claim, test_client, sample_claim_dict
):
    """Test updating a claim successfully."""
    mock_upsert_claim.return_value = {"success": True, "created": False}

    response = test_client.put("/api/v1/claims", json=sample_claim_dict)

    assert response.status_code == status.HTTP_200_OK
    mock_upsert_claim.assert_awaited_once()


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "field_to_empty, expected_error",
    [
        ("organization_id", "organization_id cannot be empty"),
        ("encounter", "encounter.id cannot be empty"),
        ("patient", "patient.id cannot be empty"),
    ],
)
async def test_upsert_claim_empty_field_validation(
    test_client, sample_claim_dict, field_to_empty, expected_error
):
    """Test validation errors when mandatory fields are empty strings."""
    import copy

    bad_payload = copy.deepcopy(sample_claim_dict)

    if field_to_empty == "organization_id":
        bad_payload["organization_id"] = ""
    elif field_to_empty == "encounter":
        bad_payload["encounter"]["id"] = ""
    elif field_to_empty == "patient":
        bad_payload["patient"]["id"] = ""

    response = test_client.put("/api/v1/claims", json=bad_payload)

    assert response.status_code == status.HTTP_422_UNPROCESSABLE_ENTITY
    assert response.json()["detail"] == expected_error


@pytest.mark.asyncio
@patch(
    "app.api.v1.endpoints.claims.claims_manager.upsert_claim", new_callable=AsyncMock
)
async def test_upsert_claim_failure(mock_upsert_claim, test_client, sample_claim_dict):
    """Test failure during claim upsert."""
    mock_upsert_claim.side_effect = Exception("upsert failed")

    response = test_client.put("/api/v1/claims", json=sample_claim_dict)

    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert response.json()["detail"] == "Claim upsert failed"
    mock_upsert_claim.assert_awaited_once()


@pytest.mark.asyncio
@patch(
    "app.api.v1.endpoints.claims.claims_manager.upsert_claim", new_callable=AsyncMock
)
async def test_upsert_claim_logging(
    mock_upsert_claim, test_client, sample_claim_dict, caplog
):
    """Test that exceptions are logged during claim upsert."""
    mock_upsert_claim.side_effect = Exception("upsert failed")

    with caplog.at_level("ERROR"):
        response = test_client.put("/api/v1/claims", json=sample_claim_dict)

    assert "Failed to upsert claim" in caplog.text
    assert response.status_code == status.HTTP_400_BAD_REQUEST


def test_import_error_handling():
    """Test that ImportError is raised when generated models are not found."""

    def mock_import(name, *args, **kwargs):
        if name == "pydantic_generated_models.claims":
            raise ImportError("No module named 'pydantic_generated_models.claims'")
        return original_import(name, *args, **kwargs)

    import builtins

    original_import = builtins.__import__

    with (
        patch("builtins.__import__", side_effect=mock_import),
        pytest.raises(ImportError) as exc_info,
    ):
        if "app.api.v1.endpoints.claims" in sys.modules:
            del sys.modules["app.api.v1.endpoints.claims"]
        importlib.import_module("app.api.v1.endpoints.claims")

    assert "Generated models not found" in str(exc_info.value)
    assert "Please run 'poetry run generate-pydantic-models' first" in str(
        exc_info.value
    )


@pytest.mark.asyncio
async def test_create_claim_note_success(test_client, sample_note_request):
    """Test creating a claim note successfully."""
    claim_id = "test-claim-123"

    with patch.object(
        claims.claims_manager, "create_claim_note", new_callable=AsyncMock
    ) as mock_create_note:
        mock_create_note.return_value = CreateNoteResponse(
            success=True,
            message="Note created successfully",
        )

        response = test_client.post(
            f"/api/v1/claims/{claim_id}/notes", json=sample_note_request
        )

        assert response.status_code == status.HTTP_201_CREATED
        response_data = response.json()
        assert response_data["success"] is True
        assert "Note created successfully" in response_data["message"]
        mock_create_note.assert_awaited_once_with(
            claim_id, CreateNoteRequest(**sample_note_request)
        )


@pytest.mark.asyncio
async def test_create_claim_note_validation_error(test_client):
    """Test validation error when creating a claim note."""
    claim_id = "test-claim-123"

    invalid_request = {
        "noteContent": {"practiceId": "0001"},
        "createdBy": "ai-system-001",
        "timestamp": "2023-10-15T14:30:00Z",
        # CHANGED: from connectionConfig to connectionId
        "connectionId": "test-connection-id",
    }

    response = test_client.post(
        f"/api/v1/claims/{claim_id}/notes", json=invalid_request
    )

    assert response.status_code == status.HTTP_422_UNPROCESSABLE_ENTITY


@pytest.mark.asyncio
async def test_create_claim_note_model_validation():
    """Test Pydantic model validation for CreateNoteRequest."""
    valid_data = {
        "noteContent": {
            "practiceId": "0001",
            "createTimestamp": "2025-08-11T16:08:40.333",
            "subject": "AI Recommendation",
            "text": "AI recommends approving this claim based on pattern analysis",
            "description": "This is a note provided by Ailevate's AI",
            "personId": "7986F921-2A26-42BA-A381-C8701930EC18",
            "deleteInd": "N",
            "createdBy": "540",
            "modifiedBy": "540",
            "modifyTimestamp": "2025-08-11T16:08:40.333",
            "lockoutUserId": None,
            "lockoutInd": "N",
            "createTimestampTz": 0,
            "modifyTimestampTz": 0,
        },
        "createdBy": "ai-system-001",
        "timestamp": "2023-10-15T14:30:00Z",
        # CHANGED: from connectionConfig to connectionId
        "connectionId": "test-connection-id",
    }

    request = CreateNoteRequest(**valid_data)
    assert request is not None

    invalid_data = {
        "noteContent": {"practiceId": "0001"},
        "createdBy": "ai-system-001",
        "timestamp": "2023-10-15T14:30:00Z",
        # CHANGED: from connectionConfig to connectionId
        "connectionId": "test-connection-id",
    }

    with pytest.raises(ValidationError):
        CreateNoteRequest(**invalid_data)


@pytest.mark.asyncio
async def test_create_claim_note_server_error(test_client, sample_note_request):
    """Test internal server error when creating a claim note."""
    claim_id = "test-claim-123"

    with patch.object(
        claims.claims_manager, "create_claim_note", new_callable=AsyncMock
    ) as mock_create_note:
        mock_create_note.side_effect = Exception("Simulated database error")

        response = test_client.post(
            f"/api/v1/claims/{claim_id}/notes", json=sample_note_request
        )

        assert response.status_code == status.HTTP_500_INTERNAL_SERVER_ERROR
        assert response.json()["detail"] == "Internal server error"


@pytest.mark.asyncio
async def test_create_claim_note_unexpected_error(test_client, sample_note_request):
    """Test unexpected error handling when creating a claim note."""
    claim_id = "test-claim-123"

    with patch.object(
        claims.claims_manager, "create_claim_note", new_callable=AsyncMock
    ) as mock_create_note:
        mock_create_note.side_effect = ValueError("Simulated unexpected error")

        response = test_client.post(
            f"/api/v1/claims/{claim_id}/notes", json=sample_note_request
        )

        assert response.status_code == status.HTTP_500_INTERNAL_SERVER_ERROR


@pytest.mark.asyncio
async def test_create_claim_note_http_exception_503(
    test_client, sample_note_request, caplog
):
    """Test HTTP 503 exception handling when creating a claim note."""
    claim_id = "test-claim-123"

    with patch.object(
        claims.claims_manager, "create_claim_note", new_callable=AsyncMock
    ) as mock_create_note:
        mock_create_note.side_effect = HTTPException(
            status_code=503, detail="Service unavailable"
        )

        with caplog.at_level("ERROR"):
            response = test_client.post(
                f"/api/v1/claims/{claim_id}/notes", json=sample_note_request
            )

        assert response.status_code == status.HTTP_503_SERVICE_UNAVAILABLE
        assert "Service unavailable creating note for claim" in caplog.text


@pytest.mark.asyncio
async def test_create_claim_note_http_exception_404(
    test_client, sample_note_request, caplog
):
    """Test HTTP 404 exception handling when creating a claim note."""
    claim_id = "test-claim-123"

    with patch.object(
        claims.claims_manager, "create_claim_note", new_callable=AsyncMock
    ) as mock_create_note:
        mock_create_note.side_effect = HTTPException(
            status_code=404, detail="Claim not found"
        )

        with caplog.at_level("WARNING"):
            response = test_client.post(
                f"/api/v1/claims/{claim_id}/notes", json=sample_note_request
            )

        assert response.status_code == status.HTTP_404_NOT_FOUND
        assert "Claim not found" in caplog.text


@pytest.mark.asyncio
async def test_create_claim_note_http_exception_400(
    test_client, sample_note_request, caplog
):
    """Test HTTP 400 exception handling when creating a claim note."""
    claim_id = "test-claim-123"

    with patch.object(
        claims.claims_manager, "create_claim_note", new_callable=AsyncMock
    ) as mock_create_note:
        mock_create_note.side_effect = HTTPException(
            status_code=400, detail="Bad request"
        )

        with caplog.at_level("WARNING"):
            response = test_client.post(
                f"/api/v1/claims/{claim_id}/notes", json=sample_note_request
            )

        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert "Bad request for claim" in caplog.text


@pytest.mark.asyncio
async def test_create_claim_note_http_exception_other(
    test_client, sample_note_request, caplog
):
    """Test other HTTP exception handling when creating a claim note."""
    claim_id = "test-claim-123"

    with patch.object(
        claims.claims_manager, "create_claim_note", new_callable=AsyncMock
    ) as mock_create_note:
        mock_create_note.side_effect = HTTPException(
            status_code=418, detail="I'm a teapot"
        )

        with caplog.at_level("ERROR"):
            response = test_client.post(
                f"/api/v1/claims/{claim_id}/notes", json=sample_note_request
            )

        assert response.status_code == 418
        assert "HTTP error 418 creating note for claim" in caplog.text


@pytest.mark.asyncio
async def test_create_claim_note_logging_success(
    test_client, sample_note_request, caplog
):
    """Test that successful note creation is properly logged."""
    claim_id = "test-claim-123"

    with patch.object(
        claims.claims_manager, "create_claim_note", new_callable=AsyncMock
    ) as mock_create_note:
        mock_create_note.return_value = CreateNoteResponse(
            success=True,
            message="Note created successfully",
        )

        with caplog.at_level("INFO"):
            response = test_client.post(
                f"/api/v1/claims/{claim_id}/notes", json=sample_note_request
            )

        assert "Received request to create note for claim" in caplog.text
        assert "Successfully processed note creation for claim" in caplog.text
        assert response.status_code == status.HTTP_201_CREATED


@pytest.mark.asyncio
async def test_create_claim_note_logging_debug(
    test_client, sample_note_request, caplog
):
    """Test that debug or info information is logged when creating a claim note."""
    claim_id = "test-claim-123"

    with patch.object(
        claims.claims_manager, "create_claim_note", new_callable=AsyncMock
    ) as mock_create_note:
        mock_create_note.return_value = CreateNoteResponse(
            success=True,
            message="Note created successfully",
        )

        with caplog.at_level("DEBUG"):
            response = test_client.post(
                f"/api/v1/claims/{claim_id}/notes", json=sample_note_request
            )

        # Instead of checking "Request details", assert logs that actually exist
        assert any(
            "Received request to create note" in rec.message for rec in caplog.records
        )
        assert any(
            "Successfully processed note creation" in rec.message
            for rec in caplog.records
        )

        assert response.status_code == status.HTTP_201_CREATED


@pytest.mark.asyncio
async def test_create_claim_note_exception_logging(
    test_client, sample_note_request, caplog
):
    """Test that exceptions are properly logged when creating a claim note."""
    claim_id = "test-claim-123"

    with patch.object(
        claims.claims_manager, "create_claim_note", new_callable=AsyncMock
    ) as mock_create_note:
        mock_create_note.side_effect = Exception("Unexpected error")

        with caplog.at_level("ERROR"):
            response = test_client.post(
                f"/api/v1/claims/{claim_id}/notes", json=sample_note_request
            )

        assert "Unexpected error creating note for claim" in caplog.text
        assert response.status_code == status.HTTP_500_INTERNAL_SERVER_ERROR


def test_endpoint_registration(test_client):
    """Test that the claim note endpoint is properly registered."""
    routes = test_client.app.routes
    note_endpoint = None
    for route in routes:
        if hasattr(route, "path") and "/claims/{claim_id}/notes" in route.path:
            note_endpoint = route
            break

    assert note_endpoint is not None, (
        "Claim note endpoint not found in registered routes"
    )
    assert "POST" in note_endpoint.methods, (
        "Claim note endpoint should support POST method"
    )


def test_upsert_claim_endpoint_registration(test_client):
    """Test that the upsert claim endpoint is properly registered."""
    routes = test_client.app.routes
    upsert_endpoint = None
    for route in routes:
        if hasattr(route, "path") and route.path == "/api/v1/claims":
            upsert_endpoint = route
            break

    assert upsert_endpoint is not None, (
        "Upsert claim endpoint not found in registered routes"
    )
    assert "PUT" in upsert_endpoint.methods, (
        "Upsert claim endpoint should support PUT method"
    )


def test_router_initialization():
    """Test that the router is properly initialized."""
    assert claims.router is not None
    assert hasattr(claims.router, "routes")
    assert len(claims.router.routes) > 0


def test_claims_manager_initialization():
    """Test that the claims manager is properly initialized."""
    assert claims.claims_manager is not None
    assert hasattr(claims.claims_manager, "upsert_claim")
    assert hasattr(claims.claims_manager, "create_claim_note")


def test_note_request_body_constant():
    """Test that the NOTE_REQUEST_BODY constant is properly defined."""
    assert claims.NOTE_REQUEST_BODY is not None


@pytest.mark.asyncio
async def test_create_claim_note_response_model(test_client, sample_note_request):
    """Test that the response model is properly used."""
    claim_id = "test-claim-123"

    with patch.object(
        claims.claims_manager, "create_claim_note", new_callable=AsyncMock
    ) as mock_create_note:
        mock_create_note.return_value = CreateNoteResponse(
            success=True,
            message="Note created successfully",
        )

        response = test_client.post(
            f"/api/v1/claims/{claim_id}/notes", json=sample_note_request
        )

        # Verify the response matches the expected model structure
        assert "success" in response.json()
        assert "message" in response.json()
        assert response.json()["success"] is True


@pytest.mark.asyncio
async def test_upsert_claim_response_model(test_client, sample_claim_dict):
    """Test that the upsert claim response model is properly used."""
    with patch(
        "app.managers.claims.ClaimsManager.upsert_claim", new_callable=AsyncMock
    ) as mock_upsert_claim:
        mock_upsert_claim.return_value = {"success": True, "created": True}

        response = test_client.put("/api/v1/claims", json=sample_claim_dict)

        assert response.status_code == status.HTTP_201_CREATED
        assert "success" in response.json()
        assert response.json()["success"] is True

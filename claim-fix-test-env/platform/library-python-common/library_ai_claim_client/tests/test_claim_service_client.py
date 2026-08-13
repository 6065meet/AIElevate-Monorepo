from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from httpx import (
    HTTPStatusError,
    Request,
    RequestError,
    Response,
    TimeoutException,
    USE_CLIENT_DEFAULT,
)

from library_ai_claim_client.claim_service_client import (
    ClaimServiceClient,
    ClaimServiceUnavailable,
)
from library_ai_claim_client.core.config import settings
from library_ai_claim_client.models import CreateNoteRequest, CreateNoteResponse


@pytest.fixture
def mock_api_client():
    """Fixture to mock the APIClient."""
    with patch("library_ai_claim_client.claim_service_client.APIClient") as mock_client:
        instance = mock_client.return_value
        instance.get = AsyncMock()
        instance.post = AsyncMock()
        instance.put = AsyncMock()
        instance.close = AsyncMock()
        yield instance


@pytest.fixture
def claim_service_client(mock_api_client):
    """Fixture to create a ClaimServiceClient with mocked dependencies."""
    client = ClaimServiceClient()
    client.client = mock_api_client
    return client


def make_http_error(status: int = 500):
    """Create an HTTPStatusError with mocked request and response."""
    req = Request("GET", "http://mock")
    res = Response(status_code=status, request=req)
    return HTTPStatusError("error", request=req, response=res)


class DummyClaim:
    """Simple claim-like object exposing model_dump."""

    def __init__(self, payload):
        self.payload = payload

    def model_dump(self, mode: str, exclude_none: bool):
        assert mode == "json"
        assert exclude_none is True
        return self.payload


class TestClaimServiceClient:
    """Test suite for ClaimServiceClient."""

    @pytest.mark.asyncio
    async def test_init(self):
        """Test client initialization."""
        with patch(
            "library_ai_claim_client.claim_service_client.APIClient"
        ) as mock_api:
            client = ClaimServiceClient()
            mock_api.assert_called_once_with(base_url=settings.CLAIM_SERVICE_URL)
            assert client.client is not None

    @pytest.mark.asyncio
    async def test_upsert_claim_success(self, claim_service_client):
        """Test successful upsert with claim model object."""
        mock_response = AsyncMock()
        mock_response.json = MagicMock(return_value={"success": True})
        mock_response.status_code = 201
        claim_service_client.client.put.return_value = mock_response

        claim = DummyClaim({"id": "claim-1", "organization_id": "org-1"})
        result = await claim_service_client.upsert_claim(claim)

        assert result == {"success": True}
        claim_service_client.client.put.assert_awaited_once_with(
            "/api/v1/claims",
            data={"id": "claim-1", "organization_id": "org-1"},
            timeout=USE_CLIENT_DEFAULT,
        )

    @pytest.mark.asyncio
    async def test_upsert_claim_with_dict(self, claim_service_client):
        """Test successful upsert with dictionary payload."""
        mock_response = AsyncMock()
        mock_response.json = MagicMock(return_value={"success": True})
        claim_service_client.client.put.return_value = mock_response

        payload = {"id": "claim-2", "organization_id": "org-2"}
        result = await claim_service_client.upsert_claim(payload)

        assert result == {"success": True}
        claim_service_client.client.put.assert_awaited_once_with(
            "/api/v1/claims",
            data=payload,
            timeout=USE_CLIENT_DEFAULT,
        )

    @pytest.mark.asyncio
    async def test_upsert_claim_timeout(self, claim_service_client):
        """Test timeout handling in upsert_claim."""
        claim_service_client.client.put.side_effect = TimeoutException("timeout")

        with pytest.raises(
            ClaimServiceUnavailable, match="Failed to contact /api/v1/claims"
        ):
            await claim_service_client.upsert_claim({"id": "claim-3"})

    @pytest.mark.asyncio
    async def test_create_claim_note_success(self, claim_service_client):
        """Test successful claim note creation."""
        mock_response = AsyncMock()
        mock_response.json = MagicMock(
            return_value={"success": True, "message": "Note created successfully"}
        )
        claim_service_client.client.post.return_value = mock_response

        note_request = CreateNoteRequest.model_validate(
            {
                "noteContent": {
                    "practiceId": "0001",
                    "createTimestamp": "2025-08-11T16:08:40.333",
                    "subject": "AI Recommendation",
                    "text": "AI recommends approving this claim based on analysis",
                    "description": "Generated note",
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
                "timestamp": "2025-08-11T16:08:40.333Z",
                "connectionId": "conn-123",
            }
        )

        result = await claim_service_client.create_claim_note("claim-123", note_request)

        assert isinstance(result, CreateNoteResponse)
        assert result.success is True
        claim_service_client.client.post.assert_awaited_once()

    @pytest.mark.asyncio
    async def test_create_claim_note_http_error(self, claim_service_client):
        """Test HTTP error handling in create_claim_note."""
        claim_service_client.client.post.side_effect = make_http_error(404)

        with pytest.raises(HTTPStatusError):
            await claim_service_client.create_claim_note(
                "claim-404",
                {
                    "noteContent": {
                        "practiceId": "0001",
                        "createTimestamp": "2025-08-11T16:08:40.333",
                        "subject": "A",
                        "text": "B",
                        "description": "C",
                        "personId": "1",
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
                    "timestamp": "2025-08-11T16:08:40.333Z",
                    "connectionId": "conn-123",
                },
            )

    @pytest.mark.asyncio
    async def test_get_health_success(self, claim_service_client):
        """Test successful health endpoint call."""
        mock_response = AsyncMock()
        mock_response.json = MagicMock(return_value={"status": "Healthy"})
        claim_service_client.client.get.return_value = mock_response

        result = await claim_service_client.get_health()

        assert result == {"status": "Healthy"}
        claim_service_client.client.get.assert_awaited_once_with(
            "/health", timeout=USE_CLIENT_DEFAULT
        )

    @pytest.mark.asyncio
    async def test_get_metrics_success(self, claim_service_client):
        """Test successful metrics endpoint call."""
        mock_response = AsyncMock()
        mock_response.text = "# HELP http_requests_total"
        claim_service_client.client.get.return_value = mock_response

        result = await claim_service_client.get_metrics()

        assert result.startswith("# HELP")
        claim_service_client.client.get.assert_awaited_once_with(
            "/metrics", timeout=USE_CLIENT_DEFAULT
        )

    @pytest.mark.asyncio
    async def test_close(self, claim_service_client):
        """Test client close method."""
        await claim_service_client.close()
        claim_service_client.client.close.assert_awaited_once()

    @pytest.mark.asyncio
    async def test_logging_on_error(self, claim_service_client):
        """Test error logging on timeout."""
        claim_service_client.client.get.side_effect = RequestError("network down")

        with patch.object(claim_service_client.logger, "error") as mock_error:
            with pytest.raises(ClaimServiceUnavailable):
                await claim_service_client.get_health()
            mock_error.assert_called_once()

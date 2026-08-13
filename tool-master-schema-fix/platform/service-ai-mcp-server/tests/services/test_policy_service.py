"""Tests for PolicyBot API Client."""

import asyncio
from contextlib import suppress
from unittest.mock import AsyncMock, Mock, patch

import pytest

from app.services.policy_service import PolicyBotClient

# ---------------------------------------------------------------------------
# Fixtures
# ---------------------------------------------------------------------------


@pytest.fixture
def mock_settings():
    """Mock settings for PolicyBot service."""
    with patch("app.services.policy_service.settings") as mock_settings:
        mock_settings.POLICY_BOT_BASE_URL = "https://api.policybot.example.com"
        mock_settings.POLICY_BOT_API_KEY = "test-api-key-123"
        yield mock_settings


@pytest.fixture
def policybot_client_instance():
    """Create a fresh PolicyBotClient instance."""
    with patch("app.services.policy_service.settings") as mock_settings:
        mock_settings.POLICY_BOT_BASE_URL = "https://api.policybot.example.com"
        mock_settings.POLICY_BOT_API_KEY = "test-api-key-123"

        client = PolicyBotClient()
        return client


@pytest.fixture
def sample_policies_response():
    """Sample policies response from PolicyBot API."""
    return {
        "data": [
            {
                "id": "policy_1",
                "plan_id": "plan_123",
                "cpt_code": "99213",
                "description": "Office or other outpatient visit",
                "coverage": "Covered with prior authorization",
                "effective_date": "2024-01-01",
                "expiration_date": "2024-12-31",
            },
            {
                "id": "policy_2",
                "plan_id": "plan_123",
                "cpt_code": "99213",
                "description": "Office visit follow-up",
                "coverage": "Covered",
                "effective_date": "2024-01-01",
                "expiration_date": "2024-12-31",
            },
        ]
    }


@pytest.fixture
def sample_plans_response():
    """Sample plans response from PolicyBot API."""
    return {
        "data": [
            {"plan_id": "plan_123", "plan_name": "Gold PPO"},
            {"plan_id": "plan_456", "plan_name": "Silver HMO"},
        ]
    }


# ---------------------------------------------------------------------------
# Test Initialization
# ---------------------------------------------------------------------------


def test_initialization_success():
    """Test successful initialization of PolicyBotClient."""
    with patch("app.services.policy_service.settings") as mock_settings:
        mock_settings.POLICY_BOT_BASE_URL = "https://api.policybot.example.com"
        mock_settings.POLICY_BOT_API_KEY = "test-api-key-123"

        client = PolicyBotClient()
        assert client.base_url == "https://api.policybot.example.com"
        assert client.api_key == "test-api-key-123"


def test_initialization_with_trailing_slash():
    """Test initialization with trailing slash in base URL."""
    with patch("app.services.policy_service.settings") as mock_settings:
        mock_settings.POLICY_BOT_BASE_URL = "https://api.policybot.example.com/"
        mock_settings.POLICY_BOT_API_KEY = "test-api-key-123"

        client = PolicyBotClient()
        assert client.base_url == "https://api.policybot.example.com"


def test_initialization_missing_api_key():
    """Test initialization fails when API key is missing."""
    with patch("app.services.policy_service.settings") as mock_settings:
        mock_settings.POLICY_BOT_BASE_URL = "https://api.policybot.example.com"
        mock_settings.POLICY_BOT_API_KEY = None

        with pytest.raises(ValueError) as exc_info:
            PolicyBotClient()

        assert "POLICY_BOT_API_KEY is not configured" in str(exc_info.value)


def test_initialization_empty_api_key():
    """Test initialization fails when API key is empty."""
    with patch("app.services.policy_service.settings") as mock_settings:
        mock_settings.POLICY_BOT_BASE_URL = "https://api.policybot.example.com"
        mock_settings.POLICY_BOT_API_KEY = ""

        with pytest.raises(ValueError) as exc_info:
            PolicyBotClient()

        assert "POLICY_BOT_API_KEY is not configured" in str(exc_info.value)


# ---------------------------------------------------------------------------
# Test Query Policies
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_query_policies_success(
    policybot_client_instance, sample_policies_response
):
    """Test successful query to PolicyBot API."""
    # Create mock response
    mock_response = Mock()
    mock_response.json.return_value = sample_policies_response

    # Create mocked APIClient
    mock_apiclient_class = Mock()
    mock_apiclient_instance = AsyncMock()
    mock_client = AsyncMock()

    mock_apiclient_instance.__aenter__.return_value = mock_client
    mock_apiclient_instance.__aexit__.return_value = None
    mock_client.post.return_value = mock_response
    mock_apiclient_class.return_value = mock_apiclient_instance

    with patch("app.services.policy_service.APIClient", mock_apiclient_class):
        result = await policybot_client_instance.query_policies(
            plan_id="plan_123", cpt_code="99213", limit=5000
        )

    # Check result
    assert len(result) == 2
    assert result[0]["id"] == "policy_1"
    assert result[1]["id"] == "policy_2"
    assert result[0]["cpt_code"] == "99213"
    assert result[1]["plan_id"] == "plan_123"

    # Verify API call was made with correct parameters
    mock_client.post.assert_called_once()
    call_args = mock_client.post.call_args

    # Check endpoint
    endpoint = "/policies/queryPolicies?plan_id=plan_123&skip=0&limit=5000"
    assert endpoint in call_args.args[0]

    # Check payload
    assert call_args.kwargs["data"] == {"hcpcs_codes": ["99213"]}

    # Check headers
    headers = call_args.kwargs["headers"]
    assert headers["accept"] == "application/json"
    assert headers["content-type"] == "application/json"
    assert headers["Api-Key"] == "test-api-key-123"

    # Check timeout
    assert call_args.kwargs["timeout"] == 30


@pytest.mark.asyncio
async def test_query_policies_custom_limit(
    policybot_client_instance, sample_policies_response
):
    """Test query with custom limit parameter."""
    # Create mock response
    mock_response = Mock()
    mock_response.json.return_value = sample_policies_response

    # Create mocked APIClient
    mock_apiclient_class = Mock()
    mock_apiclient_instance = AsyncMock()
    mock_client = AsyncMock()

    mock_apiclient_instance.__aenter__.return_value = mock_client
    mock_apiclient_instance.__aexit__.return_value = None
    mock_client.post.return_value = mock_response
    mock_apiclient_class.return_value = mock_apiclient_instance

    with patch("app.services.policy_service.APIClient", mock_apiclient_class):
        await policybot_client_instance.query_policies(
            plan_id="plan_456", cpt_code="99214", limit=100
        )

    # Verify API call was made with custom limit
    mock_client.post.assert_called_once()
    call_args = mock_client.post.call_args

    # Check endpoint includes custom limit
    endpoint = "/policies/queryPolicies?plan_id=plan_456&skip=0&limit=100"
    assert endpoint in call_args.args[0]
    assert call_args.kwargs["data"] == {"hcpcs_codes": ["99214"]}


@pytest.mark.asyncio
async def test_query_policies_empty_response(policybot_client_instance):
    """Test query when PolicyBot returns empty data."""
    # Create mock response with empty data
    mock_response = Mock()
    mock_response.json.return_value = {"data": []}

    # Create mocked APIClient
    mock_apiclient_class = Mock()
    mock_apiclient_instance = AsyncMock()
    mock_client = AsyncMock()

    mock_apiclient_instance.__aenter__.return_value = mock_client
    mock_apiclient_instance.__aexit__.return_value = None
    mock_client.post.return_value = mock_response
    mock_apiclient_class.return_value = mock_apiclient_instance

    with patch("app.services.policy_service.APIClient", mock_apiclient_class):
        result = await policybot_client_instance.query_policies(
            plan_id="plan_123", cpt_code="99213"
        )

    # Check result is empty list
    assert result == []
    assert len(result) == 0


@pytest.mark.asyncio
async def test_query_policy_text_success(policybot_client_instance):
    """Test successful policy text fetch by policy_id."""
    mock_response = Mock()
    mock_response.json.return_value = {"text": "Example policy text"}

    mock_apiclient_class = Mock()
    mock_apiclient_instance = AsyncMock()
    mock_client = AsyncMock()

    mock_apiclient_instance.__aenter__.return_value = mock_client
    mock_apiclient_instance.__aexit__.return_value = None
    mock_client.get.return_value = mock_response
    mock_apiclient_class.return_value = mock_apiclient_instance

    with patch(
        "app.services.policy_service.APIClient",
        mock_apiclient_class,
    ):
        result = await policybot_client_instance.query_policy_text(policy_id="policy-1")

    assert result == {"policy_id": "policy-1", "text": "Example policy text"}
    mock_client.get.assert_called_once()
    call_args = mock_client.get.call_args
    assert "/policies/getPolicyText?policy_id=policy-1" in call_args.args[0]


@pytest.mark.asyncio
async def test_query_policy_text_requires_policy_id(policybot_client_instance):
    """policy_id should be mandatory."""
    with pytest.raises(ValueError, match="policy_id is required"):
        await policybot_client_instance.query_policy_text(policy_id="")


@pytest.mark.asyncio
async def test_query_policy_text_uses_configured_absolute_url_with_placeholder():
    """Configured absolute URL with placeholder should use httpx client path."""
    mock_httpx_client = AsyncMock()
    mock_httpx_ctx = AsyncMock()
    mock_httpx_ctx.__aenter__.return_value = mock_httpx_client
    mock_httpx_ctx.__aexit__.return_value = None
    mock_httpx_client.get.return_value = Mock(
        json=Mock(return_value={"text": "Configured policy text"})
    )

    with (
        patch("app.services.policy_service.settings") as mock_settings,
        patch(
            "app.services.policy_service.httpx.AsyncClient",
            return_value=mock_httpx_ctx,
        ),
    ):
        mock_settings.POLICY_BOT_BASE_URL = "https://api.policybot.example.com"
        mock_settings.POLICY_BOT_API_KEY = "test-api-key-123"
        mock_settings.POLICY_BOT_GET_POLICY_TEXT_URL = (
            "https://policybot.example.com/text/{policy_id}"
        )
        client = PolicyBotClient()
        out = await client.query_policy_text(policy_id="POL-123")

    assert out == {"policy_id": "POL-123", "text": "Configured policy text"}
    call_args = mock_httpx_client.get.call_args
    assert call_args.args[0] == "https://policybot.example.com/text/POL-123"


@pytest.mark.asyncio
async def test_query_policy_text_appends_policy_id_when_no_placeholder():
    """Configured URL without placeholder should append policy_id."""
    mock_httpx_client = AsyncMock()
    mock_httpx_ctx = AsyncMock()
    mock_httpx_ctx.__aenter__.return_value = mock_httpx_client
    mock_httpx_ctx.__aexit__.return_value = None
    mock_httpx_client.get.return_value = Mock(
        json=Mock(return_value={"text": "Appended policy text"})
    )

    with (
        patch("app.services.policy_service.settings") as mock_settings,
        patch(
            "app.services.policy_service.httpx.AsyncClient",
            return_value=mock_httpx_ctx,
        ),
    ):
        mock_settings.POLICY_BOT_BASE_URL = "https://api.policybot.example.com"
        mock_settings.POLICY_BOT_API_KEY = "test-api-key-123"
        mock_settings.POLICY_BOT_GET_POLICY_TEXT_URL = (
            "https://policybot.example.com/text?policy_id="
        )
        client = PolicyBotClient()
        out = await client.query_policy_text(policy_id="POL-456")

    assert out == {"policy_id": "POL-456", "text": "Appended policy text"}
    call_args = mock_httpx_client.get.call_args
    assert call_args.args[0] == "https://policybot.example.com/text?policy_id=POL-456"


@pytest.mark.asyncio
async def test_query_policies_api_exception(policybot_client_instance):
    """Test query when PolicyBot API raises an exception."""
    # Create mocked APIClient that raises exception
    mock_apiclient_class = Mock()
    mock_apiclient_instance = AsyncMock()
    mock_client = AsyncMock()

    mock_apiclient_instance.__aenter__.return_value = mock_client
    mock_apiclient_instance.__aexit__.return_value = None
    mock_client.post.side_effect = Exception("Network error")
    mock_apiclient_class.return_value = mock_apiclient_instance

    with patch("app.services.policy_service.APIClient", mock_apiclient_class):
        with pytest.raises(Exception) as exc_info:
            await policybot_client_instance.query_policies(
                plan_id="plan_123", cpt_code="99213"
            )

        assert "Network error" in str(exc_info.value)


@pytest.mark.asyncio
async def test_query_policies_multiple_cpt_codes(policybot_client_instance):
    """Test that only the requested CPT code is included in the payload."""
    # Create mock response
    mock_response = Mock()
    mock_response.json.return_value = {"data": []}

    # Create mocked APIClient
    mock_apiclient_class = Mock()
    mock_apiclient_instance = AsyncMock()
    mock_client = AsyncMock()

    mock_apiclient_instance.__aenter__.return_value = mock_client
    mock_apiclient_instance.__aexit__.return_value = None
    mock_client.post.return_value = mock_response
    mock_apiclient_class.return_value = mock_apiclient_instance

    with patch("app.services.policy_service.APIClient", mock_apiclient_class):
        await policybot_client_instance.query_policies(
            plan_id="plan_123", cpt_code="99213"
        )

    # Verify only the requested CPT code is in the payload
    mock_client.post.assert_called_once()
    call_args = mock_client.post.call_args

    payload = call_args.kwargs["data"]
    assert payload == {"hcpcs_codes": ["99213"]}
    assert len(payload["hcpcs_codes"]) == 1
    assert "99213" in payload["hcpcs_codes"]


@pytest.mark.asyncio
async def test_query_policies_different_cpt_code_formats(policybot_client_instance):
    """Test query with different CPT code formats."""
    # Create mock response
    mock_response = Mock()
    mock_response.json.return_value = {"data": []}

    # Create mocked APIClient
    mock_apiclient_class = Mock()
    mock_apiclient_instance = AsyncMock()
    mock_client = AsyncMock()

    mock_apiclient_instance.__aenter__.return_value = mock_client
    mock_apiclient_instance.__aexit__.return_value = None
    mock_client.post.return_value = mock_response
    mock_apiclient_class.return_value = mock_apiclient_instance

    test_cases = [
        "99213",  # Standard 5-digit
        "99213-25",  # With modifier
        "G0438",  # HCPCS Level II
        "J0120",  # HCPCS J-code
        "12345",  # Numeric only
    ]

    for cpt_code in test_cases:
        mock_client.post.reset_mock()

        with patch("app.services.policy_service.APIClient", mock_apiclient_class):
            await policybot_client_instance.query_policies(
                plan_id="plan_123", cpt_code=cpt_code
            )

        # Verify the specific CPT code was used
        call_args = mock_client.post.call_args
        payload = call_args.kwargs["data"]
        assert payload == {"hcpcs_codes": [cpt_code]}


@pytest.mark.asyncio
async def test_query_policies_response_missing_data_field(policybot_client_instance):
    """Test query when response JSON doesn't have 'data' field."""
    # Create mock response without 'data' field
    mock_response = Mock()
    mock_response.json.return_value = {
        "status": "success",
        "message": "No policies found",
        # Missing 'data' field
    }

    # Create mocked APIClient
    mock_apiclient_class = Mock()
    mock_apiclient_instance = AsyncMock()
    mock_client = AsyncMock()

    mock_apiclient_instance.__aenter__.return_value = mock_client
    mock_apiclient_instance.__aexit__.return_value = None
    mock_client.post.return_value = mock_response
    mock_apiclient_class.return_value = mock_apiclient_instance

    with patch("app.services.policy_service.APIClient", mock_apiclient_class):
        result = await policybot_client_instance.query_policies(
            plan_id="plan_123", cpt_code="99213"
        )

    # Should return empty list when 'data' field is missing
    assert result == []


@pytest.mark.asyncio
async def test_query_policies_with_special_characters(policybot_client_instance):
    """Test query with special characters in plan ID."""
    # Create mock response
    mock_response = Mock()
    mock_response.json.return_value = {"data": []}

    # Create mocked APIClient
    mock_apiclient_class = Mock()
    mock_apiclient_instance = AsyncMock()
    mock_client = AsyncMock()

    mock_apiclient_instance.__aenter__.return_value = mock_client
    mock_apiclient_instance.__aexit__.return_value = None
    mock_client.post.return_value = mock_response
    mock_apiclient_class.return_value = mock_apiclient_instance

    test_plan_ids = [
        "plan-123",  # With dash
        "plan_123/456",  # With slash
        "plan.123.456",  # With dots
        "PLAN_123",  # Uppercase
        "plan 123",  # With space (should be URL encoded)
    ]

    for plan_id in test_plan_ids:
        mock_client.post.reset_mock()

        with patch("app.services.policy_service.APIClient", mock_apiclient_class):
            await policybot_client_instance.query_policies(
                plan_id=plan_id, cpt_code="99213"
            )

        # Verify the plan ID appears in the endpoint
        call_args = mock_client.post.call_args
        endpoint = call_args.args[0]
        assert f"plan_id={plan_id}" in endpoint


@pytest.mark.asyncio
async def test_query_policies_timeout(policybot_client_instance):
    """Test query when API times out."""
    # Create mocked APIClient that raises timeout
    mock_apiclient_class = Mock()
    mock_apiclient_instance = AsyncMock()
    mock_client = AsyncMock()

    mock_apiclient_instance.__aenter__.return_value = mock_client
    mock_apiclient_instance.__aexit__.return_value = None
    mock_client.post.side_effect = asyncio.TimeoutError("Request timed out")
    mock_apiclient_class.return_value = mock_apiclient_instance

    with patch("app.services.policy_service.APIClient", mock_apiclient_class):
        with pytest.raises(Exception) as exc_info:
            await policybot_client_instance.query_policies(
                plan_id="plan_123", cpt_code="99213"
            )

        assert "Request timed out" in str(exc_info.value)


# FIXED: Changed assertion to check for the actual error message
@pytest.mark.asyncio
async def test_query_policies_json_parsing_error(policybot_client_instance):
    """Test query when response JSON cannot be parsed."""
    # Create mock response that raises JSON parsing error
    mock_response = Mock()
    mock_response.json.side_effect = ValueError("Invalid JSON")

    # Create mocked APIClient
    mock_apiclient_class = Mock()
    mock_apiclient_instance = AsyncMock()
    mock_client = AsyncMock()

    mock_apiclient_instance.__aenter__.return_value = mock_client
    mock_apiclient_instance.__aexit__.return_value = None
    mock_client.post.return_value = mock_response
    mock_apiclient_class.return_value = mock_apiclient_instance

    with patch("app.services.policy_service.APIClient", mock_apiclient_class):
        with pytest.raises(ValueError) as exc_info:
            await policybot_client_instance.query_policies(
                plan_id="plan_123", cpt_code="99213"
            )

        # Check for the actual error message from the exception
        assert "Invalid JSON" in str(exc_info.value)


# ---------------------------------------------------------------------------
# Test Logging
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_query_policies_logging(
    policybot_client_instance, sample_policies_response, caplog
):
    """Test that query_policies logs appropriately."""
    caplog.set_level("INFO")

    # Create mock response
    mock_response = Mock()
    mock_response.json.return_value = sample_policies_response

    # Create mocked APIClient
    mock_apiclient_class = Mock()
    mock_apiclient_instance = AsyncMock()
    mock_client = AsyncMock()

    mock_apiclient_instance.__aenter__.return_value = mock_client
    mock_apiclient_instance.__aexit__.return_value = None
    mock_client.post.return_value = mock_response
    mock_apiclient_class.return_value = mock_apiclient_instance

    with patch("app.services.policy_service.APIClient", mock_apiclient_class):
        await policybot_client_instance.query_policies(
            plan_id="plan_123", cpt_code="99213"
        )

    # Check for expected log messages
    log_messages = [record.message for record in caplog.records]

    query_msg = "Querying PolicyBot for plan plan_123, CPT 99213"
    assert any(query_msg in msg for msg in log_messages)
    retrieve_msg = "Retrieved 2 policies from PolicyBot"
    assert any(retrieve_msg in msg for msg in log_messages)


@pytest.mark.asyncio
async def test_query_policies_error_logging(policybot_client_instance, caplog):
    """Test error logging when API call fails."""
    caplog.set_level("ERROR")

    # Create mocked APIClient that raises exception
    mock_apiclient_class = Mock()
    mock_apiclient_instance = AsyncMock()
    mock_client = AsyncMock()

    mock_apiclient_instance.__aenter__.return_value = mock_client
    mock_apiclient_instance.__aexit__.return_value = None
    mock_client.post.side_effect = Exception("Connection refused")
    mock_apiclient_class.return_value = mock_apiclient_instance

    with (
        patch("app.services.policy_service.APIClient", mock_apiclient_class),
        suppress(Exception),
    ):
        await policybot_client_instance.query_policies(
            plan_id="plan_123", cpt_code="99213"
        )

    # Check for error log
    log_messages = [
        record.message for record in caplog.records if record.levelname == "ERROR"
    ]
    error_msg = "Error querying PolicyBot API:"
    assert any(error_msg in msg for msg in log_messages)


# ---------------------------------------------------------------------------
# Test Helper Function for Mocking
# ---------------------------------------------------------------------------


def create_mock_policybot_apiclient(post_return_value=None, post_side_effect=None):
    """Create a mocked APIClient for PolicyBot tests."""
    mock_apiclient_class = Mock()
    mock_apiclient_instance = AsyncMock()
    mock_client = AsyncMock()

    mock_apiclient_instance.__aenter__.return_value = mock_client
    mock_apiclient_instance.__aexit__.return_value = None

    if post_return_value:
        mock_client.post.return_value = post_return_value
    if post_side_effect:
        mock_client.post.side_effect = post_side_effect

    mock_apiclient_class.return_value = mock_apiclient_instance
    return mock_apiclient_class


@pytest.mark.asyncio
async def test_query_policies_with_helper_function(
    policybot_client_instance, sample_policies_response
):
    """Test query using the helper function for mocking."""
    # Create mock response
    mock_response = Mock()
    mock_response.json.return_value = sample_policies_response

    # Use helper function to create mock
    mock_apiclient_class = create_mock_policybot_apiclient(
        post_return_value=mock_response
    )

    with patch("app.services.policy_service.APIClient", mock_apiclient_class):
        result = await policybot_client_instance.query_policies(
            plan_id="plan_123", cpt_code="99213"
        )

    assert len(result) == 2
    assert result[0]["id"] == "policy_1"


# ---------------------------------------------------------------------------
# Test Singleton Instance
# ---------------------------------------------------------------------------


def test_singleton_instance():
    """Test that policybot_client is a singleton instance."""
    # Import the singleton
    from app.services.policy_service import policybot_client

    # Verify it's an instance of PolicyBotClient
    assert isinstance(policybot_client, PolicyBotClient)

    # Verify it has the expected attributes (will be set when first imported)
    assert hasattr(policybot_client, "base_url")
    assert hasattr(policybot_client, "api_key")


# ---------------------------------------------------------------------------
# Test Concurrent Queries
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_concurrent_query_policies(policybot_client_instance):
    """Test multiple concurrent queries to PolicyBot API."""
    # Create mock responses for different queries
    mock_response_1 = Mock()
    mock_response_1.json.return_value = {
        "data": [{"id": "policy_1", "plan_id": "plan_123", "cpt_code": "99213"}]
    }

    mock_response_2 = Mock()
    mock_response_2.json.return_value = {
        "data": [{"id": "policy_2", "plan_id": "plan_456", "cpt_code": "99214"}]
    }

    # Create mocked APIClient that returns different responses
    mock_apiclient_class = Mock()
    mock_apiclient_instance = AsyncMock()
    mock_client = AsyncMock()

    # Set up side effect to return different responses
    post_calls = [mock_response_1, mock_response_2]
    mock_client.post.side_effect = lambda *args, **kwargs: post_calls.pop(0)

    mock_apiclient_instance.__aenter__.return_value = mock_client
    mock_apiclient_instance.__aexit__.return_value = None
    mock_apiclient_class.return_value = mock_apiclient_instance

    with patch("app.services.policy_service.APIClient", mock_apiclient_class):
        # Make concurrent requests
        tasks = [
            policybot_client_instance.query_policies(
                plan_id="plan_123", cpt_code="99213"
            ),
            policybot_client_instance.query_policies(
                plan_id="plan_456", cpt_code="99214"
            ),
        ]

        results = await asyncio.gather(*tasks)

    # Verify both queries returned results
    assert len(results[0]) == 1
    assert len(results[1]) == 1
    assert results[0][0]["id"] == "policy_1"
    assert results[1][0]["id"] == "policy_2"


# ---------------------------------------------------------------------------
# Test Edge Cases - FIXED: Added proper mocking for None value tests
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_query_policies_with_none_plan_id(policybot_client_instance):
    """Test query with None plan_id."""
    # Create mock response
    mock_response = Mock()
    mock_response.json.return_value = {"data": []}

    # Create mocked APIClient
    mock_apiclient_class = Mock()
    mock_apiclient_instance = AsyncMock()
    mock_client = AsyncMock()

    mock_apiclient_instance.__aenter__.return_value = mock_client
    mock_apiclient_instance.__aexit__.return_value = None
    mock_client.post.return_value = mock_response
    mock_apiclient_class.return_value = mock_apiclient_instance

    with patch("app.services.policy_service.APIClient", mock_apiclient_class):
        # Test with None plan_id
        await policybot_client_instance.query_policies(plan_id=None, cpt_code="99213")

    # Verify the API was called with None in the endpoint
    mock_client.post.assert_called_once()
    call_args = mock_client.post.call_args
    endpoint = call_args.args[0]
    assert "plan_id=None" in endpoint


@pytest.mark.asyncio
async def test_query_policies_with_none_cpt_code(policybot_client_instance):
    """Test query with None cpt_code."""
    # Create mock response
    mock_response = Mock()
    mock_response.json.return_value = {"data": []}

    # Create mocked APIClient
    mock_apiclient_class = Mock()
    mock_apiclient_instance = AsyncMock()
    mock_client = AsyncMock()

    mock_apiclient_instance.__aenter__.return_value = mock_client
    mock_apiclient_instance.__aexit__.return_value = None
    mock_client.post.return_value = mock_response
    mock_apiclient_class.return_value = mock_apiclient_instance

    with patch("app.services.policy_service.APIClient", mock_apiclient_class):
        # Test with None cpt_code
        await policybot_client_instance.query_policies(
            plan_id="plan_123", cpt_code=None
        )

    # Verify the API was called with None in the payload
    mock_client.post.assert_called_once()
    call_args = mock_client.post.call_args
    payload = call_args.kwargs["data"]
    assert payload == {"hcpcs_codes": [None]}


@pytest.mark.asyncio
async def test_query_policies_with_empty_strings(policybot_client_instance):
    """Test query with empty strings."""
    # Create mock response
    mock_response = Mock()
    mock_response.json.return_value = {"data": []}

    # Create mocked APIClient
    mock_apiclient_class = Mock()
    mock_apiclient_instance = AsyncMock()
    mock_client = AsyncMock()

    mock_apiclient_instance.__aenter__.return_value = mock_client
    mock_apiclient_instance.__aexit__.return_value = None
    mock_client.post.return_value = mock_response
    mock_apiclient_class.return_value = mock_apiclient_instance

    with patch("app.services.policy_service.APIClient", mock_apiclient_class):
        # Test with empty plan_id
        await policybot_client_instance.query_policies(plan_id="", cpt_code="99213")

        # Verify empty plan_id is included in URL
        call_args = mock_client.post.call_args
        endpoint = call_args.args[0]
        assert "plan_id=" in endpoint

    # Reset mock for next test
    mock_client.post.reset_mock()

    with patch("app.services.policy_service.APIClient", mock_apiclient_class):
        # Test with empty cpt_code
        await policybot_client_instance.query_policies(plan_id="plan_123", cpt_code="")

        # Verify empty cpt_code is included in payload
        call_args = mock_client.post.call_args
        payload = call_args.kwargs["data"]
        assert payload == {"hcpcs_codes": [""]}


# ---------------------------------------------------------------------------
# Test Default Parameter Values
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_query_policies_default_limit(policybot_client_instance):
    """Test that default limit is used when not specified."""
    # Create mock response
    mock_response = Mock()
    mock_response.json.return_value = {"data": []}

    # Create mocked APIClient
    mock_apiclient_class = Mock()
    mock_apiclient_instance = AsyncMock()
    mock_client = AsyncMock()

    mock_apiclient_instance.__aenter__.return_value = mock_client
    mock_apiclient_instance.__aexit__.return_value = None
    mock_client.post.return_value = mock_response
    mock_apiclient_class.return_value = mock_apiclient_instance

    with patch("app.services.policy_service.APIClient", mock_apiclient_class):
        # Call without specifying limit (should use default)
        await policybot_client_instance.query_policies(
            plan_id="plan_123",
            cpt_code="99213",
            # limit not specified, should default to 5000
        )

    # Verify default limit of 5000 was used
    mock_client.post.assert_called_once()
    call_args = mock_client.post.call_args
    endpoint = call_args.args[0]
    assert "limit=5000" in endpoint


@pytest.mark.asyncio
async def test_query_policies_zero_limit(policybot_client_instance):
    """Test query with limit set to 0."""
    # Create mock response
    mock_response = Mock()
    mock_response.json.return_value = {"data": []}

    # Create mocked APIClient
    mock_apiclient_class = Mock()
    mock_apiclient_instance = AsyncMock()
    mock_client = AsyncMock()

    mock_apiclient_instance.__aenter__.return_value = mock_client
    mock_apiclient_instance.__aexit__.return_value = None
    mock_client.post.return_value = mock_response
    mock_apiclient_class.return_value = mock_apiclient_instance

    with patch("app.services.policy_service.APIClient", mock_apiclient_class):
        await policybot_client_instance.query_policies(
            plan_id="plan_123", cpt_code="99213", limit=0
        )

    # Verify limit=0 was used
    mock_client.post.assert_called_once()
    call_args = mock_client.post.call_args
    endpoint = call_args.args[0]
    assert "limit=0" in endpoint


# ---------------------------------------------------------------------------
# Test Skip Parameter
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_query_policies_skip_parameter(policybot_client_instance):
    """Test that skip parameter is always 0 in the endpoint."""
    # Create mock response
    mock_response = Mock()
    mock_response.json.return_value = {"data": []}

    # Create mocked APIClient
    mock_apiclient_class = Mock()
    mock_apiclient_instance = AsyncMock()
    mock_client = AsyncMock()

    mock_apiclient_instance.__aenter__.return_value = mock_client
    mock_apiclient_instance.__aexit__.return_value = None
    mock_client.post.return_value = mock_response
    mock_apiclient_class.return_value = mock_apiclient_instance

    with patch("app.services.policy_service.APIClient", mock_apiclient_class):
        await policybot_client_instance.query_policies(
            plan_id="plan_123", cpt_code="99213", limit=100
        )

    # Verify skip=0 is always in the endpoint
    mock_client.post.assert_called_once()
    call_args = mock_client.post.call_args
    endpoint = call_args.args[0]
    assert "skip=0" in endpoint
    # Also verify the full endpoint format
    endpoint = "/policies/queryPolicies?plan_id=plan_123&skip=0&limit=100"
    assert endpoint in call_args.args[0]


# ---------------------------------------------------------------------------
# Test Query Plans
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_query_plans_success(policybot_client_instance, sample_plans_response):
    """Test successful query for plans."""
    mock_response = Mock()
    mock_response.json.return_value = sample_plans_response

    mock_apiclient_class = Mock()
    mock_apiclient_instance = AsyncMock()
    mock_client = AsyncMock()

    mock_apiclient_instance.__aenter__.return_value = mock_client
    mock_apiclient_instance.__aexit__.return_value = None
    mock_client.get.return_value = mock_response
    mock_apiclient_class.return_value = mock_apiclient_instance

    with patch("app.services.policy_service.APIClient", mock_apiclient_class):
        result = await policybot_client_instance.query_plans()

    assert len(result) == 2
    assert result[0]["plan_id"] == "plan_123"
    assert result[1]["plan_name"] == "Silver HMO"

    mock_client.get.assert_called_once()
    call_args = mock_client.get.call_args
    assert call_args.args[0] == "/plans/queryPlans"

    headers = call_args.kwargs["headers"]
    assert headers["accept"] == "application/json"
    assert headers["content-type"] == "application/json"
    assert headers["Api-Key"] == "test-api-key-123"

    params = call_args.kwargs["params"]
    assert params["skip"] == 0
    assert params["limit"] == 500
    assert "plan_name" not in params

    assert call_args.kwargs["timeout"] == 30


@pytest.mark.asyncio
async def test_query_plans_with_plan_name(
    policybot_client_instance, sample_plans_response
):
    """Test query for plans with plan_name filter."""
    mock_response = Mock()
    mock_response.json.return_value = sample_plans_response

    mock_apiclient_class = Mock()
    mock_apiclient_instance = AsyncMock()
    mock_client = AsyncMock()

    mock_apiclient_instance.__aenter__.return_value = mock_client
    mock_apiclient_instance.__aexit__.return_value = None
    mock_client.get.return_value = mock_response
    mock_apiclient_class.return_value = mock_apiclient_instance

    with patch("app.services.policy_service.APIClient", mock_apiclient_class):
        await policybot_client_instance.query_plans(limit=25, plan_name="Gold PPO")

    mock_client.get.assert_called_once()
    params = mock_client.get.call_args.kwargs["params"]
    assert params["skip"] == 0
    assert params["limit"] == 25
    assert params["plan_name"] == "Gold PPO"


@pytest.mark.asyncio
async def test_query_plans_empty_response(policybot_client_instance):
    """Test query plans when response is empty."""
    mock_response = Mock()
    mock_response.json.return_value = {"data": []}

    mock_apiclient_class = Mock()
    mock_apiclient_instance = AsyncMock()
    mock_client = AsyncMock()

    mock_apiclient_instance.__aenter__.return_value = mock_client
    mock_apiclient_instance.__aexit__.return_value = None
    mock_client.get.return_value = mock_response
    mock_apiclient_class.return_value = mock_apiclient_instance

    with patch("app.services.policy_service.APIClient", mock_apiclient_class):
        result = await policybot_client_instance.query_plans()

    assert result == []


@pytest.mark.asyncio
async def test_query_plans_api_exception(policybot_client_instance):
    """Test query plans when PolicyBot API raises exception."""
    mock_apiclient_class = Mock()
    mock_apiclient_instance = AsyncMock()
    mock_client = AsyncMock()

    mock_apiclient_instance.__aenter__.return_value = mock_client
    mock_apiclient_instance.__aexit__.return_value = None
    mock_client.get.side_effect = Exception("Network error")
    mock_apiclient_class.return_value = mock_apiclient_instance

    with patch("app.services.policy_service.APIClient", mock_apiclient_class):
        with pytest.raises(Exception) as exc_info:
            await policybot_client_instance.query_plans()

        assert "Network error" in str(exc_info.value)

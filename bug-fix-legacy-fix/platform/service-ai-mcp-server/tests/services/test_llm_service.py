"""Tests for LLM Service Client."""

import asyncio
from unittest.mock import AsyncMock, Mock, patch

import pytest

from app.services.llm_service import AzureFoundryLLMClient

# ---------------------------------------------------------------------------
# Fixtures
# ---------------------------------------------------------------------------


@pytest.fixture
def mock_settings():
    """Mock settings for LLM service."""
    with patch('app.services.llm_service.settings') as mock_settings:
        mock_settings.LLM_SERVICE_URL = 'https://api.example.com/llm'
        mock_settings.GPT_MODEL_NAME = 'test-model'
        mock_settings.GPT_TEMPERATURE = 0.7
        mock_settings.GPT_MAX_TOKENS = 1000
        mock_settings.LLM_SERVICE_TIMEOUT = 30
        yield mock_settings


@pytest.fixture
def llm_client_instance():
    """Create a fresh AzureFoundryLLMClient instance."""
    # Clear singleton
    AzureFoundryLLMClient._instance = None

    # Create new instance
    with patch('app.services.llm_service.settings') as mock_settings:
        mock_settings.LLM_SERVICE_URL = 'https://api.example.com/llm'
        mock_settings.GPT_MODEL_NAME = 'test-model'
        mock_settings.GPT_TEMPERATURE = 0.7
        mock_settings.GPT_MAX_TOKENS = 1000
        mock_settings.LLM_SERVICE_TIMEOUT = 30

        client = AzureFoundryLLMClient()
        return client


@pytest.fixture
def sample_messages():
    """Sample chat messages."""
    return [
        {"role": "system", "content": "You are a helpful assistant."},
        {"role": "user", "content": "Hello, how are you?"}
    ]


@pytest.fixture
def mock_apiclient_response():
    """Create a mock APIClient response."""
    mock_response = Mock()
    mock_response.json.return_value = {
        "id": "resp_123",
        "model": "test-model",
        "usage": {
            "input_tokens": 10,
            "output_tokens": 20,
            "total_tokens": 30
        },
        "output": [
            {
                "type": "message",
                "role": "assistant",
                "content": [
                    {
                        "type": "output_text",
                        "text": "I'm doing well, thank you!"
                    }
                ]
            }
        ]
    }
    return mock_response


# ---------------------------------------------------------------------------
# Helper Functions for Mocking
# ---------------------------------------------------------------------------


def create_mock_apiclient_context(post_return_value=None, post_side_effect=None):
    """Create a properly mocked APIClient context manager."""
    # Create the mock client that will be returned by __aenter__
    mock_client = AsyncMock()

    if post_return_value:
        mock_client.post.return_value = post_return_value
    if post_side_effect:
        mock_client.post.side_effect = post_side_effect

    # Create the mock APIClient instance
    mock_apiclient_instance = AsyncMock()

    # Set up the context manager methods properly
    mock_apiclient_instance.__aenter__.return_value = mock_client
    mock_apiclient_instance.__aexit__.return_value = None

    # Create the mock class
    mock_apiclient_class = Mock(return_value=mock_apiclient_instance)

    return mock_apiclient_class


# ---------------------------------------------------------------------------
# Test Singleton Pattern
# ---------------------------------------------------------------------------


def test_singleton_pattern():
    """Test that AzureFoundryLLMClient is a singleton."""
    # Reset singleton
    AzureFoundryLLMClient._instance = None

    # Create first instance
    with patch('app.services.llm_service.settings') as mock_settings:
        mock_settings.LLM_SERVICE_URL = 'https://api.example.com/llm'
        mock_settings.GPT_MODEL_NAME = 'test-model'

        client1 = AzureFoundryLLMClient()
        client2 = AzureFoundryLLMClient()

        assert client1 is client2
        assert client1._instance is client2


# ---------------------------------------------------------------------------
# Test Initialization
# ---------------------------------------------------------------------------


def test_initialize_client(llm_client_instance):
    """Test client initialization."""
    assert llm_client_instance.base_url == "https://api.example.com/llm"


def test_initialize_client_with_trailing_slash():
    """Test client initialization with trailing slash in URL."""
    # Reset singleton
    AzureFoundryLLMClient._instance = None

    with patch('app.services.llm_service.settings') as mock_settings:
        mock_settings.LLM_SERVICE_URL = 'https://api.example.com/llm/'
        mock_settings.GPT_MODEL_NAME = 'test-model'

        client = AzureFoundryLLMClient()
        assert client.base_url == "https://api.example.com/llm"


# ---------------------------------------------------------------------------
# Test Chat Completion
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_chat_completion_success(
    llm_client_instance, sample_messages
):
    """Test successful chat completion."""
    # Create mock response
    mock_response = Mock()
    mock_response.json.return_value = {
        "id": "resp_123",
        "model": "test-model",
        "usage": {
            "input_tokens": 10,
            "output_tokens": 20,
            "total_tokens": 30
        },
        "output": [
            {
                "type": "message",
                "role": "assistant",
                "content": [
                    {
                        "type": "output_text",
                        "text": "I'm doing well, thank you!"
                    }
                ]
            }
        ]
    }

    # Create mocked APIClient
    mock_apiclient_class = create_mock_apiclient_context(
        post_return_value=mock_response
    )

    with patch('app.services.llm_service.APIClient', mock_apiclient_class):
        result = await llm_client_instance.chat_completion(
            messages=sample_messages,
            temperature=0.8,
            max_tokens=500
        )

    # Check result
    assert result["success"] is True
    assert result["content"] == "I'm doing well, thank you!"
    assert result["model"] == "test-model"
    assert result["response_id"] == "resp_123"


@pytest.mark.asyncio
async def test_chat_completion_with_stop_sequence(
    llm_client_instance, sample_messages
):
    """Test chat completion with stop sequence."""
    # Create mock response
    mock_response = Mock()
    mock_response.json.return_value = {
        "id": "resp_123",
        "model": "test-model",
        "usage": {
            "input_tokens": 10,
            "output_tokens": 20,
            "total_tokens": 30
        },
        "output": [{
            "type": "message",
            "role": "assistant",
            "content": [{"type": "output_text", "text": "Response"}]
        }]
    }

    # Create mocked APIClient
    mock_apiclient_class = create_mock_apiclient_context(
        post_return_value=mock_response
    )

    with patch('app.services.llm_service.APIClient', mock_apiclient_class):
        result = await llm_client_instance.chat_completion(
            messages=sample_messages,
            stop=["\n", "STOP"]
        )

    assert result["success"] is True

    # Get the mock client that was actually used
    mock_apiclient_instance = mock_apiclient_class.return_value
    mock_client = mock_apiclient_instance.__aenter__.return_value

    # Verify API call was made
    mock_client.post.assert_called_once()


@pytest.mark.asyncio
async def test_chat_completion_no_user_messages(llm_client_instance):
    """Test chat completion with no user messages."""
    messages = [
        {"role": "system", "content": "You are a bot."},
        {"role": "assistant", "content": "I'm here to help."}
    ]

    result = await llm_client_instance.chat_completion(messages=messages)

    assert result["success"] is False
    assert result["error"] == "LLM service error" 


@pytest.mark.asyncio
async def test_chat_completion_api_exception(
    llm_client_instance, sample_messages
):
    """Test chat completion when API call raises an exception."""
    # Create mocked APIClient that raises exception
    mock_apiclient_class = create_mock_apiclient_context(
        post_side_effect=Exception("Network error")
    )

    with patch('app.services.llm_service.APIClient', mock_apiclient_class):
        result = await llm_client_instance.chat_completion(
            messages=sample_messages
        )

    assert result["success"] is False
    assert result["content"] == "LLM service unavailable"
    assert result["error"] == "LLM service error"


@pytest.mark.asyncio
async def test_chat_completion_with_multiple_user_messages(
    llm_client_instance
):
    """Test chat completion with multiple user messages."""
    messages = [
        {"role": "user", "content": "First message"},
        {"role": "assistant", "content": "First response"},
        {"role": "user", "content": "Second message"}
    ]

    # Create mock response
    mock_response = Mock()
    mock_response.json.return_value = {
        "id": "resp_123",
        "model": "test-model",
        "usage": {
            "input_tokens": 10,
            "output_tokens": 20,
            "total_tokens": 30
        },
        "output": [{
            "type": "message",
            "role": "assistant",
            "content": [{"type": "output_text", "text": "Response to second"}]
        }]
    }

    # Create mocked APIClient
    mock_apiclient_class = create_mock_apiclient_context(
        post_return_value=mock_response
    )

    with patch('app.services.llm_service.APIClient', mock_apiclient_class):
        result = await llm_client_instance.chat_completion(messages=messages)

    assert result["success"] is True
    assert result["content"] == "Response to second"


# ---------------------------------------------------------------------------
# Test Response Text Extraction
# ---------------------------------------------------------------------------


def test_extract_response_text_standard_format(llm_client_instance):
    """Test extracting text from standard Azure Foundry response format."""
    response = {
        "output": [
            {
                "type": "message",
                "role": "assistant",
                "content": [
                    {
                        "type": "output_text",
                        "text": "Hello, world!"
                    }
                ]
            }
        ]
    }

    result = llm_client_instance._extract_response_text(response)
    assert result == "Hello, world!"


def test_extract_response_text_multiple_output_items(llm_client_instance):
    """Test extracting text with multiple output items."""
    response = {
        "output": [
            {
                "type": "message",
                "role": "user",
                "content": [{"type": "input_text", "text": "Hello"}]
            },
            {
                "type": "message",
                "role": "assistant",
                "content": [{"type": "output_text", "text": "Hi there!"}]
            }
        ]
    }

    result = llm_client_instance._extract_response_text(response)
    assert result == "Hi there!"


def test_extract_response_text_fallback_text_field(llm_client_instance):
    """Test extracting text from fallback text field."""
    response = {
        "text": "Fallback response text"
    }

    result = llm_client_instance._extract_response_text(response)
    assert result == "Fallback response text"


def test_extract_response_text_empty_response(llm_client_instance):
    """Test extracting text from empty response."""
    response = {}

    result = llm_client_instance._extract_response_text(response)
    assert result == ""


def test_extract_response_text_no_output_text_type(llm_client_instance):
    """Test extracting text when no output_text type is found."""
    response = {
        "output": [
            {
                "type": "message",
                "role": "assistant",
                "content": [
                    {
                        "type": "something_else",
                        "data": "Not text"
                    }
                ]
            }
        ]
    }

    result = llm_client_instance._extract_response_text(response)
    assert result == ""


def test_extract_response_text_exception(llm_client_instance):
    """Test extracting text when an exception occurs."""
    response = {
        "output": "invalid structure"
    }

    result = llm_client_instance._extract_response_text(response)
    assert result == ""


def test_extract_response_text_with_whitespace(llm_client_instance):
    """Test extracting text preserves whitespace trimming."""
    response = {
        "output": [
            {
                "type": "message",
                "role": "assistant",
                "content": [
                    {
                        "type": "output_text",
                        "text": "  Hello with spaces  "
                    }
                ]
            }
        ]
    }

    result = llm_client_instance._extract_response_text(response)
    assert result == "Hello with spaces"


def test_extract_response_text_empty_string_in_response(llm_client_instance):
    """Test extracting text when response contains empty string."""
    response = {
        "output": [
            {
                "type": "message",
                "role": "assistant",
                "content": [
                    {
                        "type": "output_text",
                        "text": ""
                    }
                ]
            }
        ]
    }

    result = llm_client_instance._extract_response_text(response)
    assert result == ""


def test_extract_response_text_different_content_structures(llm_client_instance):
    """Test extracting text from various response content structures."""
    # Test 1: Single content item
    response1 = {
        "output": [{
            "type": "message",
            "role": "assistant",
            "content": [{"type": "output_text", "text": "Single response"}]
        }]
    }
    result1 = llm_client_instance._extract_response_text(response1)
    assert result1 == "Single response"

    # Test 2: Multiple content items (only first output_text is taken)
    response2 = {
        "output": [{
            "type": "message",
            "role": "assistant",
            "content": [
                {"type": "output_text", "text": "First part"},
                {"type": "output_text", "text": "second part"}
            ]
        }]
    }
    result2 = llm_client_instance._extract_response_text(response2)
    assert result2 == "First part"

    # Test 3: Nested structures (should handle gracefully)
    response3 = {
        "output": [{
            "type": "message",
            "role": "assistant",
            "content": [{
                "type": "complex",
                "data": {"text": "Nested"}
            }]
        }]
    }
    result3 = llm_client_instance._extract_response_text(response3)
    assert result3 == ""


# ---------------------------------------------------------------------------
# Test Other Methods
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_close_method(llm_client_instance):
    """Test close method (should not raise any error)."""
    await llm_client_instance.close()
    assert True


def test_get_client_method(llm_client_instance):
    """Test get_client method returns base URL."""
    url = llm_client_instance.get_client()
    assert url == "https://api.example.com/llm"


# ---------------------------------------------------------------------------
# Test Logging
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_chat_completion_logging(
    llm_client_instance, sample_messages, caplog
):
    """Test that chat completion logs appropriately."""
    caplog.set_level("INFO")

    # Create mock response
    mock_response = Mock()
    mock_response.json.return_value = {
        "id": "resp_123",
        "model": "test-model",
        "usage": {
            "input_tokens": 10,
            "output_tokens": 20,
            "total_tokens": 30
        },
        "output": [
            {
                "type": "message",
                "role": "assistant",
                "content": [
                    {
                        "type": "output_text",
                        "text": "I'm doing well, thank you!"
                    }
                ]
            }
        ]
    }

    # Create mocked APIClient
    mock_apiclient_class = create_mock_apiclient_context(
        post_return_value=mock_response
    )

    with patch('app.services.llm_service.APIClient', mock_apiclient_class):
        await llm_client_instance.chat_completion(messages=sample_messages)

    # Check for expected log messages
    log_messages = [record.message for record in caplog.records]

    # Should log response
    msg = "Azure Foundry Response - Tokens:"
    assert any(msg in log_msg for log_msg in log_messages)


@pytest.mark.asyncio
async def test_chat_completion_error_logging(
    llm_client_instance, sample_messages, caplog
):
    """Test error logging when API call fails."""
    caplog.set_level("ERROR")

    # Create mocked APIClient that raises exception
    mock_apiclient_class = create_mock_apiclient_context(
        post_side_effect=Exception("API timeout")
    )

    with patch('app.services.llm_service.APIClient', mock_apiclient_class):
        await llm_client_instance.chat_completion(messages=sample_messages)

    # Check for error log
    log_messages = [
        record.message for record in caplog.records
        if record.levelname == "ERROR"
    ]
    error_msg = "Error calling Azure Foundry API"  
    assert any(error_msg in msg for msg in log_messages)  


# ---------------------------------------------------------------------------
# Test Edge Cases
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_chat_completion_with_custom_model(
    llm_client_instance, sample_messages
):
    """Test chat completion with custom model name."""
    # Create mock response
    mock_response = Mock()
    mock_response.json.return_value = {
        "id": "resp_123",
        "model": "custom-model",
        "usage": {
            "input_tokens": 10,
            "output_tokens": 20,
            "total_tokens": 30
        },
        "output": [{
            "type": "message",
            "role": "assistant",
            "content": [{"type": "output_text", "text": "Response"}]
        }]
    }

    # Create mocked APIClient
    mock_apiclient_class = create_mock_apiclient_context(
        post_return_value=mock_response
    )

    with patch('app.services.llm_service.APIClient', mock_apiclient_class):
        result = await llm_client_instance.chat_completion(
            messages=sample_messages,
            model="custom-model"
        )

    assert result["success"] is True
    assert result["model"] == "custom-model"


@pytest.mark.asyncio
async def test_chat_completion_response_without_usage(
    llm_client_instance, sample_messages
):
    """Test chat completion when response doesn't have usage info."""
    # Create mock response without usage
    mock_response = Mock()
    mock_response.json.return_value = {
        "id": "resp_123",
        "model": "test-model",
        "output": [{
            "type": "message",
            "role": "assistant",
            "content": [{"type": "output_text", "text": "Response"}]
        }]
    }

    # Create mocked APIClient
    mock_apiclient_class = create_mock_apiclient_context(
        post_return_value=mock_response
    )

    with patch('app.services.llm_service.APIClient', mock_apiclient_class):
        result = await llm_client_instance.chat_completion(
            messages=sample_messages
        )

    assert result["success"] is True
    assert result["usage"]["prompt_tokens"] == 0
    assert result["usage"]["completion_tokens"] == 0
    assert result["usage"]["total_tokens"] == 0


# ---------------------------------------------------------------------------
# Test Concurrent Access
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_concurrent_chat_completion(llm_client_instance, sample_messages):
    """Test multiple concurrent chat completion requests."""
    # Create mock response
    mock_response = Mock()
    mock_response.json.return_value = {
        "id": "resp_123",
        "model": "test-model",
        "usage": {
            "input_tokens": 10,
            "output_tokens": 20,
            "total_tokens": 30
        },
        "output": [{
            "type": "message",
            "role": "assistant",
            "content": [{"type": "output_text", "text": "Response"}]
        }]
    }

    # Create mocked APIClient
    mock_apiclient_class = create_mock_apiclient_context(
        post_return_value=mock_response
    )

    with patch('app.services.llm_service.APIClient', mock_apiclient_class):
        # Make multiple concurrent requests
        tasks = [
            llm_client_instance.chat_completion(messages=sample_messages),
            llm_client_instance.chat_completion(messages=sample_messages),
            llm_client_instance.chat_completion(messages=sample_messages)
        ]

        results = await asyncio.gather(*tasks)

    # All requests should succeed
    for result in results:
        assert result["success"] is True


# ---------------------------------------------------------------------------
# Test Header and Request Configuration
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_request_headers(llm_client_instance, sample_messages):
    """Test that correct headers are sent with the request."""
    # Create mock response
    mock_response = Mock()
    mock_response.json.return_value = {
        "id": "resp_123",
        "model": "test-model",
        "usage": {
            "input_tokens": 10,
            "output_tokens": 20,
            "total_tokens": 30
        },
        "output": [{
            "type": "message",
            "role": "assistant",
            "content": [{"type": "output_text", "text": "Response"}]
        }]
    }

    # Create mocked APIClient
    mock_apiclient_class = create_mock_apiclient_context(
        post_return_value=mock_response
    )

    with patch('app.services.llm_service.APIClient', mock_apiclient_class):
        await llm_client_instance.chat_completion(messages=sample_messages)

    # Get the mock client that was actually used
    mock_apiclient_instance = mock_apiclient_class.return_value
    mock_client = mock_apiclient_instance.__aenter__.return_value

    # Verify headers were passed
    mock_client.post.assert_called_once()

    # Extract call arguments
    call_args = mock_client.post.call_args

    # The headers should be in the kwargs
    assert 'headers' in call_args.kwargs
    headers = call_args.kwargs['headers']
    assert headers["Content-Type"] == "application/json"
    assert headers["Accept"] == "application/json"


# ---------------------------------------------------------------------------
# Test Payload Construction
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_payload_construction(llm_client_instance, sample_messages):
    """Test that the payload is constructed correctly."""
    # Create mock response
    mock_response = Mock()
    mock_response.json.return_value = {
        "id": "resp_123",
        "model": "inclusionAI/Qwen3-32B-AWorld",
        "usage": {
            "input_tokens": 10,
            "output_tokens": 20,
            "total_tokens": 30
        },
        "output": [{
            "type": "message",
            "role": "assistant",
            "content": [{"type": "output_text", "text": "Response"}]
        }]
    }

    # Create mocked APIClient
    mock_apiclient_class = create_mock_apiclient_context(
        post_return_value=mock_response
    )

    with patch('app.services.llm_service.APIClient', mock_apiclient_class):
        await llm_client_instance.chat_completion(
            messages=sample_messages,
            temperature=0.5,
            max_tokens=200,
            top_p=0.9,
            stop=["\n"]
        )

    # Get the mock client that was actually used
    mock_apiclient_instance = mock_apiclient_class.return_value
    mock_client = mock_apiclient_instance.__aenter__.return_value

    # Verify payload was constructed correctly
    mock_client.post.assert_called_once()

    # Extract call arguments
    call_args = mock_client.post.call_args

    # Check that data was passed with correct structure
    assert 'data' in call_args.kwargs
    data = call_args.kwargs['data']
    assert data["model"] == "inclusionAI/Qwen3-32B-AWorld"
    assert data["input"] == "Hello, how are you?"
    assert data["temperature"] == 0.5
    assert data["max_output_tokens"] == 200
    assert data["top_p"] == 0.9
    assert data["stop"] == ["\n"]
    assert not data["stream"]


# ---------------------------------------------------------------------------
# Test Error Response Handling
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_chat_completion_empty_response_text(
    llm_client_instance, sample_messages
):
    """Test chat completion when response text is empty."""
    # Create mock response with empty text
    mock_response = Mock()
    mock_response.json.return_value = {
        "id": "resp_123",
        "model": "test-model",
        "usage": {
            "input_tokens": 10,
            "output_tokens": 0,
            "total_tokens": 10
        },
        "output": [{
            "type": "message",
            "role": "assistant",
            "content": [{"type": "output_text", "text": ""}]
        }]
    }

    # Create mocked APIClient
    mock_apiclient_class = create_mock_apiclient_context(
        post_return_value=mock_response
    )

    with patch('app.services.llm_service.APIClient', mock_apiclient_class):
        result = await llm_client_instance.chat_completion(
            messages=sample_messages
        )

    assert result["success"] is False
    assert result["error"] == "LLM service error"  


@pytest.mark.asyncio
async def test_chat_completion_malformed_response(
    llm_client_instance, sample_messages
):
    """Test chat completion when response is malformed."""
    # Create mock response with malformed structure
    mock_response = Mock()
    mock_response.json.return_value = {
        "error": "Something went wrong"
    }

    # Create mocked APIClient
    mock_apiclient_class = create_mock_apiclient_context(
        post_return_value=mock_response
    )

    with patch('app.services.llm_service.APIClient', mock_apiclient_class):
        result = await llm_client_instance.chat_completion(
            messages=sample_messages
        )

    assert result["success"] is False
    assert result["error"] == "LLM service error"  


# ---------------------------------------------------------------------------
# Test Error Handling Edge Cases
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_chat_completion_timeout(llm_client_instance, sample_messages):
    """Test chat completion with timeout."""
    # Create mocked APIClient that raises timeout
    mock_apiclient_class = create_mock_apiclient_context(
        post_side_effect=asyncio.TimeoutError("Request timed out")
    )

    with patch('app.services.llm_service.APIClient', mock_apiclient_class):
        result = await llm_client_instance.chat_completion(
            messages=sample_messages
        )

    assert result["success"] is False
    assert result["error"] == "LLM service error"


# ---------------------------------------------------------------------------
# Test Singleton Thread Safety (Basic)
# ---------------------------------------------------------------------------


def test_singleton_thread_safety():
    """Test that singleton pattern works correctly."""
    # Reset singleton
    AzureFoundryLLMClient._instance = None

    with patch('app.services.llm_service.settings') as mock_settings:
        mock_settings.LLM_SERVICE_URL = 'https://api.example.com/llm'
        mock_settings.GPT_MODEL_NAME = 'test-model'

        # Create instances in different "contexts"
        client1 = AzureFoundryLLMClient()
        client2 = AzureFoundryLLMClient()

        # Both should be the same instance
        assert client1 is client2
        assert id(client1) == id(client2)


# ---------------------------------------------------------------------------
# Test Configuration Handling
# ---------------------------------------------------------------------------


def test_configuration_handling():
    """Test that configuration is handled correctly."""
    # Reset singleton
    AzureFoundryLLMClient._instance = None

    with patch('app.services.llm_service.settings') as mock_settings:
        mock_settings.LLM_SERVICE_URL = 'https://different.api.com/llm'
        mock_settings.GPT_MODEL_NAME = 'different-model'
        mock_settings.GPT_TEMPERATURE = 0.9
        mock_settings.GPT_MAX_TOKENS = 2000
        mock_settings.LLM_SERVICE_TIMEOUT = 60

        client = AzureFoundryLLMClient()

        # Verify configuration was applied
        assert client.base_url == "https://different.api.com/llm"
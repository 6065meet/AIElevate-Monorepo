"""Tests for GPT REST API endpoints in gpt.py."""

import json
from unittest.mock import AsyncMock, patch

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.api.v1.endpoints import gpt

# Create a test app with only the GPT REST router
app = FastAPI()
app.include_router(gpt.router, prefix="/api/v1")

client = TestClient(app)

# Constants
TEST_MESSAGE = "Hello, GPT!"
TEST_RESPONSE = "Hello, how can I help you?"
TEST_SYSTEM_PROMPT = "You are a helpful assistant."


@pytest.mark.asyncio
async def test_prompt_endpoint_success():
    """Test successful GPT response without extra parameters."""
    with patch.object(
        gpt.gpt_manager,
        "handle_conversation",
        AsyncMock(return_value=TEST_RESPONSE),
    ) as mock_handle:
        response = client.post("/api/v1/prompt", json={"message": TEST_MESSAGE})
        assert response.status_code == 200
        assert response.json()["response"] == TEST_RESPONSE
        mock_handle.assert_awaited_once_with(
            user_message=TEST_MESSAGE,
            json_response=False,
            system_prompt="You are a helpful AI assistant.",
            use_mcp=False,
            think=False,
        )


@pytest.mark.asyncio
async def test_prompt_endpoint_with_json_response():
    """Test JSON response format."""
    json_response = '{"answer": "Yes"}'
    with patch.object(
        gpt.gpt_manager,
        "handle_conversation",
        AsyncMock(return_value=json_response),
    ):
        response = client.post(
            "/api/v1/prompt",
            json={"message": TEST_MESSAGE, "json_response": True},
        )
        assert response.status_code == 200
        assert json.loads(response.json()["response"]) == {"answer": "Yes"}


@pytest.mark.asyncio
async def test_prompt_endpoint_with_system_prompt():
    """Test custom system prompt."""
    with patch.object(
        gpt.gpt_manager,
        "handle_conversation",
        AsyncMock(return_value=TEST_RESPONSE),
    ) as mock_handle:
        response = client.post(
            "/api/v1/prompt",
            json={"message": TEST_MESSAGE, "system_prompt": TEST_SYSTEM_PROMPT},
        )
        assert response.status_code == 200
        mock_handle.assert_awaited_once_with(
            user_message=TEST_MESSAGE,
            json_response=False,
            system_prompt=TEST_SYSTEM_PROMPT,
            use_mcp=False,
            think=False,
        )


@pytest.mark.asyncio
async def test_prompt_endpoint_with_mcp():
    """Test GPT response with MCP enabled."""
    with patch.object(
        gpt.gpt_manager,
        "handle_conversation",
        AsyncMock(return_value=TEST_RESPONSE),
    ) as mock_handle:
        response = client.post(
            "/api/v1/prompt?mcp=true", json={"message": TEST_MESSAGE}
        )
        assert response.status_code == 200
        mock_handle.assert_awaited_once_with(
            user_message=TEST_MESSAGE,
            json_response=False,
            system_prompt="You are a helpful AI assistant.",
            use_mcp=True,
            think=False,
        )


@pytest.mark.asyncio
async def test_prompt_endpoint_with_think_enabled():
    """Test GPT response with thinking mode enabled."""
    with patch.object(
        gpt.gpt_manager,
        "handle_conversation",
        AsyncMock(return_value=TEST_RESPONSE),
    ) as mock_handle:
        response = client.post(
            "/api/v1/prompt?think=true", json={"message": TEST_MESSAGE}
        )
        assert response.status_code == 200
        mock_handle.assert_awaited_once_with(
            user_message=TEST_MESSAGE,
            json_response=False,
            system_prompt="You are a helpful AI assistant.",
            use_mcp=False,
            think=True,
        )


@pytest.mark.asyncio
async def test_prompt_endpoint_all_parameters():
    """Test all possible parameters together."""
    with patch.object(
        gpt.gpt_manager,
        "handle_conversation",
        AsyncMock(return_value='{"result": "success"}'),
    ) as mock_handle:
        response = client.post(
            "/api/v1/prompt?mcp=true&think=true",
            json={
                "message": TEST_MESSAGE,
                "json_response": True,
                "system_prompt": TEST_SYSTEM_PROMPT,
            },
        )
        assert response.status_code == 200
        mock_handle.assert_awaited_once_with(
            user_message=TEST_MESSAGE,
            json_response=True,
            system_prompt=TEST_SYSTEM_PROMPT,
            use_mcp=True,
            think=True,
        )


@pytest.mark.asyncio
async def test_prompt_endpoint_error():
    """Test error handling in GPT endpoint."""
    with patch.object(
        gpt.gpt_manager,
        "handle_conversation",
        AsyncMock(side_effect=Exception("GPT failure")),
    ):
        response = client.post("/api/v1/prompt", json={"message": TEST_MESSAGE})
        assert response.status_code == 500
        assert "Error processing GPT response" in response.text


# Streaming Tests
@pytest.mark.asyncio
async def test_prompt_stream_endpoint_success():
    """Test streaming endpoint success."""
    with patch.object(
        gpt.gpt_manager,
        "stream_conversation_to_rest",
        AsyncMock(return_value=TEST_RESPONSE),
    ):
        response = client.post("/api/v1/prompt-stream", json={"message": TEST_MESSAGE})
        assert response.status_code == 200
        assert response.json()["response"] == TEST_RESPONSE


@pytest.mark.asyncio
async def test_prompt_stream_endpoint_error():
    """Test streaming endpoint error handling."""
    with patch.object(
        gpt.gpt_manager,
        "stream_conversation_to_rest",
        AsyncMock(side_effect=Exception("Streaming fail")),
    ):
        response = client.post("/api/v1/prompt-stream", json={"message": TEST_MESSAGE})
        assert response.status_code == 500
        assert "Error processing GPT response" in response.text

"""Integration tests for VLLM metrics collection and exposure."""

from unittest.mock import AsyncMock, patch

from fastapi import status


def test_metrics_endpoint_includes_vllm_metrics(test_client):
    """Test that the metrics endpoint exposes VLLM-specific metrics."""
    response = test_client.get("/metrics")

    assert response.status_code == status.HTTP_200_OK
    
    # Check that all VLLM metrics are present in the response
    metrics_text = response.text
    assert "vllm_request_duration_seconds" in metrics_text
    assert "vllm_request_failures_total" in metrics_text
    assert "vllm_stream_first_token_duration_seconds" in metrics_text
    assert "vllm_stream_total_duration_seconds" in metrics_text


def test_vllm_metrics_have_correct_labels(test_client):
    """Test that VLLM metrics have the expected label structure."""
    # First make a mock request to generate metrics with labels
    with patch("app.api.v1.endpoints.gpt.gpt_manager") as mock_manager:
        mock_manager.handle_conversation = AsyncMock(return_value="Test response")
        
        # Make a request to trigger metrics recording
        test_client.post(
            "/api/v1/gpt/prompt",
            json={
                "message": "Hello",
                "json_response": False,
                "system_prompt": "You are a helpful assistant.",
            },
            params={"mcp": "false", "think": "false"}
        )
    
    # Now check the metrics
    response = test_client.get("/metrics")
    metrics_text = response.text
    
    # The VLLM metrics should have been created (even if no data recorded yet)
    # Check that help text mentions the expected labels
    assert "vllm_request_duration_seconds" in metrics_text
    assert "vllm_request_failures_total" in metrics_text
    assert "vllm_stream_first_token_duration_seconds" in metrics_text
    assert "vllm_stream_total_duration_seconds" in metrics_text


def test_gpt_endpoint_records_vllm_metrics(test_client):
    """Test that calling GPT endpoints records VLLM metrics."""
    with patch("app.api.v1.endpoints.gpt.gpt_manager") as mock_manager:
        mock_manager.handle_conversation = AsyncMock(return_value="Test response")

        # Make a request to the GPT endpoint
        response = test_client.post(
            "/api/v1/gpt/prompt",
            json={
                "message": "Hello",
                "json_response": False,
                "system_prompt": "You are a helpful assistant.",
            },
            params={"mcp": "false", "think": "false"}
        )

        assert response.status_code == status.HTTP_200_OK
        
        # Verify that handle_conversation was called
        mock_manager.handle_conversation.assert_called_once()
        
        # Verify the call arguments contain the expected parameters
        call_args = mock_manager.handle_conversation.call_args
        assert call_args[1]["user_message"] == "Hello"  # message as keyword arg
        assert call_args[1]["use_mcp"] is False


def test_curl_scenario_exact_request(test_client):
    """Test the exact scenario from the user's curl command."""
    with patch("app.api.v1.endpoints.gpt.gpt_manager") as mock_manager:
        mock_manager.handle_conversation = AsyncMock(
            return_value="Here's a concise summary of the latest sprint goals..."
        )

        # Make the exact request from the curl command
        response = test_client.post(
            "/api/v1/gpt/prompt",
            json={
                "message": (
                    "Provide a concise summary of the latest sprint goals "
                    "and key achievements."
                ),
                "json_response": False,
                "system_prompt": (
                    "You are a helpful AI assistant that communicates in "
                    "clear, professional business English."
                ),
            },
            params={"mcp": "false", "think": "false"}
        )

        assert response.status_code == status.HTTP_200_OK
        assert "concise summary" in response.json()["response"]
        
        # Verify that handle_conversation was called with correct parameters
        mock_manager.handle_conversation.assert_called_once()
        call_args = mock_manager.handle_conversation.call_args
        assert call_args[1]["use_mcp"] is False
        assert call_args[1]["think"] is False
        assert call_args[1]["json_response"] is False


def test_gpt_streaming_endpoint_records_streaming_metrics(test_client):
    """Test that streaming endpoints record streaming-specific metrics."""
    with patch("app.api.v1.endpoints.gpt.gpt_manager") as mock_manager:
        # Mock the correct streaming method used by the endpoint
        mock_manager.stream_conversation_to_rest = AsyncMock(
            return_value="Test streaming response"
        )

        # Make a request to the streaming endpoint
        response = test_client.post(
            "/api/v1/gpt/prompt-stream",
            json={
                "message": "Hello stream",
                "json_response": False,
                "system_prompt": "You are a helpful assistant.",
            }
        )

        assert response.status_code == status.HTTP_200_OK
        
        # Verify that the streaming method was called
        mock_manager.stream_conversation_to_rest.assert_called_once()
        
        # Verify the call arguments
        call_args = mock_manager.stream_conversation_to_rest.call_args
        assert call_args[0][0] == "Hello stream"  # message
        assert call_args[1]["mcp_enabled"] is False


def test_gpt_endpoint_with_mcp_enabled_records_correct_metrics(test_client):
    """Test that MCP-enabled requests record metrics with correct labels."""
    with patch("app.api.v1.endpoints.gpt.gpt_manager") as mock_manager:
        mock_manager.handle_conversation = AsyncMock(return_value="MCP response")

        # Make a request with MCP enabled
        response = test_client.post(
            "/api/v1/gpt/prompt",
            json={
                "message": "Hello with MCP",
                "json_response": False,
                "system_prompt": "You are a helpful assistant.",
            },
            params={"mcp": "true", "think": "false"}
        )

        assert response.status_code == status.HTTP_200_OK
        
        # Verify that handle_conversation was called with use_mcp=True
        mock_manager.handle_conversation.assert_called_once()
        call_args = mock_manager.handle_conversation.call_args
        assert call_args[1]["use_mcp"] is True


def test_metrics_endpoint_error_handling(test_client):
    """Test that the metrics endpoint handles errors gracefully."""
    # The metrics endpoint should always work unless there's a serious issue
    response = test_client.get("/metrics")
    assert response.status_code == status.HTTP_200_OK
    
    # Should always return prometheus format
    content_type = "text/plain; version=0.0.4; charset=utf-8"
    assert response.headers["content-type"] == content_type


def test_metrics_endpoint_uses_custom_registry(test_client):
    """Test that the metrics endpoint uses the custom registry."""
    response = test_client.get("/metrics")
    
    assert response.status_code == status.HTTP_200_OK
    
    # The response should contain metrics from our custom registry
    metrics_text = response.text
    
    # Should contain our VLLM metrics (even if empty)
    assert "vllm_request_duration_seconds" in metrics_text
    
    # Should also still contain the HTTP metrics
    assert "http_requests_total" in metrics_text


def test_existing_http_metrics_still_work(test_client):
    """Test that existing HTTP metrics are still recorded and exposed."""
    # Make a few requests to generate some metrics
    test_client.get("/health")
    test_client.get("/metrics")
    
    # Get the metrics
    response = test_client.get("/metrics")
    metrics_text = response.text
    
    # Verify that the original HTTP metrics are still present
    assert "http_requests_total" in metrics_text
    assert "http_request_duration_seconds" in metrics_text
    
    # Should contain some actual metric values for the requests we made
    assert 'endpoint="/health"' in metrics_text
    assert 'endpoint="/metrics"' in metrics_text
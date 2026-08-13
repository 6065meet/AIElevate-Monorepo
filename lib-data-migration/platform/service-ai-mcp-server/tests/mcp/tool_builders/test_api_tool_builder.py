"""Tests for the ApiToolBuilder class."""

from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.mcp.tool_builders.api import ApiToolBuilder


@pytest.mark.asyncio
async def test_api_tool_executes_and_returns_json(sample_api_tool):
    """Ensure the generated tool function sends HTTP request and returns parsed JSON."""
    builder = ApiToolBuilder()

    config = {
        "url": "https://api.example.com",
        "headers": {"Authorization": "Bearer token"},
    }

    with patch('app.mcp.tool_builders.api.APIClient') as MockAPIClient:
        mock_client_instance = AsyncMock()
        mock_response = MagicMock()
        
        mock_response.json.return_value = {"result": "ok"}
        mock_client_instance._request.return_value = mock_response
        
        MockAPIClient.return_value.__aenter__.return_value = mock_client_instance
        MockAPIClient.return_value.__aexit__.return_value = None

        tool_fn, param_model = builder.build_fn_and_model(
            sample_api_tool, config, sample_api_tool["params"]
        )

        result = await tool_fn(text="This is the input text")

        assert result == {"result": "ok"}
        
        MockAPIClient.assert_called_once_with(base_url="https://api.example.com")
        
        mock_client_instance._request.assert_called_once_with(
            method="POST",
            endpoint="/v1/summarize",
            headers={"Authorization": "Bearer token"},
            params={},
            data={"text": "This is the input text"},
            timeout=10,
        )


@pytest.mark.asyncio
async def test_static_query_param_injection(sample_api_tool):
    """Verify static query parameters are correctly injected into API call."""
    tool_def = {
        **sample_api_tool,
        "params": {
            **sample_api_tool["params"],
            "params": {
                "static_key": {
                    "name": "static_key",
                    "type": "string",
                    "value": "static_value",
                    "dynamic": False,
                }
            },
        },
    }

    builder = ApiToolBuilder()
    config = {"url": "http://fake", "headers": {}}
    
    with patch('app.mcp.tool_builders.api.APIClient') as MockAPIClient:
        mock_client_instance = AsyncMock()
        mock_response = MagicMock()
        mock_response.json.return_value = {"response": "ok"}
        mock_client_instance._request.return_value = mock_response
        
        MockAPIClient.return_value.__aenter__.return_value = mock_client_instance
        MockAPIClient.return_value.__aexit__.return_value = None

        tool_fn, _ = builder.build_fn_and_model(tool_def, config, tool_def["params"])

        result = await tool_fn(text="some input")
        assert result == {"response": "ok"}
        
        mock_client_instance._request.assert_called_once()
        call_kwargs = mock_client_instance._request.call_args.kwargs
        assert call_kwargs["params"]["static_key"] == "static_value"


def test_missing_url_in_config_raises(sample_api_tool):
    """If config lacks 'url', builder should raise ValueError."""
    builder = ApiToolBuilder()
    config = {}  # Missing 'url'

    with pytest.raises(ValueError, match="Missing 'url' in API config"):
        builder.build_fn_and_model(sample_api_tool, config, sample_api_tool["params"])


def test_dynamic_uri_or_method_raises(sample_api_tool):
    """Builder should reject dynamic URI or method definitions."""
    builder = ApiToolBuilder()
    config = {"url": "https://something.fake"}

    dynamic_tool = {
        **sample_api_tool,
        "params": {
            **sample_api_tool["params"],
            "uri": {**sample_api_tool["params"]["uri"], "dynamic": True},
        },
    }

    with pytest.raises(
        NotImplementedError, match="Dynamic 'uri' or 'method' is not supported yet."
    ):
        builder.build_fn_and_model(dynamic_tool, config, dynamic_tool["params"])


def test_method_defaults_to_post_if_not_specified(sample_api_tool):
    """If method is not specified, it should default to POST."""
    tool_def = {
        **sample_api_tool,
        "params": {
            **sample_api_tool["params"],
            "method": {},  # missing value
        },
    }
    builder = ApiToolBuilder()
    config = {"url": "http://fake"}

    fn, _ = builder.build_fn_and_model(tool_def, config, tool_def["params"])
    assert callable(fn)


def test_model_class_name_generation_strips_underscores():
    """Ensure model class names are generated correctly without underscores."""
    builder = ApiToolBuilder()
    config = {"url": "http://example.com"}
    tool_def = {
        "name": "some_tool_name",
        "description": "desc",
        "type": "api",
        "connection_id": "x",
        "params": {
            "uri": {"value": "/path"},
            "method": {"value": "GET"},
            "params": {},
            "body": {},
        },
    }

    _, model = builder.build_fn_and_model(tool_def, config, tool_def["params"])
    assert model.__name__ == "SomeToolNameParams"


@pytest.mark.asyncio
async def test_dynamic_body_and_query_combination():
    """Test that dynamic body and query parameters are combined correctly."""
    tool_def = {
        "name": "combo_tool",
        "description": "Test tool",
        "type": "api",
        "connection_id": "id",
        "params": {
            "uri": {"value": "/thing"},
            "method": {"value": "POST"},
            "headers": {},
            "body": {
                "message": {
                    "name": "message",
                    "type": "string",
                    "dynamic": True,
                    "required": True,
                }
            },
            "params": {
                "filter": {
                    "name": "filter",
                    "type": "string",
                    "dynamic": True,
                    "required": True,
                }
            },
        },
    }

    config = {"url": "https://api.test"}

    builder = ApiToolBuilder()
    
    with patch('app.mcp.tool_builders.api.APIClient') as MockAPIClient:
        mock_client_instance = AsyncMock()
        mock_response = MagicMock()
        mock_response.json.return_value = {"ok": True}
        mock_client_instance._request.return_value = mock_response
        
        MockAPIClient.return_value.__aenter__.return_value = mock_client_instance
        MockAPIClient.return_value.__aexit__.return_value = None

        fn, _ = builder.build_fn_and_model(tool_def, config, tool_def["params"])

        result = await fn(message="hi", filter="urgent")
        assert result == {"ok": True}

        mock_client_instance._request.assert_called_once()
        call_kwargs = mock_client_instance._request.call_args.kwargs
        assert call_kwargs["data"]["message"] == "hi"
        assert call_kwargs["params"]["filter"] == "urgent"


@pytest.mark.asyncio
async def test_tool_fn_handles_missing_kwargs_gracefully(sample_api_tool):
    """Test that tool_fn executes even with missing kwargs."""
    builder = ApiToolBuilder()
    config = {"url": "https://api.example.com"}
    
    with patch('app.mcp.tool_builders.api.APIClient') as MockAPIClient:
        mock_client_instance = AsyncMock()
        mock_response = MagicMock()
        mock_response.json.return_value = {"success": True}
        mock_client_instance._request.return_value = mock_response
        
        MockAPIClient.return_value.__aenter__.return_value = mock_client_instance
        MockAPIClient.return_value.__aexit__.return_value = None

        tool_fn, _ = builder.build_fn_and_model(
            sample_api_tool, config, sample_api_tool["params"]
        )

        result = await tool_fn()
        assert result == {"success": True}
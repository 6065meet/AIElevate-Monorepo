"""Unit tests for the FilesystemTools MCP tool."""

import base64
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.mcp.local_tools.filesystem import FilesystemTools


class DummyMCP:
    """Mock MCP object to capture registered tools."""

    def __init__(self):
        """Initialize tool registry."""
        self.tools = {}

    def tool(self, name):
        """Register an MCP tool using a decorator."""

        def decorator(func):
            self.tools[name] = func
            return func

        return decorator


@pytest.fixture
def filesystem_tool():
    """Return the registered retrieve_smb_file tool."""
    mcp = DummyMCP()
    toolset = FilesystemTools(mcp)
    toolset.register()
    return mcp.tools["retrieve_smb_file"]


async def async_iter_text(chunks):
    """Create an async generator for text chunks."""
    for chunk in chunks:
        yield chunk


def mock_stream_response(status_code=200, chunks=None, error_detail=None):
    """Create a mocked streaming HTTP response."""
    response = AsyncMock()
    response.status_code = status_code
    response.aiter_text = lambda: async_iter_text(chunks or [])

    # Mock aread for error scenarios - returns bytes as the implementation expects
    import json

    if error_detail:
        body = json.dumps({"detail": error_detail}).encode()
    else:
        body = "".join(chunks or []).encode()
    response.aread = AsyncMock(return_value=body)
    return response


@pytest.mark.asyncio
@patch("app.mcp.local_tools.filesystem.APIClient")
async def test_retrieve_smb_file_success(mock_api_client_class, filesystem_tool):
    """Test successful SMB file retrieval."""
    # API returns plain text chunks; implementation will base64-encode them
    original_content = "hello world"
    chunks = ["hello ", "world"]
    expected_encoded = base64.b64encode(original_content.encode()).decode()

    mock_response = mock_stream_response(200, chunks)

    # Mock get_stream as proper async context manager
    mock_stream_cm = AsyncMock()
    mock_stream_cm.__aenter__ = AsyncMock(return_value=mock_response)
    mock_stream_cm.__aexit__ = AsyncMock(return_value=None)

    # Mock APIClient instance
    mock_client = AsyncMock()
    # get_stream returns an awaitable async context manager
    mock_client.get_stream = MagicMock(return_value=mock_stream_cm)
    mock_client.__aenter__ = AsyncMock(return_value=mock_client)
    mock_client.__aexit__ = AsyncMock(return_value=None)

    mock_api_client_class.return_value = mock_client

    result = await filesystem_tool("conn123", "file.txt")

    assert result["success"] is True
    # Implementation base64-encodes the raw bytes from response.aread()
    assert result["file_content"] == expected_encoded
    assert result["size_chars"] == len(expected_encoded)
    assert result["connection_id"] == "conn123"
    assert result["path"] == "file.txt"


@pytest.mark.asyncio
@patch("app.mcp.local_tools.filesystem.APIClient")
async def test_retrieve_smb_file_404(mock_api_client_class, filesystem_tool):
    """Test handling of file-not-found response."""
    mock_response = mock_stream_response(404, error_detail="FILE_NOT_FOUND")

    mock_stream_cm = AsyncMock()
    mock_stream_cm.__aenter__ = AsyncMock(return_value=mock_response)
    mock_stream_cm.__aexit__ = AsyncMock(return_value=None)

    mock_client = AsyncMock()
    mock_client.get_stream = MagicMock(return_value=mock_stream_cm)
    mock_client.__aenter__ = AsyncMock(return_value=mock_client)
    mock_client.__aexit__ = AsyncMock(return_value=None)

    mock_api_client_class.return_value = mock_client

    result = await filesystem_tool("conn123", "missing.txt")

    assert result["success"] is False
    assert "FILE_NOT_FOUND" in str(result["error"])


@pytest.mark.asyncio
@patch("app.mcp.local_tools.filesystem.APIClient")
async def test_retrieve_smb_file_401(mock_api_client_class, filesystem_tool):
    """Test authentication failure handling."""
    mock_response = mock_stream_response(401, error_detail="AUTHENTICATION_FAILED")

    mock_stream_cm = AsyncMock()
    mock_stream_cm.__aenter__ = AsyncMock(return_value=mock_response)
    mock_stream_cm.__aexit__ = AsyncMock(return_value=None)

    mock_client = AsyncMock()
    mock_client.get_stream = MagicMock(return_value=mock_stream_cm)
    mock_client.__aenter__ = AsyncMock(return_value=mock_client)
    mock_client.__aexit__ = AsyncMock(return_value=None)

    mock_api_client_class.return_value = mock_client

    result = await filesystem_tool("conn123", "file.txt")

    assert result["success"] is False
    assert "AUTHENTICATION_FAILED" in str(result["error"])


@pytest.mark.asyncio
@patch("app.mcp.local_tools.filesystem.APIClient")
async def test_retrieve_smb_file_unexpected_status(
    mock_api_client_class, filesystem_tool
):
    """Test handling of unexpected HTTP status codes."""
    mock_response = mock_stream_response(500)

    mock_stream_cm = AsyncMock()
    mock_stream_cm.__aenter__ = AsyncMock(return_value=mock_response)
    mock_stream_cm.__aexit__ = AsyncMock(return_value=None)

    mock_client = AsyncMock()
    mock_client.get_stream = MagicMock(return_value=mock_stream_cm)
    mock_client.__aenter__ = AsyncMock(return_value=mock_client)
    mock_client.__aexit__ = AsyncMock(return_value=None)

    mock_api_client_class.return_value = mock_client

    result = await filesystem_tool("conn123", "file.txt")

    assert result["success"] is False
    assert "Unexpected response" in str(result["error"]) or "Internal Server" in str(
        result["error"]
    )


@pytest.mark.asyncio
@patch("app.mcp.local_tools.filesystem.APIClient")
async def test_retrieve_smb_file_request_error(mock_api_client_class, filesystem_tool):
    """Test handling of request or network errors."""
    # Create a context manager mock that raises when entered
    mock_stream_cm = AsyncMock()
    mock_stream_cm.__aenter__.side_effect = Exception("network down")
    mock_stream_cm.__aexit__ = AsyncMock(return_value=None)

    mock_client = AsyncMock()
    mock_client.get_stream = MagicMock(return_value=mock_stream_cm)
    mock_client.__aenter__ = AsyncMock(return_value=mock_client)
    mock_client.__aexit__ = AsyncMock(return_value=None)

    mock_api_client_class.return_value = mock_client

    result = await filesystem_tool("conn123", "file.txt")

    assert result["success"] is False
    assert "network down" in str(result["error"])

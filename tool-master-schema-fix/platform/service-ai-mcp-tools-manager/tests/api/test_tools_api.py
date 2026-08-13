"""Tests for the Tools API endpoints."""

from datetime import datetime, timezone
from unittest.mock import AsyncMock, patch

import pytest
from fastapi import status

from app.managers.tools import ToolManager
from app.models.tools import (
    APIParams,
    ExportedTool,
    ExportedToolListResponse,
    Parameter,
    Tool,
    ToolCreateRequest,
    ToolListResponse,
    ToolMetadata,
)


@pytest.fixture
def sample_api_params():
    """Fixture for a sample APIParams object."""
    return APIParams(
        method=Parameter(
            name="method", type="string", value="POST", dynamic=False, required=True
        ),
        uri=Parameter(
            name="uri",
            type="string",
            value="/v1/summarize",
            dynamic=False,
            required=True,
        ),
        params={
            "q": Parameter(
                name="q", type="string", value="value", dynamic=False, required=True
            )
        },
        body={
            "text": Parameter(
                name="text", type="string", value="sample", dynamic=False, required=True
            )
        },
    )


@pytest.fixture
def sample_metadata():
    """Fixture for a sample ToolMetadata object."""
    return ToolMetadata(
        version="1.0.0",
        tags=["nlp"],
        enabled=True,
        created_at=datetime.now(timezone.utc),
        updated_at=datetime.now(timezone.utc),
    )


@pytest.fixture
def sample_tool(sample_api_params, sample_metadata):
    """Fixture for a sample Tool object."""
    return Tool(
        id="tool-abc",
        name="summarize_text",
        description="Summarizes text",
        type="api",
        connection_id="conn-123",
        params=sample_api_params,
        metadata=sample_metadata,
    )


@pytest.fixture
def sample_tool_create():
    """Fixture for a sample ToolCreateRequest using raw dict for params."""
    return ToolCreateRequest(
        name="summarize_text",
        description="Summarizes text",
        type="api",
        connection_id="conn-123",
        params={
            "method": {
                "name": "method",
                "type": "string",
                "value": "POST",
                "dynamic": False,
                "required": True,
            },
            "uri": {
                "name": "uri",
                "type": "string",
                "value": "/v1/summarize",
                "dynamic": False,
                "required": True,
            },
            "params": {
                "q": {
                    "name": "q",
                    "type": "string",
                    "value": "value",
                    "dynamic": False,
                    "required": True,
                }
            },
            "body": {
                "text": {
                    "name": "text",
                    "type": "string",
                    "value": "sample",
                    "dynamic": False,
                    "required": True,
                }
            },
        },
        metadata={"tags": ["nlp"]},
    )


@pytest.fixture
def sample_tool_update():
    """Fixture for a sample ToolCreateRequest update using raw dict for params."""
    return ToolCreateRequest(
        name="summarize_text",
        description="This has been updated from the original",
        type="api",
        connection_id="conn-123",
        params={
            "method": {
                "name": "method",
                "type": "string",
                "value": "POST",
                "dynamic": False,
                "required": True,
            },
            "uri": {
                "name": "uri",
                "type": "string",
                "value": "/v1/summarize",
                "dynamic": False,
                "required": True,
            },
            "params": {},
            "body": {
                "text": {
                    "name": "text",
                    "type": "string",
                    "value": "updated",
                    "dynamic": False,
                    "required": True,
                }
            },
        },
        metadata={"tags": ["nlp"]},
    )


@pytest.fixture
def sample_tool_list(sample_tool):
    """Fixture for a ToolListResponse containing one tool."""
    return ToolListResponse(tools=[sample_tool])


@patch.object(ToolManager, "create_tool", new_callable=AsyncMock)
def test_create_tool_success(
    mock_create_tool, test_client, sample_tool_create, sample_tool
):
    """Test successful creation of a tool."""
    mock_create_tool.return_value = sample_tool

    payload = sample_tool_create.model_dump(mode="json")
    payload["params"]["type"] = sample_tool_create.type  # Inject discriminator

    response = test_client.post("/api/v1/tools", json=payload)

    assert response.status_code == status.HTTP_200_OK
    assert response.json()["id"] == sample_tool.id
    mock_create_tool.assert_called_once()


@patch.object(ToolManager, "create_tool", new_callable=AsyncMock)
def test_create_tool_failure(mock_create_tool, test_client, sample_tool_create):
    """Test failure when creating a tool due to validation error."""
    mock_create_tool.side_effect = ValueError("Invalid tool data")

    payload = sample_tool_create.model_dump(mode="json")
    payload["params"]["type"] = sample_tool_create.type

    response = test_client.post("/api/v1/tools", json=payload)

    assert response.status_code == status.HTTP_422_UNPROCESSABLE_ENTITY
    assert "Invalid tool data" in response.json()["detail"]


@patch.object(ToolManager, "get_tool", new_callable=AsyncMock)
def test_get_tool_success(mock_get_tool, test_client, sample_tool):
    """Test successful retrieval of a tool by ID."""
    mock_get_tool.return_value = sample_tool

    response = test_client.get(f"/api/v1/tools/{sample_tool.id}")

    assert response.status_code == status.HTTP_200_OK
    assert response.json()["id"] == sample_tool.id


@patch.object(ToolManager, "get_tool", new_callable=AsyncMock)
def test_get_tool_failure(mock_get_tool, test_client):
    """Test retrieval of a non-existent tool returns 404."""
    mock_get_tool.side_effect = ValueError("Tool not found")

    response = test_client.get("/api/v1/tools/nonexistent")

    assert response.status_code == status.HTTP_404_NOT_FOUND
    assert "Tool not found" in response.json()["detail"]


@patch.object(ToolManager, "get_all_tools", new_callable=AsyncMock)
def test_get_all_tools_success(mock_get_all_tools, test_client, sample_tool_list):
    """Test successful listing of all tools."""
    mock_get_all_tools.return_value = sample_tool_list

    response = test_client.get("/api/v1/tools")

    assert response.status_code == status.HTTP_200_OK
    assert response.json()["tools"][0]["id"] == sample_tool_list.tools[0].id
    mock_get_all_tools.assert_called_once_with(10)


@patch.object(ToolManager, "update_tool", new_callable=AsyncMock)
def test_update_tool_success(
    mock_update_tool, test_client, sample_tool_update, sample_tool
):
    """Test successful update of a tool by ID."""
    mock_update_tool.return_value = sample_tool

    payload = sample_tool_update.model_dump(mode="json")
    payload["params"]["type"] = sample_tool_update.type

    response = test_client.put(
        f"/api/v1/tools/{sample_tool.id}",
        json=payload,
    )

    assert response.status_code == status.HTTP_200_OK
    assert response.json()["id"] == sample_tool.id
    mock_update_tool.assert_called_once_with(sample_tool.id, sample_tool_update)


@patch.object(ToolManager, "delete_tool", new_callable=AsyncMock)
def test_delete_tool_success(mock_delete_tool, test_client, sample_tool):
    """Test successful deletion of a tool."""
    response = test_client.delete(f"/api/v1/tools/{sample_tool.id}")

    assert response.status_code == status.HTTP_200_OK
    assert response.json()["status"] == "success"
    mock_delete_tool.assert_called_once_with(sample_tool.id)


@patch.object(ToolManager, "export_tools", new_callable=AsyncMock)
def test_export_tools_success(mock_export_tools, test_client, sample_tool):
    """Test successful export of tools."""
    exported_tool = ExportedTool(
        name=sample_tool.name,
        description=sample_tool.description,
        type=sample_tool.type,
        connection_id=sample_tool.connection_id,
        params=sample_tool.params,
    )
    mock_export_tools.return_value = ExportedToolListResponse(tools=[exported_tool])

    response = test_client.get("/api/v1/tools/export")

    assert response.status_code == status.HTTP_200_OK
    data = response.json()
    assert "tools" in data
    assert data["tools"][0]["name"] == sample_tool.name

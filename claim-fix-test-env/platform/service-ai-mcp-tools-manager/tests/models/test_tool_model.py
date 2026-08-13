"""Test cases for Tool model and related Pydantic classes."""

from datetime import datetime, timezone

import pytest
from pydantic import ValidationError

from app.models.tools import (
    APIParams,
    BaseToolMetadata,
    DatabaseParams,
    Parameter,
    Tool,
    ToolCreateRequest,
    ToolListResponse,
    ToolMetadata,
)


@pytest.fixture
def sample_api_params():
    """Return a valid APIParams object."""
    return APIParams(
        method=Parameter(
            name="method", type="string", value="GET", dynamic=False, required=True
        ),
        uri=Parameter(
            name="uri", type="string", value="/v1/test", dynamic=False, required=True
        ),
        params={
            "q": Parameter(
                name="q", type="string", value="value", dynamic=False, required=True
            )
        },
        body={},
    )


@pytest.fixture
def sample_db_params():
    """Return a valid DatabaseParams object."""
    return DatabaseParams(
        from_=Parameter(
            name="from", type="string", value="users", dynamic=False, required=True
        ),
        select=Parameter(
            name="select",
            type="array",
            value=["id", "name"],
            dynamic=False,
            required=True,
        ),
    )


@pytest.fixture
def sample_metadata():
    """Return a valid ToolMetadata object."""
    return ToolMetadata(
        version="2.1.0",
        tags=["nlp"],
        enabled=True,
        created_at=datetime.now(timezone.utc),
        updated_at=datetime.now(timezone.utc),
    )


def test_tool_model_api_construction(sample_api_params, sample_metadata):
    """Test Tool model construction for API tool."""
    tool = Tool(
        id="tool-001",
        name="fetch_data",
        description="Fetch data from API.",
        type="api",
        connection_id="conn-001",
        params=sample_api_params,
        metadata=sample_metadata,
    )
    assert tool.name == "fetch_data"
    assert tool.type == "api"
    assert tool.params.method.value == "GET"
    assert tool.params.uri.value == "/v1/test"
    assert tool.id == "tool-001"


def test_tool_model_database_construction(sample_db_params):
    """Test Tool model construction for database tool."""
    tool = Tool(
        id="tool-002",
        name="fetch_users",
        description="Query users from DB.",
        type="database",
        connection_id="conn-db-01",
        params=sample_db_params,
    )
    assert tool.type == "database"
    assert tool.params.from_.value == "users"
    assert "id" in tool.params.select.value
    assert tool.id == "tool-002"


def test_tool_create_request_valid():
    """Test ToolCreateRequest initialization with API tool from raw input."""
    raw_input = {
        "name": "translate_text",
        "description": "Translates text",
        "type": "api",
        "connection_id": "conn-xyz",
        "params": {
            "method": {
                "name": "method",
                "type": "string",
                "value": "GET",
                "dynamic": False,
                "required": True,
            },
            "uri": {
                "name": "uri",
                "type": "string",
                "value": "/v1/test",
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
            "body": {},
        },
    }

    req = ToolCreateRequest(**raw_input)
    assert req.name == "translate_text"
    assert req.type == "api"
    assert isinstance(req.params, APIParams)
    assert req.params.type == "api"
    assert isinstance(req.metadata, BaseToolMetadata)


def test_tool_list_response(sample_api_params):
    """Test ToolListResponse builds properly."""
    tool = Tool(
        id="tool-003",
        name="qa_tool",
        description="Answers questions",
        type="api",
        connection_id="conn-qa",
        params=sample_api_params,
    )
    response = ToolListResponse(tools=[tool])
    assert len(response.tools) == 1
    assert response.tools[0].name == "qa_tool"
    assert response.tools[0].id == "tool-003"


def test_tool_create_request_rejects_extra_fields():
    """Test that ToolCreateRequest rejects extra fields."""
    raw_input = {
        "name": "extra_tool",
        "description": "Tool with extras",
        "type": "api",
        "connection_id": "conn-abc",
        "params": {
            "method": {
                "name": "method",
                "type": "string",
                "value": "GET",
                "dynamic": False,
                "required": True,
            },
            "uri": {
                "name": "uri",
                "type": "string",
                "value": "/v1/test",
                "dynamic": False,
                "required": True,
            },
            "params": {},
            "body": {},
        },
        "extra_field": "unexpected",
    }

    with pytest.raises(ValidationError) as exc_info:
        ToolCreateRequest(**raw_input)

    assert "extra_field" in str(exc_info.value)


def test_tool_model_missing_required_fields():
    """Test Tool model raises validation errors when required fields are missing."""
    with pytest.raises(ValidationError):
        Tool(
            id="tool-missing",
            name="incomplete_tool",
            description="Missing params",
            type="api",
            connection_id="conn-missing",
            params=None,  # This is invalid
        )


def test_tool_model_type_mismatch_raises(sample_db_params):
    """Ensure a type mismatch between 'type' and params causes a validation error."""
    with pytest.raises(ValidationError):
        Tool(
            id="tool-type-mismatch",
            name="bad_tool",
            description="Type mismatch",
            type="api",  # Conflicts with 'database' params
            connection_id="conn-wrong",
            params=sample_db_params,
        )


def test_tool_model_dump_excludes_params_type(sample_api_params):
    """Test that model_dump() excludes the 'type' field from params in output."""
    tool = Tool(
        id="tool-100",
        name="type_exclusion_test",
        description="Test removal of params.type",
        type="api",
        connection_id="conn-type-test",
        params=sample_api_params,
    )

    dumped = tool.model_dump()

    assert (
        "type" not in dumped["params"]
    ), "params.type should be excluded from model_dump output"
    assert dumped["type"] == "api", "Top-level type should still be present"
    assert dumped["params"]["method"]["value"] == "GET"


def test_tool_model_rejects_empty_fields(sample_api_params):
    """Test Tool model raises an error when required string fields are empty."""
    with pytest.raises(ValidationError) as exc_info:
        Tool(
            id="tool-empty-fields",
            name="",
            description="",
            type="api",
            connection_id="",
            params=sample_api_params,
        )

    errors = str(exc_info.value)
    assert "String should have at least 1 character" in errors
    assert "name" in errors
    assert "description" in errors
    assert "connection_id" in errors


def test_tool_create_request_rejects_empty_fields():
    """Test ToolCreateRequest raises an error when required string fields are empty."""
    raw_input = {
        "name": "",
        "description": "",
        "type": "api",
        "connection_id": "",
        "params": {
            "method": {
                "name": "method",
                "type": "string",
                "value": "GET",
                "dynamic": False,
                "required": True,
            },
            "uri": {
                "name": "uri",
                "type": "string",
                "value": "/v1/test",
                "dynamic": False,
                "required": True,
            },
            "params": {},
            "body": {},
        },
    }

    with pytest.raises(ValidationError) as exc_info:
        ToolCreateRequest(**raw_input)

    errors = str(exc_info.value)
    assert "String should have at least 1 character" in errors
    assert "name" in errors
    assert "description" in errors
    assert "connection_id" in errors

"""Shared fixtures for MCP tool builder and registrar tests."""

import pytest


@pytest.fixture
def sample_api_tool():
    """Fixture for a sample API tool definition."""
    return {
        "name": "api_tool",
        "description": "An API-based tool",
        "type": "api",
        "connection_id": "conn-api",
        "params": {
            "uri": {
                "name": "uri",
                "type": "string",
                "value": "/v1/summarize",
                "dynamic": False,
                "required": True,
                "description": "Endpoint path",
            },
            "method": {
                "name": "method",
                "type": "string",
                "value": "POST",
                "dynamic": False,
                "required": True,
                "description": "HTTP method",
            },
            "params": {},
            "body": {
                "text": {
                    "name": "text",
                    "type": "string",
                    "value": None,
                    "dynamic": True,
                    "required": True,
                    "description": "Text to summarize",
                }
            },
        },
    }


@pytest.fixture
def sample_db_tool():
    """Fixture for a sample database tool definition."""
    return {
        "name": "db_tool",
        "description": "A DB-based tool",
        "type": "database",
        "connection_id": "conn-db",
        "params": {
            "from": {
                "name": "from",
                "type": "string",
                "value": "users",
                "dynamic": False,
                "required": True,
                "description": "Main table",
            },
            "select": {
                "name": "select",
                "type": "array",
                "value": ["id", "email"],
                "dynamic": False,
                "required": True,
                "description": "Fields to select",
            },
            "where": {
                "value": {
                    "field": {
                        "name": "field",
                        "type": "string",
                        "value": "status",
                        "dynamic": False,
                        "required": True,
                        "description": "Field to filter on",
                    },
                    "condition": {
                        "name": "condition",
                        "type": "string",
                        "value": "equals",
                        "dynamic": False,
                        "required": True,
                        "description": "Comparison operator",
                    },
                    "value": {
                        "name": "value",
                        "type": "string",
                        "value": "active",
                        "dynamic": False,
                        "required": True,
                        "description": "Comparison value",
                    },
                }
            },
            "limit": {
                "name": "limit",
                "type": "integer",
                "value": 100,
                "dynamic": False,
                "required": False,
                "description": "Limit results",
            },
        },
    }

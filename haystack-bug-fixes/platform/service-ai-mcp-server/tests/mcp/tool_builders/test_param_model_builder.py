"""Test cases for the ParamModelBuilder utility."""

import pytest

from app.mcp.tool_builders.base import ParamModelBuilder


def test_build_from_dynamic_body_params():
    """Test model and static extraction from dynamic API body params."""
    body_params = {
        "text": {
            "name": "text",
            "type": "string",
            "value": None,
            "dynamic": True,
            "required": True,
            "description": "Text to summarize",
        }
    }

    builder = ParamModelBuilder()
    model, static_values = builder.build(body_params)

    assert "text" in model.model_fields
    assert model.model_fields["text"].is_required
    assert static_values == {}


def test_build_with_mixed_static_and_dynamic():
    """Test that mixed param values are separated correctly."""
    params = {
        "a": {"name": "a", "type": "string", "value": "static", "dynamic": False},
        "b": {
            "name": "b",
            "type": "integer",
            "value": None,
            "dynamic": True,
            "required": True,
        },
    }

    builder = ParamModelBuilder()
    model, statics = builder.build(params)

    assert "b" in model.model_fields
    assert "a" not in model.model_fields
    assert statics == {"a": "static"}


def test_build_nested_where_clause():
    """Test nested 'where' clause is handled and statics extracted."""
    where_param = {
        "where": {
            "value": {
                "field": {
                    "name": "field",
                    "type": "string",
                    "value": None,
                    "dynamic": True,
                    "required": True,
                },
                "condition": {
                    "name": "condition",
                    "type": "string",
                    "value": "eq",
                    "dynamic": False,
                },
                "value": {
                    "name": "value",
                    "type": "string",
                    "value": "abc",
                    "dynamic": False,
                },
            }
        }
    }

    builder = ParamModelBuilder()
    model, statics = builder.build(where_param)

    assert "where" in model.model_fields

    # Navigate statics at correct depth
    assert statics["where"]["value"]["condition"] == "eq"
    assert statics["where"]["value"]["value"] == "abc"


def test_invalid_param_entries_are_ignored():
    """Ensure that malformed or non-dict entries are skipped."""
    malformed = {
        "valid": {"name": "valid", "type": "string", "value": None, "dynamic": True},
        "invalid": None,
        "also_invalid": "just_a_string",
    }

    builder = ParamModelBuilder()
    model, statics = builder.build(malformed)

    assert "valid" in model.model_fields
    assert "invalid" not in model.model_fields
    assert "also_invalid" not in model.model_fields


@pytest.mark.parametrize(
    "json_type, expected_type",
    [
        ("string", str),
        ("number", float),
        ("integer", int),
        ("boolean", bool),
        ("object", dict),
        ("array", list),
        ("nonsense", str),  # fallback
    ],
)
def test_infer_type(json_type, expected_type):
    """Test JSON Schema type inference."""
    builder = ParamModelBuilder()
    assert builder._infer_type(json_type) is expected_type


def test_nested_dynamic_param_emits_model_field():
    """Ensure nested dynamic parameters are included in the model."""
    nested = {
        "where": {
            "value": {
                "filter": {
                    "name": "filter",
                    "type": "string",
                    "value": None,
                    "dynamic": True,
                    "required": True,
                }
            }
        }
    }

    builder = ParamModelBuilder()
    model, statics = builder.build(nested)

    assert "where" in model.model_fields
    where_model = model.model_fields["where"].annotation
    assert "value" in where_model.model_fields

    value_model = where_model.model_fields["value"].annotation
    assert "filter" in value_model.model_fields
    assert "filter" not in statics.get("where", {}).get("value", {})


def test_dynamic_field_with_default_value():
    """Test that dynamic fields can have default values."""
    params = {
        "limit": {
            "name": "limit",
            "type": "integer",
            "value": 100,
            "dynamic": True,
            "required": False,
            "description": "Optional limit",
        }
    }

    builder = ParamModelBuilder()
    model, _ = builder.build(params)

    assert model.model_fields["limit"].default == 100


def test_field_description_is_set():
    """Test that field descriptions are correctly set in the model."""
    params = {
        "desc": {
            "name": "desc",
            "type": "string",
            "value": None,
            "dynamic": True,
            "required": True,
            "description": "This is a test description.",
        }
    }

    builder = ParamModelBuilder()
    model, _ = builder.build(params)

    assert model.model_fields["desc"].description == "This is a test description."


def test_empty_param_dict_returns_empty_model():
    """Test that an empty parameter dictionary returns an empty model."""
    builder = ParamModelBuilder()
    model, statics = builder.build({})

    assert model.model_fields == {}
    assert statics == {}


def test_nested_value_none_does_not_crash():
    """Test that a nested value of None does not crash the builder."""
    builder = ParamModelBuilder()
    params = {"where": {"value": None}}  # invalid nested value
    model, statics = builder.build(params)
    assert model.model_fields == {}
    assert statics == {}

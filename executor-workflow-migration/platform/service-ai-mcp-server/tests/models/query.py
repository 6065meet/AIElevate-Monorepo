"""Test suite for query models in FastMCP server."""

import pytest
from pydantic import ValidationError

from app.models.query import (
    DatabaseFlexibleWhere,
    DatabaseWhereClause,
    FieldSearchRequest,
    Parameter,
)


def test_parameter_valid():
    """Test valid Parameter creation."""
    param = Parameter(type="string", value="hello")
    assert param.type == "string"
    assert param.value == "hello"


def test_parameter_optional_value():
    """Test Parameter with optional value."""
    param = Parameter(type="boolean")
    assert param.value is None


def test_parameter_invalid_type():
    """Test Parameter with invalid type raises error."""
    with pytest.raises(ValidationError):
        Parameter(type="not_a_type", value="something")


def test_where_clause_valid():
    """Test valid DatabaseWhereClause creation."""
    where = DatabaseWhereClause(
        field="age",
        condition="gt",
        value=Parameter(type="integer", value=30),
    )
    assert where.field == "age"
    assert where.condition == "gt"
    assert where.value.type == "integer"
    assert where.value.value == 30


def test_where_clause_missing_field():
    """Test missing field in DatabaseWhereClause raises error."""
    with pytest.raises(ValidationError):
        DatabaseWhereClause(
            condition="equals",
            value=Parameter(type="string", value="admin"),
        )


def test_parameter_accepts_array_and_object():
    """Test Parameter accepts array and object types."""
    arr = Parameter(type="array", value=[1, 2, 3])
    obj = Parameter(type="object", value={"k": "v"})
    assert arr.type == "array" and arr.value == [1, 2, 3]
    assert obj.type == "object" and obj.value == {"k": "v"}


def test_where_clause_value_can_be_plain_types():
    """Test DatabaseWhereClause value accepts plain types."""
    # value as int
    w1 = DatabaseWhereClause(field="age", condition="gte", value=21)
    # value as str
    w2 = DatabaseWhereClause(field="role", condition="equals", value="admin")
    # value as bool
    w3 = DatabaseWhereClause(field="is_active", condition="equals", value=True)
    # value as None (for e.g., IS NULL at higher layer)
    w4 = DatabaseWhereClause(field="deleted_at", condition="is_null", value=None)

    assert w1.value == 21
    assert w2.value == "admin"
    assert w3.value is True
    assert w4.value is None


def test_where_clause_missing_condition():
    """Test missing condition in DatabaseWhereClause raises error."""
    with pytest.raises(ValidationError):
        DatabaseWhereClause(field="age", value=30)  # no 'condition'


def test_flexible_where_accepts_single_dict():
    """Test DatabaseFlexibleWhere accepts single dict."""
    expr = {"field": "status", "condition": "equals", "value": "active"}
    fw = DatabaseFlexibleWhere(expression=expr)
    assert fw.expression == expr


def test_flexible_where_accepts_list_of_dicts():
    """Test DatabaseFlexibleWhere accepts list of dicts."""
    expr = [
        {"field": "role", "condition": "in", "value": ["admin", "staff"]},
        {"field": "status", "condition": "not_equals", "value": "disabled"},
    ]
    fw = DatabaseFlexibleWhere(expression=expr)
    assert fw.expression == expr


def test_flexible_where_nested_groups():
    """Test DatabaseFlexibleWhere accepts nested groups."""
    expr = {
        "and": [
            {"field": "country", "condition": "equals", "value": "US"},
            {
                "or": [
                    {"field": "age", "condition": "gte", "value": 21},
                    {"field": "is_admin", "condition": "equals", "value": True},
                ]
            },
        ]
    }
    fw = DatabaseFlexibleWhere(expression=expr)
    assert fw.expression == expr


def test_field_search_request_defaults_and_alias_dump():
    """Test FieldSearchRequest defaults and alias dump."""
    req = FieldSearchRequest(
        path="name.keyword",
        value="Alice",
        # operator omitted -> default "term"
        # fuzziness omitted -> None (should be excluded on dump)
        # case_insensitive default True
        # size default 20
        # from_ default 0 (alias 'from')
    )
    assert req.operator == "term"
    assert req.case_insensitive is True
    assert req.size == 20
    assert req.from_ == 0

    dumped = req.model_dump(by_alias=True, exclude_none=True)
    # alias should be "from", not "from_"
    assert "from" in dumped and "from_" not in dumped
    assert dumped["path"] == "name.keyword"
    assert dumped["operator"] == "term"
    assert dumped["value"] == "Alice"
    # fuzziness is None -> excluded
    assert "fuzziness" not in dumped


def test_field_search_request_invalid_operator():
    """Test invalid operator in FieldSearchRequest raises error."""
    with pytest.raises(ValidationError):
        FieldSearchRequest(path="name.keyword", operator="wildcard", value="Alice")


def test_field_search_request_negative_size_or_from():
    """Test negative size or from_ in FieldSearchRequest raises error."""
    with pytest.raises(ValidationError):
        FieldSearchRequest(path="p", operator="term", value="x", size=-1)
    with pytest.raises(ValidationError):
        FieldSearchRequest(path="p", operator="term", value="x", from_=-5)

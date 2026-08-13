"""Tests for filtering utilities."""

from unittest.mock import MagicMock

import pytest

from app.utils.filtering import (
    FilterOperator,
    build_filter_clause,
    parse_filter_param,
)


def test_parse_filter_param_defaults_to_equality():
    """A value without operator prefix defaults to equality."""
    operator, value = parse_filter_param("active")

    assert operator == FilterOperator.EQ
    assert value == "active"


def test_parse_filter_param_explicit_equality():
    """An explicit eq operator is parsed correctly."""
    operator, value = parse_filter_param("eq:active")

    assert operator == FilterOperator.EQ
    assert value == "active"


@pytest.mark.parametrize(
    ("raw", "expected_operator", "expected_value"),
    [
        ("ne:active", FilterOperator.NE, "active"),
        ("gt:100", FilterOperator.GT, "100"),
        ("gte:100", FilterOperator.GTE, "100"),
        ("lt:100", FilterOperator.LT, "100"),
        ("lte:100", FilterOperator.LTE, "100"),
        ("contains:foo", FilterOperator.CONTAINS, "foo"),
    ],
)
def test_parse_filter_param_operators(raw, expected_operator, expected_value):
    """Each supported operator prefix is parsed into the correct operator."""
    operator, value = parse_filter_param(raw)

    assert operator == expected_operator
    assert value == expected_value


def test_parse_filter_param_in_operator():
    """The in operator is parsed into a list of trimmed values."""
    operator, value = parse_filter_param("in:val1,val2,val3")

    assert operator == FilterOperator.IN
    assert value == ["val1", "val2", "val3"]


def test_parse_filter_param_invalid_operator_defaults_to_equality():
    """An unknown operator prefix defaults to equality with the raw value."""
    operator, value = parse_filter_param("unknown:active")

    assert operator == FilterOperator.EQ
    assert value == "unknown:active"


def test_build_filter_clause_for_unknown_field():
    """build_filter_clause returns None when the model lacks the field."""
    class FakeModel:
        pass

    assert build_filter_clause(FakeModel, "field", "value") is None


@pytest.mark.parametrize(
    ("value", "expected_method"),
    [
        ("eq:1", "__eq__"),
        ("ne:1", "__ne__"),
        ("gt:1", "__gt__"),
        ("gte:1", "__ge__"),
        ("lt:1", "__lt__"),
        ("lte:1", "__le__"),
    ],
)
def test_build_filter_clause_comparison_operators(value, expected_method):
    """Comparison operators build the expected SQLAlchemy clause."""
    column = MagicMock()
    column.__eq__ = MagicMock(return_value="eq_clause")
    column.__ne__ = MagicMock(return_value="ne_clause")
    column.__gt__ = MagicMock(return_value="gt_clause")
    column.__ge__ = MagicMock(return_value="gte_clause")
    column.__lt__ = MagicMock(return_value="lt_clause")
    column.__le__ = MagicMock(return_value="lte_clause")
    model = MagicMock()
    model.field = column

    result = build_filter_clause(model, "field", value)

    getattr(column, expected_method).assert_called_once()
    assert result is not None


def test_build_filter_clause_contains():
    """The contains operator uses a case-insensitive ilike clause."""
    column = MagicMock()
    column.ilike = MagicMock(return_value="contains_clause")
    model = MagicMock()
    model.field = column

    result = build_filter_clause(model, "field", "contains:foo")

    column.ilike.assert_called_once_with("%foo%")
    assert result == "contains_clause"


def test_build_filter_clause_in():
    """The in operator builds an IN clause with a list of values."""
    column = MagicMock()
    column.in_ = MagicMock(return_value="in_clause")
    model = MagicMock()
    model.field = column

    result = build_filter_clause(model, "field", "in:a,b,c")

    column.in_.assert_called_once_with(["a", "b", "c"])
    assert result == "in_clause"

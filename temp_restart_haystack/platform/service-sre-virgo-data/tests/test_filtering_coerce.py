"""Tests for _coerce_value and additional filtering coverage."""

from datetime import date, datetime
from unittest.mock import MagicMock

import pytest
from sqlalchemy import Boolean, Column, Date, DateTime, Float, Integer, Numeric, String
from sqlalchemy.orm import DeclarativeBase

from app.utils.filtering import _coerce_value, build_filter_clause


class Base(DeclarativeBase):
    """Declarative base for test models."""


class TypedModel(Base):
    """Model with typed columns for coercion tests."""

    __tablename__ = "typed_model_coerce"

    id = Column(Integer, primary_key=True)
    name = Column(String)
    count = Column(Integer)
    score = Column(Float)
    price = Column(Numeric)
    active = Column(Boolean)
    created_on = Column(Date)
    created_at = Column(DateTime)


class TestCoerceValue:
    """Tests for _coerce_value function."""

    def test_coerce_datetime_valid(self):
        """Converts ISO string to datetime for DateTime columns."""
        col = TypedModel.created_at
        result = _coerce_value(col, "2024-01-15T10:30:00")
        assert isinstance(result, datetime)
        assert result.year == 2024

    def test_coerce_datetime_invalid_returns_original(self):
        """Returns original value when datetime string is invalid."""
        col = TypedModel.created_at
        result = _coerce_value(col, "not-a-date")
        assert result == "not-a-date"

    def test_coerce_date_valid(self):
        """Converts ISO string to date for Date columns."""
        col = TypedModel.created_on
        result = _coerce_value(col, "2024-01-15")
        assert isinstance(result, date)
        assert result.year == 2024

    def test_coerce_date_invalid_returns_original(self):
        """Returns original value when date string is invalid."""
        col = TypedModel.created_on
        result = _coerce_value(col, "not-a-date")
        assert result == "not-a-date"

    def test_coerce_integer_valid(self):
        """Converts string to int for Integer columns."""
        col = TypedModel.count
        result = _coerce_value(col, "42")
        assert result == 42
        assert isinstance(result, int)

    def test_coerce_integer_invalid_returns_original(self):
        """Returns original value when integer string is invalid."""
        col = TypedModel.count
        result = _coerce_value(col, "not-a-number")
        assert result == "not-a-number"

    def test_coerce_float_valid(self):
        """Converts string to float for Float columns."""
        col = TypedModel.score
        result = _coerce_value(col, "3.14")
        assert result == pytest.approx(3.14)
        assert isinstance(result, float)

    def test_coerce_float_invalid_returns_original(self):
        """Returns original value when float string is invalid."""
        col = TypedModel.score
        result = _coerce_value(col, "not-a-float")
        assert result == "not-a-float"

    def test_coerce_numeric_valid(self):
        """Converts string to float for Numeric columns."""
        col = TypedModel.price
        result = _coerce_value(col, "99.99")
        assert result == pytest.approx(99.99)

    def test_coerce_boolean_true_variants(self):
        """Converts truthy strings to True for Boolean columns."""
        col = TypedModel.active
        for truthy in ("true", "1", "yes", "TRUE", "YES"):
            result = _coerce_value(col, truthy)
            assert result is True, f"Expected True for {truthy!r}"

    def test_coerce_boolean_false_variants(self):
        """Converts non-truthy strings to False for Boolean columns."""
        col = TypedModel.active
        for falsy in ("false", "0", "no", "False"):
            result = _coerce_value(col, falsy)
            assert result is False, f"Expected False for {falsy!r}"

    def test_coerce_boolean_already_bool(self):
        """Returns bool unchanged if already a bool."""
        col = TypedModel.active
        assert _coerce_value(col, True) is True
        assert _coerce_value(col, False) is False

    def test_coerce_string_returns_unchanged(self):
        """String columns return the value unchanged."""
        col = TypedModel.name
        result = _coerce_value(col, "hello")
        assert result == "hello"

    def test_coerce_no_type_attribute(self):
        """Handles columns without a .type attribute gracefully."""
        col = MagicMock(spec=[])  # No 'type' attribute
        result = _coerce_value(col, "value")
        assert result == "value"


class TestBuildFilterClauseWithTypes:
    """Integration tests for build_filter_clause with typed columns."""

    def test_filter_integer_eq(self):
        """Builds equality filter for integer column with type coercion."""
        clause = build_filter_clause(TypedModel, "count", "eq:5")
        assert clause is not None

    def test_filter_datetime_gte(self):
        """Builds >= filter for datetime column."""
        clause = build_filter_clause(
            TypedModel, "created_at", "gte:2024-01-01T00:00:00"
        )
        assert clause is not None

    def test_filter_date_lt(self):
        """Builds < filter for date column."""
        clause = build_filter_clause(TypedModel, "created_on", "lt:2024-12-31")
        assert clause is not None

    def test_filter_boolean_eq(self):
        """Builds equality filter for boolean column."""
        clause = build_filter_clause(TypedModel, "active", "eq:true")
        assert clause is not None

    def test_filter_in_with_integer_coercion(self):
        """IN filter coerces list values for integer column."""
        clause = build_filter_clause(TypedModel, "count", "in:1,2,3")
        assert clause is not None

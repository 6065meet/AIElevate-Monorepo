"""Tests for filtering and sorting functionality."""

from unittest.mock import MagicMock

from app.utils.filtering import FilterOperator, build_filter_clause, parse_filter_param


class TestFilterParsing:
    """Test filter parameter parsing."""

    def test_parse_filter_default_eq(self):
        """Test default equality operator when no prefix."""
        operator, value = parse_filter_param("active")
        assert operator == FilterOperator.EQ
        assert value == "active"

    def test_parse_filter_explicit_eq(self):
        """Test explicit equality operator."""
        operator, value = parse_filter_param("eq:active")
        assert operator == FilterOperator.EQ
        assert value == "active"

    def test_parse_filter_ne(self):
        """Test not equal operator."""
        operator, value = parse_filter_param("ne:inactive")
        assert operator == FilterOperator.NE
        assert value == "inactive"

    def test_parse_filter_gt(self):
        """Test greater than operator."""
        operator, value = parse_filter_param("gt:100")
        assert operator == FilterOperator.GT
        assert value == "100"

    def test_parse_filter_contains(self):
        """Test contains operator."""
        operator, value = parse_filter_param("contains:john")
        assert operator == FilterOperator.CONTAINS
        assert value == "john"

    def test_parse_filter_in_operator(self):
        """Test IN operator with list."""
        operator, value = parse_filter_param("in:val1,val2,val3")
        assert operator == FilterOperator.IN
        assert value == ["val1", "val2", "val3"]

    def test_parse_filter_invalid_operator(self):
        """Test invalid operator defaults to equality."""
        operator, value = parse_filter_param("invalid:value")
        assert operator == FilterOperator.EQ
        assert value == "invalid:value"


class TestBuildFilterClause:
    """Test building SQLAlchemy filter clauses."""

    def test_build_filter_eq(self):
        """Test equality filter."""
        # Create a mock model with a status attribute
        mock_model = MagicMock()
        mock_column = MagicMock()
        mock_model.status = mock_column

        clause = build_filter_clause(mock_model, "status", "eq:active")
        
        assert clause is not None
        # Verify the equality operator was called
        mock_column.__eq__.assert_called_once_with("active")

    def test_build_filter_contains(self):
        """Test contains filter."""
        mock_model = MagicMock()
        mock_column = MagicMock()
        mock_model.name = mock_column

        clause = build_filter_clause(mock_model, "name", "contains:john")
        
        assert clause is not None
        # Verify ilike was called
        mock_column.ilike.assert_called_once_with("%john%")

    def test_build_filter_invalid_field(self):
        """Test filter with non-existent field returns None."""
        mock_model = MagicMock(spec=[])
        
        clause = build_filter_clause(mock_model, "nonexistent", "value")
        
        assert clause is None


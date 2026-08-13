"""Additional tests for filtering utils to improve coverage."""

from sqlalchemy import Column, Integer, String
from sqlalchemy.dialects.postgresql import UUID

from app.core.database import Base
from app.utils.filtering import FilterOperator, build_filter_clause, parse_filter_param


class SampleModel(Base):
    """Sample model for testing."""

    __tablename__ = "sample"
    
    id = Column(UUID(as_uuid=True), primary_key=True)
    name = Column(String)
    count = Column(Integer)


def test_parse_filter_gte_operator():
    """Test parsing greater than or equal operator."""
    op, value = parse_filter_param("gte:10")
    assert op == FilterOperator.GTE
    assert value == "10"


def test_parse_filter_lte_operator():
    """Test parsing less than or equal operator."""
    op, value = parse_filter_param("lte:100")
    assert op == FilterOperator.LTE
    assert value == "100"


def test_parse_filter_lt_operator():
    """Test parsing less than operator."""
    op, value = parse_filter_param("lt:50")
    assert op == FilterOperator.LT
    assert value == "50"


def test_build_filter_gte():
    """Test building >= filter clause."""
    clause = build_filter_clause(SampleModel, "count", "gte:10")
    assert clause is not None


def test_build_filter_lte():
    """Test building <= filter clause."""
    clause = build_filter_clause(SampleModel, "count", "lte:100")
    assert clause is not None


def test_build_filter_lt():
    """Test building < filter clause."""
    clause = build_filter_clause(SampleModel, "count", "lt:50")
    assert clause is not None


def test_build_filter_gt():
    """Test building > filter clause."""
    clause = build_filter_clause(SampleModel, "count", "gt:20")
    assert clause is not None


def test_build_filter_ne():
    """Test building != filter clause."""
    clause = build_filter_clause(SampleModel, "name", "ne:test")
    assert clause is not None


def test_build_filter_in_operator():
    """Test building IN filter clause."""
    clause = build_filter_clause(SampleModel, "name", "in:val1,val2,val3")
    assert clause is not None

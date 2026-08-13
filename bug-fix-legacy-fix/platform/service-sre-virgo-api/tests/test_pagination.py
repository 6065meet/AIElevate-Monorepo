"""Tests for pagination utilities."""

import pytest
from pydantic import ValidationError

from app.utils.pagination import PaginationParams


def test_pagination_params_defaults():
    """Test pagination parameters with default values."""
    params = PaginationParams()
    
    assert params.page == 1
    assert params.page_size == 50


def test_pagination_params_custom_values():
    """Test pagination parameters with custom values."""
    params = PaginationParams(page=5, page_size=25)
    
    assert params.page == 5
    assert params.page_size == 25


def test_pagination_params_page_minimum():
    """Test that page number cannot be less than 1."""
    with pytest.raises(ValidationError) as exc_info:
        PaginationParams(page=0)
    
    errors = exc_info.value.errors()
    assert any(error["loc"] == ("page",) for error in errors)


def test_pagination_params_page_size_minimum():
    """Test that page_size cannot be less than 1."""
    with pytest.raises(ValidationError) as exc_info:
        PaginationParams(page_size=0)
    
    errors = exc_info.value.errors()
    assert any(error["loc"] == ("page_size",) for error in errors)


def test_pagination_params_page_size_maximum():
    """Test that page_size cannot be more than 100."""
    with pytest.raises(ValidationError) as exc_info:
        PaginationParams(page_size=101)
    
    errors = exc_info.value.errors()
    assert any(error["loc"] == ("page_size",) for error in errors)


def test_pagination_params_page_size_at_maximum():
    """Test that page_size can be exactly 100."""
    params = PaginationParams(page_size=100)
    assert params.page_size == 100


def test_pagination_params_page_size_at_minimum():
    """Test that page_size can be exactly 1."""
    params = PaginationParams(page_size=1)
    assert params.page_size == 1


def test_pagination_params_negative_page():
    """Test that negative page numbers are rejected."""
    with pytest.raises(ValidationError):
        PaginationParams(page=-1)


def test_pagination_params_negative_page_size():
    """Test that negative page sizes are rejected."""
    with pytest.raises(ValidationError):
        PaginationParams(page_size=-10)


def test_pagination_params_large_page():
    """Test pagination with a large page number."""
    params = PaginationParams(page=1000)
    assert params.page == 1000


def test_pagination_params_model_dict():
    """Test converting pagination params to dictionary."""
    params = PaginationParams(page=3, page_size=20)
    params_dict = params.model_dump()
    
    assert params_dict == {"page": 3, "page_size": 20}


def test_pagination_params_model_json():
    """Test serializing pagination params to JSON."""
    params = PaginationParams(page=2, page_size=30)
    json_str = params.model_dump_json()
    
    assert '"page":2' in json_str or '"page": 2' in json_str
    assert '"page_size":30' in json_str or '"page_size": 30' in json_str

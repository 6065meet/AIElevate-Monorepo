"""Tests for pagination utilities."""

import pytest
from pydantic import BaseModel

from app.utils.pagination import PaginatedResponse, PaginationParams


class MockItem(BaseModel):
    """Test model for pagination."""

    id: int
    name: str


def test_pagination_params_defaults():
    """Test default pagination parameters."""
    params = PaginationParams()
    assert params.page == 1
    assert params.page_size == 50
    assert params.skip == 0
    assert params.limit == 50


def test_pagination_params_custom():
    """Test custom pagination parameters."""
    params = PaginationParams(page=3, page_size=20)
    assert params.page == 3
    assert params.page_size == 20
    assert params.skip == 40  # (3-1) * 20
    assert params.limit == 20


def test_pagination_params_skip_calculation():
    """Test skip calculation for different pages."""
    params1 = PaginationParams(page=1, page_size=10)
    assert params1.skip == 0

    params2 = PaginationParams(page=5, page_size=25)
    assert params2.skip == 100  # (5-1) * 25


def test_paginated_response_create():
    """Test creating paginated response."""
    items = [MockItem(id=1, name="Item 1"), MockItem(id=2, name="Item 2")]
    response = PaginatedResponse.create(items=items, total=100, page=1, page_size=10)

    assert response.items == items
    assert response.total == 100
    assert response.page == 1
    assert response.page_size == 10
    assert response.total_pages == 10  # 100 / 10


def test_paginated_response_total_pages_calculation():
    """Test total pages calculation with remainder."""
    items = []
    response = PaginatedResponse.create(items=items, total=95, page=1, page_size=10)
    assert response.total_pages == 10  # ceil(95 / 10)

    response2 = PaginatedResponse.create(items=items, total=100, page=1, page_size=10)
    assert response2.total_pages == 10  # exact division

    response3 = PaginatedResponse.create(items=items, total=101, page=1, page_size=10)
    assert response3.total_pages == 11  # ceil(101 / 10)


def test_paginated_response_zero_page_size():
    """Test paginated response with zero page size."""
    items = []
    response = PaginatedResponse.create(items=items, total=100, page=1, page_size=0)
    assert response.total_pages == 0


def test_paginated_response_zero_total():
    """Test paginated response with zero total items."""
    items = []
    response = PaginatedResponse.create(items=items, total=0, page=1, page_size=10)
    assert response.total == 0
    assert response.total_pages == 0


def test_pagination_params_validation():
    """Test pagination parameter validation."""
    # Valid params
    valid_params = PaginationParams(page=1, page_size=50)
    assert valid_params.page == 1

    # Page cannot be less than 1
    with pytest.raises(ValueError):  # Pydantic validation error
        PaginationParams(page=0)

    # Page size cannot exceed 1000
    with pytest.raises(ValueError):  # Pydantic validation error
        PaginationParams(page_size=1001)

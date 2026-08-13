"""Tests for IndexResponse and MappingResponse models."""

import pytest
from pydantic import ValidationError

from app.models.index import IndexResponse, MappingResponse


def test_index_response_valid():
    """Test that IndexResponse accepts a list of indices."""
    m = IndexResponse(indices=["index1", "index2"])
    assert m.indices == ["index1", "index2"]


def test_index_response_invalid_type():
    """Test that IndexResponse raises ValidationError for non-list input."""
    with pytest.raises(ValidationError):
        IndexResponse(indices="not-a-list")


def test_mapping_response_valid():
    """Test that MappingResponse accepts a valid mapping dictionary."""
    mapping_data = {"properties": {"field1": {"type": "text"}}}
    m = MappingResponse(mapping=mapping_data)
    assert m.mapping == mapping_data


def test_mapping_response_invalid_type():
    """Test that MappingResponse raises ValidationError for non-dict input."""
    with pytest.raises(ValidationError):
        MappingResponse(mapping="not-a-dict")

"""Unit tests for the get_db_helper function in the helpers module."""

import pytest

from app.providers.sql import SQLConnectionProvider
from app.providers.utils import get_data_connector


def test_get_data_connector_supported_types():
    """Test that get_data_connector returns the helper classes for supported types."""
    assert get_data_connector("postgres") == SQLConnectionProvider
    assert get_data_connector("mysql") == SQLConnectionProvider
    assert get_data_connector("sql") == SQLConnectionProvider
    assert get_data_connector("mariadb") == SQLConnectionProvider


def test_get_data_connector_unsupported_type():
    """Test that get_data_connector raises NotImplementedError for unsupported types."""
    with pytest.raises(NotImplementedError):
        get_data_connector("oracle")

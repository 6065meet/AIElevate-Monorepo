"""Test for BaseConnectionProvider class."""

import pytest

from app.providers.base import BaseConnectionProvider


def test_base_database_helper_is_abstract():
    """Test that BaseConnectionProvider cannot be instantiated directly."""
    with pytest.raises(TypeError):
        BaseConnectionProvider(config={})

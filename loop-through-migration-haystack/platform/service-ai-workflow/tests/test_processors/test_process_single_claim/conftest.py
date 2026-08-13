"""Shared pytest fixtures for process_single_claim tests."""

from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest


@pytest.fixture
def llm_mock():
    """Return an async LLM generator mock with run_async."""
    m = SimpleNamespace()
    m.run_async = AsyncMock()
    return m

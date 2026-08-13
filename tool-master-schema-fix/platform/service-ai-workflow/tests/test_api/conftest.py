"""Shared fixtures for API endpoint tests."""

import pytest

from app.core.dependencies import require_data_service_ready
from app.main import app


@pytest.fixture(autouse=True)
def override_data_service_ready():
    """Bypass the data-service readiness guard for all API tests.

    Tests exercise endpoint logic in isolation; the readiness check is covered
    separately in tests/test_core/test_dependencies.py.
    """
    app.dependency_overrides[require_data_service_ready] = lambda: None
    yield
    app.dependency_overrides.pop(require_data_service_ready, None)

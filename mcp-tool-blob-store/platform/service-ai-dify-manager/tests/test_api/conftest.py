"""Configuration for API tests.

This module provides fixtures and configuration specific to API endpoint testing.
"""

import pytest


@pytest.fixture(autouse=True)
def setup_bootstrap_complete():
    """Ensure bootstrap is marked as complete for all API tests."""
    from app.main import bootstrap_complete

    # Mark bootstrap as complete for API tests
    bootstrap_complete.set()

    yield

    # Clean up after test (though this may not be necessary)
    # We don't clear it here as other tests might depend on it

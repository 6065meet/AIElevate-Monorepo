"""Pytest configuration and fixtures."""


import pytest
from httpx import ASGITransport, AsyncClient

from app.main import app


@pytest.fixture(autouse=True)
def reset_bootstrap_state():
    """Reset bootstrap state before each test."""
    from app.core.bootstrap_state import (
        BOOTSTRAP_LOCK_PATH,
        BOOTSTRAP_MARKER_PATH,
        BOOTSTRAP_STATE_FILE,
    )
    
    # Remove bootstrap marker files to ensure tests start clean
    for path in [BOOTSTRAP_MARKER_PATH, BOOTSTRAP_STATE_FILE, BOOTSTRAP_LOCK_PATH]:
        if path.exists():
            path.unlink()
    
    yield
    
    # Cleanup after test
    for path in [BOOTSTRAP_MARKER_PATH, BOOTSTRAP_STATE_FILE, BOOTSTRAP_LOCK_PATH]:
        if path.exists():
            path.unlink()


@pytest.fixture
async def async_client():
    """Create async HTTP client for testing."""
    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://test"
    ) as client:
        yield client


@pytest.fixture
def api_key():
    """Return a valid API key for testing."""
    return "dev-key-1"

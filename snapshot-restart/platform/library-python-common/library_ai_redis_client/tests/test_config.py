import pytest
from pydantic import ValidationError

from library_ai_redis_client.core.config import Settings


def test_settings_defaults() -> None:
    """Validate default Redis settings values."""
    cfg = Settings()
    assert cfg.REDIS_URL == "redis://localhost:6379/0"
    assert cfg.REDIS_MODE == "standalone"
    assert cfg.REDIS_MAX_CONNECTIONS == 200


def test_settings_reject_invalid_mode() -> None:
    """Validate invalid Redis mode values are rejected."""
    try:
        Settings(REDIS_MODE="invalid")
    except ValidationError:
        pass
    else:
        raise AssertionError("Expected ValidationError for invalid mode")


def test_settings_reject_empty_url() -> None:
    """Validate empty Redis URL values are rejected."""
    with pytest.raises(ValidationError):
        Settings(REDIS_URL="   ")


def test_settings_reject_non_positive_timeouts() -> None:
    """Validate non-positive timeout values are rejected."""
    with pytest.raises(ValidationError):
        Settings(REDIS_SOCKET_TIMEOUT_S=0)
    with pytest.raises(ValidationError):
        Settings(REDIS_CONNECT_TIMEOUT_S=-1)


def test_settings_reject_non_positive_max_connections() -> None:
    """Validate non-positive max connections values are rejected."""
    with pytest.raises(ValidationError):
        Settings(REDIS_MAX_CONNECTIONS=0)

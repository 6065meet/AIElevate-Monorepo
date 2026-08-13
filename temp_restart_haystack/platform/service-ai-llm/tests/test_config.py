"""Tests for application settings."""

import pytest
from pydantic import ValidationError

from app.core.config import Settings


def test_throttle_settings_defaults():
    """Throttle settings should load with expected defaults."""
    settings = Settings()

    assert settings.LLM_THROTTLE_CAP == 40
    assert settings.LLM_THROTTLE_FLOOR == 5
    assert settings.LLM_THROTTLE_DECREASE_FACTOR == 0.75
    assert settings.LLM_THROTTLE_INCREASE_STEP == 2
    assert settings.LLM_THROTTLE_RECOVERY_INTERVAL_SEC == 30
    assert settings.LLM_THROTTLE_COOLDOWN_SEC == 60


def test_throttle_cap_env_override(monkeypatch):
    """Environment overrides should apply to throttle settings."""
    monkeypatch.setenv("LLM_THROTTLE_CAP", "10")
    settings = Settings()
    assert settings.LLM_THROTTLE_CAP == 10


def test_invalid_floor_greater_than_cap_raises(monkeypatch):
    """Invalid floor > cap should fail at startup validation."""
    monkeypatch.setenv("LLM_THROTTLE_CAP", "10")
    monkeypatch.setenv("LLM_THROTTLE_FLOOR", "20")

    with pytest.raises(ValidationError) as exc_info:
        Settings()

    assert "LLM_THROTTLE_FLOOR must be <= LLM_THROTTLE_CAP" in str(exc_info.value)

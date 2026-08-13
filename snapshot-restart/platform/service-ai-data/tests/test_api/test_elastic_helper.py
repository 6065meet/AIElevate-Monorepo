"""Unit tests for internal helper functions in elastic endpoint module."""

from __future__ import annotations

from unittest.mock import AsyncMock, MagicMock

import pytest

import app.api.v1.endpoints.elastic as elastic_mod


@pytest.mark.asyncio
async def test_is_bootstrap_actively_running_local_true(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Active local bootstrap should short-circuit distributed lock probe."""
    monkeypatch.setattr(elastic_mod.bootstrap, "is_running", lambda: True)
    assert await elastic_mod._is_bootstrap_actively_running() is True


@pytest.mark.asyncio
async def test_is_bootstrap_actively_running_status_in_progress(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """In-progress status with free lock should be treated as stale/inactive."""
    monkeypatch.setattr(elastic_mod.bootstrap, "is_running", lambda: False)
    monkeypatch.setattr(
        elastic_mod, "get_bootstrap_status", AsyncMock(return_value="in_progress")
    )
    handle = MagicMock()
    handle.release = AsyncMock(return_value=None)
    lock_manager = MagicMock()
    lock_manager.acquire = AsyncMock(return_value=handle)
    monkeypatch.setattr(elastic_mod, "get_lock_manager", lambda: lock_manager)
    assert await elastic_mod._is_bootstrap_actively_running() is False
    handle.release.assert_awaited_once()


@pytest.mark.asyncio
async def test_is_bootstrap_actively_running_lock_contention(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Unavailable distributed lock should indicate active bootstrap."""
    monkeypatch.setattr(elastic_mod.bootstrap, "is_running", lambda: False)
    monkeypatch.setattr(
        elastic_mod, "get_bootstrap_status", AsyncMock(return_value="complete")
    )
    lock_manager = MagicMock()
    lock_manager.acquire = AsyncMock(return_value=None)
    monkeypatch.setattr(elastic_mod, "get_lock_manager", lambda: lock_manager)
    assert await elastic_mod._is_bootstrap_actively_running() is True


@pytest.mark.asyncio
async def test_is_bootstrap_actively_running_lock_probe_release(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Successful lock probe should release handle and return inactive."""
    monkeypatch.setattr(elastic_mod.bootstrap, "is_running", lambda: False)
    monkeypatch.setattr(
        elastic_mod, "get_bootstrap_status", AsyncMock(return_value="complete")
    )
    handle = MagicMock()
    handle.release = AsyncMock(return_value=None)
    lock_manager = MagicMock()
    lock_manager.acquire = AsyncMock(return_value=handle)
    monkeypatch.setattr(elastic_mod, "get_lock_manager", lambda: lock_manager)
    assert await elastic_mod._is_bootstrap_actively_running() is False
    handle.release.assert_awaited_once()

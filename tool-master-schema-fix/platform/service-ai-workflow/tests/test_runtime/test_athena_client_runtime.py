"""Tests for workflow Athena client runtime lifecycle helpers."""
# ruff: noqa: D103

from __future__ import annotations

import asyncio
from unittest.mock import AsyncMock, MagicMock

import pytest

from app.runtime import athena_client_runtime as runtime


class _Bundle:
    def __init__(self, connection_id: str) -> None:
        self.connection_id = connection_id
        self.close = AsyncMock()


class _Factory:
    def __init__(self) -> None:
        self.calls: list[str] = []
        self.block = asyncio.Event()
        self.block.set()

    async def create(self, connection_id: str) -> _Bundle:
        self.calls.append(connection_id)
        await self.block.wait()
        return _Bundle(connection_id)


@pytest.fixture(autouse=True)
def reset_runtime_state():
    """Reset runtime globals between tests."""
    runtime._initialized = False
    runtime._factory = None
    runtime._bundles.clear()
    runtime._locks.clear()
    yield
    runtime._initialized = False
    runtime._factory = None
    runtime._bundles.clear()
    runtime._locks.clear()


@pytest.mark.asyncio
async def test_init_athena_client_runtime_is_idempotent(monkeypatch):
    factory = _Factory()
    factory_ctor = MagicMock(return_value=factory)
    monkeypatch.setattr(runtime, "AthenaClientFactory", factory_ctor)

    await runtime.init_athena_client_runtime()
    await runtime.init_athena_client_runtime()

    factory_ctor.assert_called_once()
    assert runtime._factory is factory
    assert runtime._initialized is True


@pytest.mark.asyncio
async def test_get_athena_client_bundle_reuses_bundle_for_connection(monkeypatch):
    factory = _Factory()
    monkeypatch.setattr(runtime, "AthenaClientFactory", lambda: factory)

    await runtime.init_athena_client_runtime()
    first = await runtime.get_athena_client_bundle("conn-1")
    second = await runtime.get_athena_client_bundle("conn-1")

    assert first is second
    assert factory.calls == ["conn-1"]


@pytest.mark.asyncio
async def test_get_athena_client_bundle_uses_separate_bundles_per_connection(
    monkeypatch,
):
    factory = _Factory()
    monkeypatch.setattr(runtime, "AthenaClientFactory", lambda: factory)

    await runtime.init_athena_client_runtime()
    first = await runtime.get_athena_client_bundle("conn-1")
    second = await runtime.get_athena_client_bundle("conn-2")

    assert first is not second
    assert factory.calls == ["conn-1", "conn-2"]


@pytest.mark.asyncio
async def test_get_athena_client_bundle_deduplicates_concurrent_creation(monkeypatch):
    factory = _Factory()
    factory.block.clear()
    monkeypatch.setattr(runtime, "AthenaClientFactory", lambda: factory)

    await runtime.init_athena_client_runtime()
    first_task = asyncio.create_task(runtime.get_athena_client_bundle("conn-1"))
    second_task = asyncio.create_task(runtime.get_athena_client_bundle("conn-1"))

    await asyncio.sleep(0)
    factory.block.set()
    first, second = await asyncio.gather(first_task, second_task)

    assert first is second
    assert factory.calls == ["conn-1"]


@pytest.mark.asyncio
async def test_close_athena_client_runtime_closes_each_bundle_once(monkeypatch):
    factory = _Factory()
    monkeypatch.setattr(runtime, "AthenaClientFactory", lambda: factory)

    await runtime.init_athena_client_runtime()
    first = await runtime.get_athena_client_bundle("conn-1")
    second = await runtime.get_athena_client_bundle("conn-2")

    await runtime.close_athena_client_runtime()

    first.close.assert_awaited_once()
    second.close.assert_awaited_once()
    assert runtime._initialized is False
    assert runtime._factory is None
    assert runtime._bundles == {}
    assert runtime._locks == {}


@pytest.mark.asyncio
async def test_get_athena_client_bundle_rejects_blank_connection_id(monkeypatch):
    factory = _Factory()
    monkeypatch.setattr(runtime, "AthenaClientFactory", lambda: factory)

    await runtime.init_athena_client_runtime()

    with pytest.raises(ValueError, match="connection_id is required"):
        await runtime.get_athena_client_bundle("   ")

    assert factory.calls == []


@pytest.mark.asyncio
async def test_close_athena_client_runtime_continues_after_close_failure(
    monkeypatch,
):
    first = _Bundle("conn-1")
    first.close.side_effect = RuntimeError("close failed")
    second = _Bundle("conn-2")
    runtime._initialized = True
    runtime._factory = MagicMock()
    runtime._bundles = {"conn-1": first, "conn-2": second}
    runtime._locks = {"conn-1": asyncio.Lock(), "conn-2": asyncio.Lock()}
    warning = MagicMock()
    monkeypatch.setattr(runtime.logger, "warning", warning)

    await runtime.close_athena_client_runtime()

    first.close.assert_awaited_once()
    second.close.assert_awaited_once()
    warning.assert_called_once()
    assert runtime._initialized is False
    assert runtime._factory is None
    assert runtime._bundles == {}
    assert runtime._locks == {}


@pytest.mark.asyncio
async def test_get_athena_client_bundle_requires_initialized_runtime():
    with pytest.raises(RuntimeError, match="init_athena_client_runtime"):
        await runtime.get_athena_client_bundle("conn-1")


@pytest.mark.asyncio
async def test_close_athena_client_runtime_is_noop_when_uninitialized():
    await runtime.close_athena_client_runtime()

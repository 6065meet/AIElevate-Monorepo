"""Tests for per-run source lookup cache helpers."""
# ruff: noqa: D103

from __future__ import annotations

import asyncio
import copy

import pytest

from app.utils.source_lookup_cache import (
    SourceLookupCache,
    build_source_lookup_cache_key,
)


@pytest.mark.asyncio
async def test_source_lookup_cache_reuses_loaded_value():
    cache = SourceLookupCache()
    calls = 0

    async def loader():
        nonlocal calls
        calls += 1
        return {"claimid": "CLM001"}

    first = await cache.get_or_create("claim", loader)
    second = await cache.get_or_create("claim", loader)

    assert first is second
    assert calls == 1


def test_source_lookup_cache_deepcopy_preserves_run_scoped_identity():
    cache = SourceLookupCache()

    assert copy.deepcopy(cache) is cache


@pytest.mark.asyncio
async def test_source_lookup_cache_uses_separate_keys():
    cache = SourceLookupCache()
    calls: list[str] = []

    async def loader(key: str):
        calls.append(key)
        return {"key": key}

    first = await cache.get_or_create("claim-1", lambda: loader("claim-1"))
    second = await cache.get_or_create("claim-2", lambda: loader("claim-2"))

    assert first == {"key": "claim-1"}
    assert second == {"key": "claim-2"}
    assert calls == ["claim-1", "claim-2"]


@pytest.mark.asyncio
async def test_source_lookup_cache_coalesces_concurrent_loads():
    cache = SourceLookupCache()
    calls = 0
    release = asyncio.Event()

    async def loader():
        nonlocal calls
        calls += 1
        await release.wait()
        return {"claimid": "CLM001"}

    first_task = asyncio.create_task(cache.get_or_create("claim", loader))
    second_task = asyncio.create_task(cache.get_or_create("claim", loader))
    await asyncio.sleep(0)
    release.set()
    first, second = await asyncio.gather(first_task, second_task)

    assert first is second
    assert calls == 1


@pytest.mark.asyncio
async def test_source_lookup_cache_does_not_cache_exceptions():
    cache = SourceLookupCache()
    calls = 0

    async def loader():
        nonlocal calls
        calls += 1
        if calls == 1:
            raise RuntimeError("temporary")
        return {"claimid": "CLM001"}

    with pytest.raises(RuntimeError, match="temporary"):
        await cache.get_or_create("claim", loader)

    assert await cache.get_or_create("claim", loader) == {"claimid": "CLM001"}
    assert calls == 2


def test_build_source_lookup_cache_key_is_deterministic():
    first = build_source_lookup_cache_key(
        source_type="athena_api",
        connection_id="api-1",
        client_method="get_claim",
        args={"claim_id": "CLM001", "query": {"b": 2, "a": 1}},
        kwargs={},
    )
    second = build_source_lookup_cache_key(
        source_type="athena_api",
        connection_id="api-1",
        client_method="get_claim",
        args={"query": {"a": 1, "b": 2}, "claim_id": "CLM001"},
        kwargs={},
    )

    assert first == second


def test_build_source_lookup_cache_key_handles_model_tuples_and_unknowns():
    class ModelLike:
        def model_dump(self, **kwargs):
            assert kwargs == {"mode": "json", "by_alias": True}
            return {"id": 1}

    class Unknown:
        def __str__(self) -> str:
            return "unknown"

    key = build_source_lookup_cache_key(
        source_type="athena_api",
        connection_id="api-1",
        client_method="search",
        args={"values": ("a", ModelLike()), "unknown": Unknown()},
        kwargs={},
    )

    assert '"values":["a",{"id":1}]' in key
    assert '"unknown":"unknown"' in key

"""Tests for the cleanup_orphan_connections task."""

import contextlib
import importlib
import sys
import types

import pytest


def _fresh_module():
    """Return a fresh copy of the cleanup_orphan_connections task module."""
    # 1) Ensure the task registry is empty
    import scripts.tasks as tasks_pkg

    importlib.reload(tasks_pkg)
    # Clear the registry explicitly to be extra safe
    with contextlib.suppress(Exception):
        tasks_pkg._TASKS.clear()  # type: ignore[attr-defined]
        pass

    # 2) Remove the concrete task module so we import it cleanly
    sys.modules.pop("scripts.tasks.cleanup_orphan_connections", None)

    # 3) Import the task module fresh (which will register into the now-empty registry)
    import scripts.tasks.cleanup_orphan_connections as target

    return target


@pytest.mark.asyncio
async def test_collect_referenced_connection_ids_paginates_and_filters(monkeypatch):
    """Tests that referenced connection IDs are collected across pages and filtered."""
    m = _fresh_module()

    # Simulate paginated search_after responses from organizations index
    pages = [
        {
            "hits": {
                "hits": [
                    {
                        "_source": {"connection_id": "c1"},
                        "sort": ["1"],
                    },
                    {
                        "_source": {"connection_id": "c2"},
                        "sort": ["2"],
                    },
                ]
            }
        },
        {
            "hits": {
                "hits": [
                    {
                        "_source": {"connection_id": "c3"},
                        "sort": ["3"],
                    },
                    {
                        "_source": {"connection_id": ""},  # empty -> ignored
                        "sort": ["4"],
                    },
                    {
                        "_source": {"connection_id": None},  # None -> ignored
                        "sort": ["5"],
                    },
                    {
                        # sentinel -> ignored
                        "_source": {"connection_id": m.FAKE_ORG_CONNECTION_ID_VALUE},
                        "sort": ["6"],
                    },
                ]
            }
        },
        {
            "hits": {"hits": []},  # termination page
        },
    ]

    calls = {"i": 0}

    class FakeDM:
        async def raw_search(self, index, body):
            # Ensure correct index
            assert index == m.ORGS_INDEX

            # Ensure we're querying _source, not aggregations anymore
            assert body["_source"] == m.ORG_CONNECTION_ID_PATHS
            assert body["sort"] == ["_doc"]

            i = calls["i"]
            calls["i"] += 1
            return pages[i]

    dm = FakeDM()

    out = await m._collect_referenced_connection_ids(
        dm,
        m.ORGS_INDEX,
        m.ORG_CONNECTION_ID_PATHS,
        m.COMPOSITE_PAGE_SIZE,
    )

    assert out == {"c1", "c2", "c3"}


@pytest.mark.asyncio
async def test_collect_referenced_connection_ids_uses_falsy_cursor(monkeypatch):
    """Tests that a valid falsy cursor value still advances pagination."""
    m = _fresh_module()

    pages = [
        {
            "hits": {
                "hits": [
                    {
                        "_source": {"connection_id": "c1"},
                        "sort": [0],
                    }
                ]
            }
        },
        {
            "hits": {
                "hits": [
                    {
                        "_source": {"connection_id": "c2"},
                        "sort": [1],
                    }
                ]
            }
        },
        {"hits": {"hits": []}},
    ]
    seen_bodies = []
    calls = {"i": 0}

    class FakeDM:
        async def raw_search(self, index, body):
            seen_bodies.append(body)
            i = calls["i"]
            calls["i"] += 1
            return pages[i]

    out = await m._collect_referenced_connection_ids(
        FakeDM(),
        m.ORGS_INDEX,
        m.ORG_CONNECTION_ID_PATHS,
        m.COMPOSITE_PAGE_SIZE,
    )

    assert out == {"c1", "c2"}
    assert "search_after" not in seen_bodies[0]
    assert seen_bodies[1]["search_after"] == [0]


@pytest.mark.asyncio
async def test_collect_referenced_connection_ids_breaks_on_stalled_cursor(monkeypatch):
    """Tests that a repeated cursor exits cleanly instead of looping forever."""
    m = _fresh_module()

    pages = [
        {
            "hits": {
                "hits": [
                    {
                        "_source": {"connection_id": "c1"},
                        "sort": ["same-cursor"],
                    }
                ]
            }
        },
        {
            "hits": {
                "hits": [
                    {
                        "_source": {"connection_id": "c2"},
                        "sort": ["same-cursor"],
                    }
                ]
            }
        },
    ]
    calls = {"i": 0}

    class FakeDM:
        async def raw_search(self, index, body):
            i = calls["i"]
            calls["i"] += 1
            return pages[i]

    out = await m._collect_referenced_connection_ids(
        FakeDM(),
        m.ORGS_INDEX,
        m.ORG_CONNECTION_ID_PATHS,
        m.COMPOSITE_PAGE_SIZE,
    )

    assert out == {"c1", "c2"}


@pytest.mark.asyncio
async def test_iter_connection_data_paginates(monkeypatch):
    """Tests that connection summaries are iterated in batches using search_after."""
    m = _fresh_module()

    # Three pages, last one empty -> terminate
    results = [
        {
            "hits": {
                "hits": [
                    {"_id": "a", "sort": ["a"]},
                    {"_id": "b", "sort": ["b"]},
                ]
            }
        },
        {
            "hits": {
                "hits": [
                    {"_id": "c", "sort": ["c"]},
                ]
            }
        },
        {"hits": {"hits": []}},
    ]
    calls = {"i": 0}

    class FakeDM:
        async def raw_search(self, index, body):
            # Validate sort/search_after discipline
            assert body["sort"] == ["_doc"]
            if calls["i"] == 0:
                assert "search_after" not in body
            else:
                prev_cursor = results[calls["i"] - 1]["hits"]["hits"][-1]["sort"][0]
                assert body["search_after"] == [prev_cursor]
            calls["i"] += 1
            return results[calls["i"] - 1]

    dm = FakeDM()

    batches = []
    async for batch in m._iter_connection_data(dm, m.CONNECTIONS_INDEX, batch_size=2):
        batches.append(batch)

    assert batches == [
        [{"id": "a", "type": "unknown"}, {"id": "b", "type": "unknown"}],
        [{"id": "c", "type": "unknown"}],
    ]


@pytest.mark.asyncio
async def test_collect_referenced_connection_ids_stops_on_non_advancing_cursor(
    monkeypatch,
):
    """Stop pagination if search_after cursor doesn't advance between pages."""
    m = _fresh_module()

    pages = [
        {
            "hits": {
                "hits": [
                    {"_source": {"connection_id": "c1"}, "sort": ["same"]},
                ]
            }
        },
        {
            "hits": {
                "hits": [
                    {"_source": {"connection_id": "c2"}, "sort": ["same"]},
                ]
            }
        },
    ]
    calls = {"i": 0}

    class FakeDM:
        async def raw_search(self, _index, _body):
            i = calls["i"]
            calls["i"] += 1
            return pages[i]

    out = await m._collect_referenced_connection_ids(
        FakeDM(), m.ORGS_INDEX, m.ORG_CONNECTION_ID_PATHS, m.COMPOSITE_PAGE_SIZE
    )

    assert out == {"c1", "c2"}
    assert calls["i"] == 2


@pytest.mark.asyncio
async def test_delete_orphans_batches_and_aggregates(monkeypatch):
    """Tests that orphan deletions are batched and results aggregated."""
    m = _fresh_module()

    # Replace iterator to avoid building ES pages
    async def fake_iter(dm, idx, batch):
        yield [
            {"id": "keep1", "type": "sql"},
            {"id": "orphan1", "type": "sql"},
            {"id": "keep2", "type": "smb"},
            {"id": "orphan2", "type": "smb"},
            {"id": "orphan3", "type": "api"},
        ]

    monkeypatch.setattr(m, "_iter_connection_data", fake_iter)

    # Keep these referenced
    referenced = {"keep1", "keep2"}

    # Track invocations and emulate results
    calls = {"chunks": []}

    class FakeDM:
        async def bulk_delete_documents(self, index, ids):
            calls["chunks"].append(list(ids))
            if ids == ["orphan1", "orphan2"]:
                return {"items": [], "deleted": 2, "failed": 0, "errors": []}
            if ids == ["orphan3"]:
                return {"items": [], "deleted": 1, "failed": 0, "errors": []}
            return {"items": [], "deleted": len(ids), "failed": 0, "errors": []}

    dm = FakeDM()
    summary = await m._delete_orphans(
        dm,
        m.CONNECTIONS_INDEX,
        referenced_ids=referenced,
        scan_batch_size=10,
        delete_batch_size=2,  # force chunking
    )

    assert summary["seen"] == 5
    assert summary["orphans_detected"] == 3
    assert summary["deleted"] == 3
    assert summary["delete_errors"] == []
    assert calls["chunks"] == [["orphan1", "orphan2"], ["orphan3"]]


@pytest.mark.asyncio
async def test_run_wires_helpers_and_returns_summary(monkeypatch):
    """Tests that the core _run function wires helpers and returns summary."""
    m = _fresh_module()

    # Ensure ES is considered ready and client exists for ElasticService(ecm.client)
    fake_ecm = types.SimpleNamespace(
        is_ready=lambda: True,
        client=object(),
    )
    monkeypatch.setattr(m, "ecm", fake_ecm, raising=True)

    # Stub helpers with simple async fakes
    async def fake_collect(*_a, **_k):
        return {"X"}

    async def fake_delete(*_a, **_k):
        return {"seen": 1, "orphans_detected": 1, "deleted": 1, "delete_errors": []}

    monkeypatch.setattr(m, "_collect_referenced_connection_ids", fake_collect)
    monkeypatch.setattr(m, "_delete_orphans", fake_delete)

    out = await m._run()
    assert out == {"seen": 1, "orphans_detected": 1, "deleted": 1, "delete_errors": []}


@pytest.mark.asyncio
async def test_async_entrypoint_awaits_run(monkeypatch):
    """Tests that the async task entrypoint awaits the _run coroutine."""
    m = _fresh_module()

    captured = {"called": False}

    async def fake_run():
        captured["called"] = True
        return {"ok": True}

    monkeypatch.setattr(m, "_run", fake_run)

    await m.cleanup_orphan_connections()

    assert captured["called"] is True


@pytest.mark.asyncio
async def test_collect_referenced_connection_ids_handles_arrays(monkeypatch):
    """Tests that connection IDs in arrays are correctly collected."""
    m = _fresh_module()

    pages = [
        {
            "hits": {
                "hits": [
                    {
                        "_source": {
                            "connection_id": "sql-1",
                            "connection_ids": ["smb-1", "smb-2"],
                        },
                        "sort": ["1"],
                    }
                ]
            }
        },
        {"hits": {"hits": []}},
    ]

    calls = {"i": 0}

    class FakeDM:
        async def raw_search(self, index, body):
            i = calls["i"]
            calls["i"] += 1
            # Verify it's asking for ALL paths
            assert body["_source"] == m.ORG_CONNECTION_ID_PATHS
            return pages[i]

    out = await m._collect_referenced_connection_ids(
        FakeDM(), "organizations", m.ORG_CONNECTION_ID_PATHS, 10
    )

    assert out == {"sql-1", "smb-1", "smb-2"}

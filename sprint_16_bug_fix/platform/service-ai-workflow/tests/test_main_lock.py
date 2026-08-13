"""Tests for application startup behavior and locking."""

import asyncio
import logging
import os

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

import app.main as app_main


@pytest.mark.asyncio
async def test_lifespan_runs_startup_once_and_sets_marker(
    monkeypatch, tmp_path, caplog
):
    """First run: StartupManager.run() is called and marker is created.
    Second run: run() is NOT called and we log 'Bootstrap already done; skipping'.
    """  # noqa
    # Use temp paths so we don't create files in /tmp
    lock_path = tmp_path / "bootstrap.lock"
    marker_path = tmp_path / "bootstrap.done"
    monkeypatch.setattr(app_main, "LOCK_PATH", str(lock_path))
    monkeypatch.setattr(app_main, "MARKER_PATH", str(marker_path))

    # fake StartupManager that counts calls to run()
    calls = {"count": 0}

    class FakeStartupManager:
        def __init__(self, *args, **kwargs):
            pass

        async def run(self):
            calls["count"] += 1

    monkeypatch.setattr(app_main, "StartupManager", FakeStartupManager)

    caplog.set_level(logging.INFO)

    # 1st run: should execute bootstrap and create marker
    async with app_main.lifespan(FastAPI()):
        pass
    assert calls["count"] == 1
    assert marker_path.exists(), "marker file should be created after first run"

    # 2nd run: should skip because marker exists; run() not called again
    async with app_main.lifespan(FastAPI()):
        pass
    assert calls["count"] == 1, "run() should only have executed once total"
    assert "Bootstrap already done; skipping" in caplog.text


def test_file_lock_acquires_and_releases(monkeypatch, tmp_path):
    """Ensure file_lock calls flock(LOCK_EX) on enter and flock(LOCK_UN) + close on exit."""  # noqa
    import platform

    # Skip this test on Windows since fcntl is not available
    if platform.system() == "Windows":
        pytest.skip("fcntl not available on Windows")

    lock_ops = []
    opened = {"fd": 123}  # sentinel FD
    closed = {"fd": None}

    def fake_open(path, flags, mode=0o777):
        # Do NOT create/touch the file here; avoid recursion via our patched os.open.
        return opened["fd"]

    def fake_flock(fd, op):
        lock_ops.append(("flock", op))

    def fake_locking(fd, mode, nbytes):
        lock_ops.append(("locking", mode))

    def fake_close(fd):
        closed["fd"] = fd

    monkeypatch.setattr(os, "open", fake_open)

    # Handle Unix fcntl locking
    if app_main.fcntl is not None:
        monkeypatch.setattr(app_main.fcntl, "flock", fake_flock)

    # Handle Windows msvcrt locking
    if app_main.msvcrt is not None:
        monkeypatch.setattr(app_main.msvcrt, "locking", fake_locking)

    monkeypatch.setattr(os, "close", fake_close)

    lock_path = tmp_path / "lockfile"
    with app_main.file_lock(str(lock_path)):
        # inside the context, lock should be acquired
        if app_main.fcntl is not None:
            assert lock_ops and lock_ops[0] == ("flock", app_main.fcntl.LOCK_EX)
        elif app_main.msvcrt is not None:
            assert lock_ops and lock_ops[0] == ("locking", app_main.msvcrt.LK_NBLCK)

    # after context, lock should be released and fd closed
    if app_main.fcntl is not None:
        assert lock_ops[-1] == ("flock", app_main.fcntl.LOCK_UN)
        assert closed["fd"] == opened["fd"]
    elif app_main.msvcrt is not None:
        assert lock_ops[-1] == ("locking", app_main.msvcrt.LK_UNLCK)
        assert closed["fd"] == opened["fd"]


def test_metrics_middleware_increments_counter(monkeypatch, tmp_path):
    """Ensure the middleware increments http_requests_total for /health requests.
    Use a local TestClient; monkeypatch lock/marker to tmp so startup doesn't touch /tmp.
    """  # noqa
    monkeypatch.setattr(app_main, "LOCK_PATH", str(tmp_path / "lock"))
    monkeypatch.setattr(app_main, "MARKER_PATH", str(tmp_path / "marker"))

    # Create a client here (not via fixture) so this file is self-contained
    client = TestClient(app_main.app)

    before = app_main.REQUEST_COUNT.labels(
        method="GET", endpoint="/health", status_code=200
    )._value.get()

    resp = client.get("/health")
    assert resp.status_code == 200

    after = app_main.REQUEST_COUNT.labels(
        method="GET", endpoint="/health", status_code=200
    )._value.get()

    assert after >= before + 1, "request counter should increase for /health"


@pytest.mark.asyncio
async def test_lifespan_concurrent_entries_only_bootstraps_once(monkeypatch, tmp_path):
    """Simulate 4 "workers" entering the lifespan concurrently.

    Because file_lock uses fcntl.flock (blocking), we run each entry in a separate
    thread so the event loop doesn't deadlock while one thread holds the lock.
    Expectation: StartupManager.run() is executed exactly once; others skip due
    to the marker.
    """
    lock_path = tmp_path / "bootstrap.lock"
    marker_path = tmp_path / "bootstrap.done"
    monkeypatch.setattr(app_main, "LOCK_PATH", str(lock_path))
    monkeypatch.setattr(app_main, "MARKER_PATH", str(marker_path))

    calls = {"count": 0}

    class FakeStartupManager:
        def __init__(self, *_, **__):
            pass

        async def run(self):
            # simulate some real work so others attempt to enter while lock is held
            calls["count"] += 1
            await asyncio.sleep(0.15)

    monkeypatch.setattr(app_main, "StartupManager", FakeStartupManager)

    async def _enter_once():
        async with app_main.lifespan(FastAPI()):
            # nothing to do inside; just ensure we actually enter the context
            await asyncio.sleep(0)

    # Run each "worker" in its own thread to avoid blocking the event loop on flock()
    loop = asyncio.get_running_loop()

    def worker():
        asyncio.run(_enter_once())

    futures = [loop.run_in_executor(None, worker) for _ in range(4)]
    await asyncio.gather(*futures)

    assert (
        calls["count"] == 1
    ), "bootstrap should run exactly once across concurrent entries"
    assert marker_path.exists(), "marker file should be created by the first entrant"

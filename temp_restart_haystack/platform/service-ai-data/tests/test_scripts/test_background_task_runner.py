# tests/test_scripts/test_background_task_runner.py
"""Tests for scripts.background_task_runner."""

import asyncio
import sys
import types
from unittest.mock import AsyncMock

import pytest

import scripts.background_task_runner as btr_mod


class TestPeriodicTaskRunnerRunOnce:
    """Tests for PeriodicTaskRunner.run_once."""

    @pytest.mark.asyncio
    async def test_run_once_runs_all_tasks(self, monkeypatch):
        """run_once should execute all registered tasks in sorted order."""
        # Avoid real task discovery
        monkeypatch.setattr(btr_mod, "_import_all_tasks", lambda: None, raising=False)

        calls = []

        def _make_task(name):
            def _task():
                calls.append(name)

            return _task

        tasks = {
            "b_task": _make_task("b_task"),
            "a_task": _make_task("a_task"),
        }

        # Fake scripts.tasks module with get_all_tasks
        fake_mod = types.ModuleType("scripts.tasks")
        fake_mod.get_all_tasks = lambda: tasks
        monkeypatch.setitem(sys.modules, "scripts.tasks", fake_mod)

        runner = btr_mod.PeriodicTaskRunner(interval_s=0, task_names=None)
        await runner.run_once()

        # Should have run in sorted key order: a_task then b_task
        assert calls == ["a_task", "b_task"]

    @pytest.mark.asyncio
    async def test_run_once_filters_to_named_tasks(self, monkeypatch):
        """run_once only executes tasks whose names are in task_names."""
        monkeypatch.setattr(btr_mod, "_import_all_tasks", lambda: None, raising=False)

        called = {"a": False, "b": False}

        def task_a():
            called["a"] = True

        def task_b():
            called["b"] = True

        tasks = {"a": task_a, "b": task_b}

        fake_mod = types.ModuleType("scripts.tasks")
        fake_mod.get_all_tasks = lambda: tasks
        monkeypatch.setitem(sys.modules, "scripts.tasks", fake_mod)

        runner = btr_mod.PeriodicTaskRunner(interval_s=0, task_names={"b"})
        await runner.run_once()

        assert called["a"] is False
        assert called["b"] is True

    @pytest.mark.asyncio
    async def test_run_once_handles_no_tasks(self, monkeypatch):
        """run_once is a no-op when registry is empty."""
        monkeypatch.setattr(btr_mod, "_import_all_tasks", lambda: None, raising=False)

        fake_mod = types.ModuleType("scripts.tasks")
        fake_mod.get_all_tasks = lambda: {}
        monkeypatch.setitem(sys.modules, "scripts.tasks", fake_mod)

        runner = btr_mod.PeriodicTaskRunner(interval_s=0, task_names=None)
        # Just ensure it does not raise
        await runner.run_once()

    @pytest.mark.asyncio
    async def test_run_once_logs_errors_but_continues(self, monkeypatch, caplog):
        """If a task raises, run_once logs and continues with remaining tasks."""
        monkeypatch.setattr(btr_mod, "_import_all_tasks", lambda: None, raising=False)

        called = []

        def bad_task():
            called.append("bad")
            raise RuntimeError("boom")

        def good_task():
            called.append("good")

        tasks = {"bad": bad_task, "good": good_task}

        fake_mod = types.ModuleType("scripts.tasks")
        fake_mod.get_all_tasks = lambda: tasks
        monkeypatch.setitem(sys.modules, "scripts.tasks", fake_mod)

        runner = btr_mod.PeriodicTaskRunner(interval_s=0, task_names=None)

        with caplog.at_level("ERROR"):
            await runner.run_once()

        # Both should have been attempted
        assert "bad" in called
        assert "good" in called

        # Error should have been logged
        assert any("background_task.error" in rec.message for rec in caplog.records)


class TestBackgroundTaskRunnerModuleAPI:
    """Tests for start_background_task_runner/stop_background_task_runner."""

    def test_start_background_task_runner_disabled(self, monkeypatch):
        """If TASK_RUNNER_ENABLED is false, no runner is created."""
        monkeypatch.setenv("TASK_RUNNER_ENABLED", "false")
        # Ensure clean state
        monkeypatch.setattr(btr_mod, "_runner", None, raising=False)

        # Replace PeriodicTaskRunner so we can detect instantiation
        created = {}

        class FakeRunner:
            def __init__(self, interval_s, task_names):
                created["interval_s"] = interval_s
                created["task_names"] = task_names

            def start(self):
                created["started"] = True

        monkeypatch.setattr(btr_mod, "PeriodicTaskRunner", FakeRunner, raising=False)

        btr_mod.start_background_task_runner()

        # Should not create a runner when disabled
        assert "_runner" in dir(btr_mod)
        assert btr_mod._runner is None
        assert created == {}

        monkeypatch.delenv("TASK_RUNNER_ENABLED", raising=False)

    def test_start_background_task_runner_uses_env(self, monkeypatch):
        """start_background_task_runner respects env for interval and tasks."""
        monkeypatch.setenv("TASK_RUNNER_ENABLED", "true")
        monkeypatch.setenv("TASK_RUNNER_INTERVAL_S", "123")
        monkeypatch.setenv("TASK_RUNNER_TASKS", "cleanup_orphan_connections,other_task")
        monkeypatch.setattr(btr_mod, "_runner", None, raising=False)

        created = {}

        class FakeRunner:
            def __init__(self, interval_s, task_names):
                created["interval_s"] = interval_s
                created["task_names"] = task_names

            def start(self):
                created["started"] = True

        monkeypatch.setattr(btr_mod, "PeriodicTaskRunner", FakeRunner, raising=False)

        btr_mod.start_background_task_runner()

        assert created["interval_s"] == 123
        assert created["task_names"] == {
            "cleanup_orphan_connections",
            "other_task",
        }
        assert created["started"] is True
        assert btr_mod._runner is not None

        # Cleanup env
        monkeypatch.delenv("TASK_RUNNER_ENABLED", raising=False)
        monkeypatch.delenv("TASK_RUNNER_INTERVAL_S", raising=False)
        monkeypatch.delenv("TASK_RUNNER_TASKS", raising=False)

    def test_start_background_task_runner_uses_settings_defaults(self, monkeypatch):
        """When env vars are absent, defaults come from app settings."""
        monkeypatch.delenv("TASK_RUNNER_ENABLED", raising=False)
        monkeypatch.delenv("TASK_RUNNER_INTERVAL_S", raising=False)
        monkeypatch.delenv("TASK_RUNNER_TASKS", raising=False)
        monkeypatch.setattr(btr_mod, "_runner", None, raising=False)

        monkeypatch.setattr(
            btr_mod.settings,
            "TASK_RUNNER_ENABLED",
            True,
            raising=False,
        )
        monkeypatch.setattr(
            btr_mod.settings,
            "TASK_RUNNER_INTERVAL_S",
            321,
            raising=False,
        )
        monkeypatch.setattr(
            btr_mod.settings,
            "TASK_RUNNER_TASKS",
            "cleanup_orphan_connections",
            raising=False,
        )

        created = {}

        class FakeRunner:
            def __init__(self, interval_s, task_names):
                created["interval_s"] = interval_s
                created["task_names"] = task_names

            def start(self):
                created["started"] = True

        monkeypatch.setattr(btr_mod, "PeriodicTaskRunner", FakeRunner, raising=False)

        btr_mod.start_background_task_runner()

        assert created["interval_s"] == 321
        assert created["task_names"] == {"cleanup_orphan_connections"}
        assert created["started"] is True

    @pytest.mark.asyncio
    async def test_stop_background_task_runner_calls_runner_stop(self, monkeypatch):
        """stop_background_task_runner awaits runner.stop and clears _runner."""
        fake_runner = types.SimpleNamespace(stop=AsyncMock())
        monkeypatch.setattr(btr_mod, "_runner", fake_runner, raising=False)

        await btr_mod.stop_background_task_runner()

        fake_runner.stop.assert_awaited_once()
        assert btr_mod._runner is None

    @pytest.mark.asyncio
    async def test_stop_background_task_runner_no_runner_is_noop(self, monkeypatch):
        """stop_background_task_runner is a no-op when _runner is None."""
        monkeypatch.setattr(btr_mod, "_runner", None, raising=False)
        # Should not raise
        await btr_mod.stop_background_task_runner()

    @pytest.mark.asyncio
    async def test_periodic_task_runner_start_and_stop(self, monkeypatch):
        """PeriodicTaskRunner.start creates a task and stop cancels it."""

        # Use a very short loop that exits after one iteration by patching sleep.
        async def fake_sleep(_):
            # Simulate immediate cancellation
            await asyncio.sleep(0)

        # Avoid actually executing any tasks in run_once
        async def fake_run_once(self):
            return None

        monkeypatch.setattr(asyncio, "sleep", fake_sleep, raising=False)
        monkeypatch.setattr(
            btr_mod.PeriodicTaskRunner, "run_once", fake_run_once, raising=False
        )

        runner = btr_mod.PeriodicTaskRunner(interval_s=1, task_names=None)

        # Need an event loop running for start()
        _loop = asyncio.get_event_loop()
        runner.start()

        assert runner._task is not None
        assert not runner._task.done()

        await runner.stop()
        # After stop, task should be cleared
        assert runner._task is None

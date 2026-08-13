"""Tests for the task runner execution system."""

import contextlib
import importlib
import json
import types

import scripts.task_runner as runner


def _fresh_runner_module():
    """Return a fresh copy of the runner module."""
    importlib.reload(runner)
    return runner


def test_no_tasks_returns_zero(monkeypatch):
    """Tests that runner returns 0 when no tasks are registered."""
    r = _fresh_runner_module()

    # Avoid importing real tasks
    monkeypatch.setattr(r, "_import_all_tasks", lambda: None)

    # Simulate empty registry
    fake_tasks_pkg = types.SimpleNamespace(get_all_tasks=lambda: {})
    monkeypatch.setitem(
        r.sys.modules, "scripts.tasks", fake_tasks_pkg
    )  # so "from scripts.tasks import get_all_tasks" works

    code = r.main()
    assert code == 0


def test_runs_tasks_in_sorted_order(monkeypatch):
    """Tests that tasks are executed in alphabetical order by name."""
    r = _fresh_runner_module()
    monkeypatch.setattr(r, "_import_all_tasks", lambda: None)

    order = []

    def make_task(name):
        def fn():
            order.append(name)

        return fn

    tasks_dict = {
        "z_task": make_task("z_task"),
        "a_task": make_task("a_task"),
        "m_task": make_task("m_task"),
    }

    fake_tasks_pkg = types.SimpleNamespace(get_all_tasks=lambda: tasks_dict)
    monkeypatch.setitem(r.sys.modules, "scripts.tasks", fake_tasks_pkg)

    # Capture log lines
    logs = []

    def fake_info(msg, *a, **k):
        # ensure JSON-able messages don’t crash
        with contextlib.suppress(Exception):
            json.loads(msg)
        logs.append(("info", msg))

    monkeypatch.setattr(r.logging, "info", fake_info)

    exit_code = r.main()
    assert exit_code == 0
    # Runner should execute in sorted order
    assert order == ["a_task", "m_task", "z_task"]


def test_exception_sets_exit_code_and_continues(monkeypatch):
    """Tests that runner continues execution after task failures."""
    r = _fresh_runner_module()
    monkeypatch.setattr(r, "_import_all_tasks", lambda: None)

    ran = []

    def ok_a():
        ran.append("a")

    def boom():
        ran.append("boom")
        raise RuntimeError("kaboom")

    def ok_c():
        ran.append("c")

    tasks_dict = {"a": ok_a, "b": boom, "c": ok_c}
    fake_tasks_pkg = types.SimpleNamespace(get_all_tasks=lambda: tasks_dict)
    monkeypatch.setitem(r.sys.modules, "scripts.tasks", fake_tasks_pkg)

    captured = {"errors": 0}

    def fake_error(msg, *a, **k):
        captured["errors"] += 1

    monkeypatch.setattr(r.logging, "error", fake_error)

    code = r.main()
    # Exit code should be 1 when any task fails
    assert code == 1
    # All tasks should have been attempted in sorted order
    assert ran == ["a", "boom", "c"]
    assert captured["errors"] >= 1

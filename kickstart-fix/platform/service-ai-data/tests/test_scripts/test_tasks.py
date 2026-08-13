"""Tests for the task registration and execution functionality."""

import importlib

import pytest

import scripts.tasks as tasks_mod


def _fresh_tasks_module():
    """Return a fresh copy of the tasks module with reset registry."""
    # Reload to reset the module-level registry between tests.
    importlib.reload(tasks_mod)
    return tasks_mod


def test_registers_and_preserves_meta(monkeypatch):
    """Tests that task registration preserves function metadata and execution."""
    tasks = _fresh_tasks_module()

    called = {"flag": False}

    @tasks.task(name="do_thing", description="Does a thing", default_timeout_s=123)
    def my_task():
        called["flag"] = True

    # Registry contains wrapped callable
    all_tasks = tasks.get_all_tasks()
    assert "do_thing" in all_tasks

    wrapped = all_tasks["do_thing"]
    # Calling wrapped should invoke the original
    wrapped()
    assert called["flag"] is True

    # Metadata is present on the wrapped function
    meta = getattr(wrapped, "__task_meta__", {})
    assert meta == {
        "name": "do_thing",
        "description": "Does a thing",
        "default_timeout_s": 123,
    }

    # Decorator preserves name/doc via functools.wraps
    assert wrapped.__name__ == "my_task"


def test_duplicate_task_raises():
    """Tests that registering duplicate task names raises an error."""
    tasks = _fresh_tasks_module()

    @tasks.task(name="same")
    def a():
        pass

    with pytest.raises(tasks.TaskError):

        @tasks.task(name="same")
        def b():
            pass


def test_wrapper_logs_and_calls(monkeypatch):
    """Tests that task wrapper logs execution and calls the original function."""
    tasks = _fresh_tasks_module()

    called = {"count": 0}

    @tasks.task(description="desc")
    def run_me():
        called["count"] += 1

    # Patch logger to ensure it's called (no strict assertion on payload)
    calls = []

    def fake_info(*args, **kwargs):
        calls.append(("info", args, kwargs))

    monkeypatch.setattr(tasks.logger, "info", fake_info)

    tasks.get_all_tasks()["run_me"]()
    assert called["count"] == 1
    assert any(name == "info" for name, *_ in calls)  # at least one log happened

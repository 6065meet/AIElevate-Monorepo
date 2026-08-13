"""Runner script to execute registered tasks in scripts.tasks."""

import importlib
import json
import logging
import os
import pkgutil
import sys
import time
import traceback

from library_ai_logging.logging_config import setup_logging

logger = setup_logging("service-ai-data")


# Ensure repo root is importable when executed in the container
REPO_ROOT = os.path.dirname(os.path.dirname(__file__))
if REPO_ROOT not in sys.path:
    sys.path.insert(0, REPO_ROOT)


def _import_all_tasks() -> None:
    """Import every module in scripts.tasks so the @task decorator runs."""
    import scripts.tasks as pkg

    for mod in pkgutil.iter_modules(pkg.__path__, pkg.__name__ + "."):
        importlib.import_module(mod.name)


def main() -> int:
    """Define Main entry point to run all registered tasks."""
    _import_all_tasks()

    # Late import so the registry is filled
    from scripts.tasks import get_all_tasks

    tasks = get_all_tasks()
    if not tasks:
        logging.warning('{"event":"tasks.none_found"}')
        return 0  # nothing to do, but not an error

    # Run in a deterministic order to keep logs/stability consistent
    names = sorted(tasks.keys())
    logging.info(json.dumps({"event": "tasks.selected", "tasks": names}))

    exit_code = 0
    for name in names:
        fn = tasks[name]
        logging.info(json.dumps({"event": "task.start", "task": name}))
        start = time.time()
        try:
            fn()  # tasks handle their own locks/retries as needed
            elapsed = round(time.time() - start, 3)
            logging.info(
                json.dumps({"event": "task.done", "task": name, "elapsed_s": elapsed})
            )
        except Exception as e:
            exit_code = 1
            logging.error(
                json.dumps(
                    {
                        "event": "task.error",
                        "task": name,
                        "err": str(e),
                        "trace": traceback.format_exc(),
                    }
                )
            )

    logging.info(json.dumps({"event": "runner.exit", "code": exit_code}))
    return exit_code


if __name__ == "__main__":
    raise SystemExit(main())

#!/usr/bin/env python
import subprocess
import sys
import re

PYTHON_PROJECTS = [
    "library-python-common",
    "service-ai-claims-analytics",
    "service-ai-connection-manager",
    "service-ai-data",
    "service-ai-executor",
    "service-ai-gateway",
    "service-ai-llm",
    "service-ai-mcp-server",
    "service-ai-mcp-tools-manager",
    "service-ai-workflow",
]

MSG_FILE = sys.argv[-1]
res = subprocess.run(["git", "diff", "--cached", "--name-only"], capture_output=True, text=True)
paths = [p for p in res.stdout.splitlines() if p]
touched_python = any(any(p.startswith(proj + "/") for p in paths) for proj in PYTHON_PROJECTS)
if not touched_python:
    sys.exit(0)

with open(MSG_FILE, "r", encoding="utf-8") as f:
    msg = f.read().strip()

# Simple Conventional Commit header check
if not re.match(r"^\w+(?:\([^)]+\))?:\s+\S+", msg):
    print("ERROR: Conventional Commits required when changing Python projects.")
    print("Example: feat(service-ai-llm-api): add chat streaming")
    sys.exit(1)

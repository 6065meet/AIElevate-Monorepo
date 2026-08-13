"""Test workflow YAML validity and structure."""

import warnings
from pathlib import Path

import pytest
import yaml

WORKFLOWS_ROOT = Path("app") / "resources" / "workflows"


def _list_yaml_files(root: Path) -> list[Path]:
    """Match StartupManager order: numeric subfolders first, then root files."""
    files: list[Path] = []
    if not root.exists():
        return files
    for d in sorted(p for p in root.glob("[0-9][0-9]") if p.is_dir()):
        files.extend(sorted(d.glob("*.y*ml")))
    files.extend(sorted(root.glob("*.y*ml")))
    return files


def _nodes_from_workflow(wf: dict) -> list | None:
    graph = wf.get("graph")
    if isinstance(graph, dict) and isinstance(graph.get("nodes"), list):
        return graph["nodes"]
    if isinstance(wf.get("nodes"), list):
        return wf["nodes"]
    return None


# Discover files once for parametrization
_DISCOVERED = _list_yaml_files(WORKFLOWS_ROOT)
if not _DISCOVERED:
    # If this repo doesn't have workflows, skip this test module cleanly
    pytest.skip(
        f"No workflow YAMLs under {WORKFLOWS_ROOT.resolve()}", allow_module_level=True
    )


@pytest.mark.parametrize(
    "yaml_path",
    _DISCOVERED,
    ids=lambda p: str(p.relative_to(WORKFLOWS_ROOT.parent)),
)
def test_workflow_yaml_parses_and_has_minimum_structure(yaml_path: Path):
    """Validate each workflow YAML.

      - Parses successfully
      - Top-level is a mapping (dict)
      - Has 'app' mapping with non-empty string 'name'
      - Has 'workflow' mapping (dict)
    Non-fatal warnings:
      - No nodes found in workflow.graph.nodes or workflow.nodes
      - Placeholder headers present
    """
    try:
        text = yaml_path.read_text(encoding="utf-8")
    except Exception as e:  # IO issues should fail fast
        pytest.fail(f"{yaml_path}: IO error: {e}")

    try:
        dsl = yaml.safe_load(text)
    except yaml.YAMLError as e:
        # Surface line/column nicely when available
        if hasattr(e, "problem_mark") and e.problem_mark:
            mark = e.problem_mark
            pytest.fail(
                f"{yaml_path}: YAML parse error at line {mark.line + 1}, "
                f"col {mark.column + 1}: {e}"
            )
        pytest.fail(f"{yaml_path}: YAML parse error: {e}")

    assert isinstance(
        dsl, dict
    ), f"{yaml_path}: top-level YAML must be a mapping (dict)."

    app = dsl.get("app")
    assert isinstance(app, dict), f"{yaml_path}: missing or invalid 'app' mapping."

    name = app.get("name")
    assert (
        isinstance(name, str) and name.strip()
    ), f"{yaml_path}: missing or empty 'app.name'."

    wf = dsl.get("workflow")
    assert isinstance(wf, dict), f"{yaml_path}: missing or invalid 'workflow' mapping."

    # Optional structural checks (warnings only)
    nodes = _nodes_from_workflow(wf)
    if nodes is None:
        warnings.warn(
            f"{yaml_path}: no nodes found in workflow.graph.nodes or workflow.nodes",
            stacklevel=1,
        )
    else:
        # Heads-up if placeholder appears in headers
        for node in nodes:
            if not isinstance(node, dict):
                continue
            headers = node.get("data", {}).get("headers", "")
            if isinstance(headers, str) and "{PLACEHOLDER_ACCESS_KEY}" in headers:
                warnings.warn(
                    f"{yaml_path}:\
                        contains {{PLACEHOLDER_ACCESS_KEY}} in a node's headers",
                    stacklevel=1,
                )
                break

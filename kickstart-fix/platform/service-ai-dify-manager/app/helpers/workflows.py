"""Helpers for the workflow import process."""

from collections.abc import Iterable
from typing import Any

import yaml

PLACEHOLDER = "{PLACEHOLDER_ACCESS_KEY}"


def replace_in_headers(headers_val: object, token: str) -> object:
    """Replace {PLACEHOLDER_ACCESS_KEY} with token in a headers field.

    Returns the updated value (or original if unchanged).
    """
    if isinstance(headers_val, str):
        return headers_val.replace(PLACEHOLDER, token)
    if isinstance(headers_val, dict):
        new_headers = {}

        for hk, hv in headers_val.items():
            if isinstance(hv, str):
                new_headers[hk] = hv.replace(PLACEHOLDER, token)
            else:
                new_headers[hk] = hv
        return new_headers
    return headers_val


def headers_has_placeholder(headers: Any) -> bool:
    """Check if headers contain the placeholder."""
    if isinstance(headers, str):
        return PLACEHOLDER in headers
    if isinstance(headers, dict):
        return any(isinstance(v, str) and PLACEHOLDER in v for v in headers.values())
    return False


def unique_nonempty(seq: Iterable[Any]) -> list[Any]:
    """Deduplicate while preserving order; drop falsy values."""
    return list(dict.fromkeys(x for x in seq if x))


def detect_required(variables: Any) -> bool:
    """Detect if a node's variables declare any required=True."""
    if isinstance(variables, list):
        return any(isinstance(v, dict) and v.get("required") is True for v in variables)
    if isinstance(variables, dict):
        return any(
            isinstance(v, dict) and v.get("required") is True
            for v in variables.values()
        )
    return False


def parse_and_validate_yaml(yaml_str: str | None) -> dict:
    """Parse YAML and assert it has a 'workflow' root key."""
    dsl = yaml.safe_load(yaml_str)
    if not isinstance(dsl, dict):
        raise ValueError("Parsed YAML is not a dictionary")
    if "workflow" not in dsl:
        raise ValueError("YAML must contain a 'workflow' root key")
    return dsl


def extract_nodes_ref(dsl: dict) -> tuple[list[dict], list[str]]:
    """Return nodes_list, path_parts where path_parts is the path to write back."""
    wf = dsl.get("workflow") or {}
    if isinstance(wf, dict):
        graph = wf.get("graph") or {}
        if isinstance(graph, dict) and isinstance(graph.get("nodes"), list):
            return graph["nodes"], ["workflow", "graph", "nodes"]
        if isinstance(wf.get("nodes"), list):
            return wf["nodes"], ["workflow", "nodes"]
    raise ValueError("DSL 'nodes' is not a list")


def reduce_node_results(
    results: Iterable[tuple[int, dict, bool, int, list[str]]],
) -> tuple[list[dict], bool, int, list[str]]:
    """Aggregate per-node results into ordered nodes + rollups."""
    results = list(results)
    ordered = [None] * len(results)  # type: ignore
    has_required = False
    replacements = 0
    for idx, updated, found_required, replaced_count in results:
        ordered[idx] = updated
        has_required = has_required or found_required
        replacements += replaced_count
    return ordered, has_required, replacements


def write_nodes(dsl: dict, path: list[str], nodes: list[dict]) -> None:
    """Write nodes back to the DSL at the specified path."""
    cur = dsl
    for k in path[:-1]:
        cur = cur[k]
    cur[path[-1]] = nodes

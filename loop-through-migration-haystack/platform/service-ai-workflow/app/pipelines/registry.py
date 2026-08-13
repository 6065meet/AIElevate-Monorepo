# app/pipelines/registry.py
"""Registry for Haystack pipelines."""

from collections.abc import Callable

from haystack import Pipeline

from app.pipelines.writeoff_ratio import build_writeoff_ratio_pipeline
from app.pipelines.denied_claims_remediation import build_denied_claims_remediation_pipeline

PipelineFactory = Callable[[], Pipeline]

_factories: dict[str, PipelineFactory] = {
    "write_off_ratio": build_writeoff_ratio_pipeline,
    "denied_claims_remediation": build_denied_claims_remediation_pipeline,
}

_cache: dict[str, Pipeline] = {}


def get_pipeline(name: str) -> Pipeline:
    """Get a Haystack pipeline by name, creating it if necessary."""
    if name not in _factories:
        raise KeyError(f"Unknown pipeline: {name}")
    if name not in _cache:
        _cache[name] = _factories[name]()
    return _cache[name]
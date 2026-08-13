"""Factory helpers for denied claims remediation pipeline registration."""

from __future__ import annotations

from app.pipelines.registry import register_pipeline


def register_denied_claims_remediation_pipeline(pipeline_cls: type) -> None:
    """Register the denied claims remediation pipeline in the global registry."""

    def _denied_claims_remediation_factory():
        return pipeline_cls()

    register_pipeline(
        "denied_claims_remediation",
        _denied_claims_remediation_factory,
    )

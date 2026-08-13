"""Factory registration for the plan mapping pipeline.

This module contains the registry hookup for the plan-mapping workflow so the
pipeline bootstrap layer can import the package for side-effect registration.
"""

from app.pipelines.registry import register_pipeline

from .pipeline import PlanMappingPipeline


def plan_mapping_factory() -> PlanMappingPipeline:
    """Build a new plan-mapping pipeline instance."""
    return PlanMappingPipeline()


register_pipeline("plan_mapping", plan_mapping_factory)

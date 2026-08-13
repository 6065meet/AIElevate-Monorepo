"""Plan mapping pipeline package.

This package owns the plan-mapping workflow end to end: prompt contracts,
pipeline-specific retrieval gateways, query augmentation, evaluation logic, and
pipeline registration. The public import surface remains stable via re-exports.
"""

from .factory import plan_mapping_factory as _plan_mapping_factory
from .pipeline import PlanMappingPipeline

__all__ = [
    "PlanMappingPipeline",
    "_plan_mapping_factory",
]

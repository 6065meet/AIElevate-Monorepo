"""Pipeline bootstrap module.

Importing this module ensures all pipeline factories
are registered in the pipeline registry at startup.
"""

# Import pipelines for side-effect registration
from app.pipelines import (
    build_corpus,  # noqa: F401
    chargemaster,  # noqa: F401
    cms_coverage_collection,  # noqa: F401
    denied_claims_remediation,  # noqa: F401
    icd10_collection,  # noqa: F401
    plan_mapping,  # noqa: F401
)

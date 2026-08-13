"""Pipeline bootstrap module.

Importing this module ensures all pipeline factories
are registered in the pipeline registry at startup.
"""

# Import pipelines for side-effect registration
from app.pipelines import (
    chargemaster,  # noqa: F401
    denied_claims_remediation,  # noqa: F401
)

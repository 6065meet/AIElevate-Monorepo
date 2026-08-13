"""Models for CMS coverage collection pipeline results."""

from pydantic import BaseModel


class CMSCoverageCollectionResult(BaseModel):
    """Execution result for the CMS NCD/LCD/article collection pipeline."""

    success: bool
    error_message: str | None = None
    skipped: bool = False
    skip_reason: str | None = None

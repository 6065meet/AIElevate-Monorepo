"""Models for ICD-10 collection pipeline results."""

from pydantic import BaseModel


class ICD10CollectionResult(BaseModel):
    """Execution result for the ICD-10 collection pipeline."""

    fiscal_year: str
    success: bool
    error_message: str | None = None
    skipped: bool = False
    skip_reason: str | None = None

"""Pydantic models for the ICD-10 Analysis Agent."""

from enum import Enum
from typing import List, Optional
from pydantic import BaseModel, Field


class FindingSeverity(str, Enum):
    DENY = "deny"
    FLAG = "flag"
    WARN = "warn"
    INFO = "info"


class FindingType(str, Enum):
    INVALID_CODE = "invalid_code"
    FORMAT_ERROR = "format_error"
    SEQUENCING_ERROR = "sequencing_error"
    MISSING_COMPANION = "missing_companion"
    EXCLUDES1 = "excludes1"
    EXCLUDES2 = "excludes2"
    SPECIFICITY_WARNING = "specificity_warning"


class ICD10Finding(BaseModel):
    """A single deterministic finding from the ICD-10 analysis."""

    finding_type: FindingType
    severity: FindingSeverity
    code: str
    rule_id: Optional[str] = None
    note_id: Optional[str] = None
    message: str
    recommended_fix: Optional[str] = None


class ICD10Explanation(BaseModel):
    """Retrieved instructional note text for explainability."""

    note_id: str
    note_text: str


class ICD10AnalysisResult(BaseModel):
    """The final structured output of the ICD-10 analysis agent."""

    claim_id: Optional[str] = None
    fiscal_year: str
    overall_risk: FindingSeverity
    findings: List[ICD10Finding] = Field(default_factory=list)
    explanations: List[ICD10Explanation] = Field(default_factory=list)
    agent_summary: str

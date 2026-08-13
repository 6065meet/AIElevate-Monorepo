from typing import List, Optional
from pydantic import BaseModel, Field


class ICD10Code(BaseModel):
    """Authoritative ICD-10 code information."""

    code: str = Field(..., description="The ICD-10 code, e.g., 'S43.50XA'")
    short_desc: str = Field(..., description="Short description of the code")
    long_desc: str = Field(..., description="Detailed long description")
    chapter: str = Field(..., description="ICD-10 Chapter number or identifier")
    chapter_range: str = Field(..., description="Range of codes in this chapter")
    category3: str = Field(..., description="First 3 characters of the code")
    parent_code: Optional[str] = Field(
        None, description="Direct parent for hierarchy navigation"
    )
    is_billable: bool = Field(
        ..., description="Whether this code can be used for billing"
    )
    is_header: bool = Field(
        ..., description="Whether this is a header code (not billable)"
    )
    effective_fy: str = Field(
        ..., description="Fiscal Year for which this code is active"
    )
    effective_start: str = Field(
        ..., description="ISO 8601 date when this code becomes effective"
    )
    effective_end: Optional[str] = Field(
        None, description="ISO 8601 date when this code expires"
    )


class NoteTarget(BaseModel):
    """A target code or range for an instructional note."""

    code: Optional[str] = None
    range_start: Optional[str] = None
    range_end: Optional[str] = None


class ICD10Note(BaseModel):
    """Instructional note from the Tabular List."""

    note_id: str = Field(
        ..., description="Stable ID, e.g., hash of FY + anchor + note text"
    )
    note_type: str = Field(
        ..., description="Type of note: 'excludes1', 'excludes2', 'code_first', etc."
    )
    anchor_code: str = Field(
        ..., description="Code or heading where the note is attached"
    )
    applies_to: str = Field(
        ..., description="Scope of the note, often same as anchor or a range"
    )
    targets: List[NoteTarget] = Field(
        default_factory=list, description="Structured targets of the note"
    )
    note_text: str = Field(..., description="Human-readable instructional text")
    effective_fy: str = Field(..., description="Fiscal Year for this note")


class ICD10Rule(BaseModel):
    """Derived deterministic rule for fast lookups."""

    rule_id: str = Field(..., description="Unique identifier for the rule")
    rule_type: str = Field(
        ...,
        description="Type of rule: 'requires_7th_char', 'exclusion', 'sequencing', etc.",
    )
    category3: Optional[str] = Field(
        None, description="Applies to this 3-character category"
    )
    exclusion_kind: Optional[str] = Field(
        None, description="For exclusion rules: 'excludes1' or 'excludes2'"
    )
    sequencing_kind: Optional[str] = Field(
        None,
        description="For sequencing rules: 'code_first', 'use_additional_code', etc.",
    )
    from_scope: Optional[str] = Field(None, description="Starting scope for the rule")
    to_code: Optional[str] = Field(
        None, description="Target code or range for the rule"
    )
    requires_7th: Optional[bool] = Field(
        None, description="True if a 7th character is required"
    )
    requires_placeholder_x: Optional[bool] = Field(
        None, description="True if placeholder X is required"
    )
    min_base_chars_before_7th: Optional[int] = Field(
        None, description="Minimum characters needed before 7th char"
    )
    note_id: Optional[str] = Field(
        None, description="Reference to the justification in the notes index"
    )


class PipelineInput(BaseModel):
    """Input for the ICD-10 data collection pipeline."""

    fy: str = Field(..., description="Fiscal Year to process, e.g., '2026'")
    force_refresh: bool = Field(False, description="Force re-download and re-indexing")


class PipelineOutput(BaseModel):
    """Output for the ICD-10 data collection pipeline."""

    fy: str
    codes_indexed: int
    notes_indexed: int
    rules_indexed: int
    success: bool
    error_message: Optional[str] = None

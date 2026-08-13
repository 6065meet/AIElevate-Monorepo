"""Internal models for the ICD-10 collection pipeline."""

from pydantic import BaseModel, Field


class ICD10Code(BaseModel):
    """Authoritative ICD-10 code information."""

    code: str = Field(..., description="The ICD-10 code as published.")
    code_normalized: str = Field(
        ...,
        description="Uppercase ICD-10 code with periods removed.",
    )
    short_desc: str = Field(..., description="Short description of the code.")
    long_desc: str = Field(..., description="Detailed long description.")
    chapter: str = Field(..., description="ICD-10 chapter identifier.")
    chapter_range: str = Field(..., description="Range of codes in this chapter.")
    category3: str = Field(..., description="First 3 normalized characters.")
    parent_code: str | None = Field(
        default=None,
        description="Direct parent for hierarchy navigation.",
    )
    is_billable: bool = Field(
        ...,
        description="Whether this code can be used for billing.",
    )
    is_header: bool = Field(
        ...,
        description="Whether this is a header code rather than a billable leaf.",
    )
    fiscal_year: str = Field(
        ..., description="Fiscal year for which the code is active."
    )
    effective_start: str = Field(
        ...,
        description="ISO 8601 date when this code becomes effective.",
    )
    effective_end: str | None = Field(
        default=None,
        description="ISO 8601 date when this code expires.",
    )
    run_id: str | None = Field(
        default=None,
        description="Collector run that produced this document.",
    )
    is_active: bool = Field(
        default=False,
        description="Whether this document belongs to the active fiscal-year run.",
    )


class NoteTarget(BaseModel):
    """A target code or range referenced by an instructional note."""

    code: str | None = None
    code_normalized: str | None = None
    range_start: str | None = None
    range_start_normalized: str | None = None
    range_end: str | None = None
    range_end_normalized: str | None = None


class ICD10Note(BaseModel):
    """Instructional note from the ICD-10 tabular list."""

    note_id: str = Field(..., description="Stable note identifier.")
    note_type: str = Field(..., description="Type of note.")
    anchor_code: str = Field(
        ...,
        description="Code or heading where the note is attached.",
    )
    anchor_code_normalized: str = Field(
        ...,
        description="Normalized anchor code or heading.",
    )
    applies_to: str = Field(..., description="Scope where the note applies.")
    targets: list[NoteTarget] = Field(default_factory=list)
    note_text: str = Field(..., description="Human-readable instructional text.")
    fiscal_year: str = Field(..., description="Fiscal year for this note.")
    run_id: str | None = Field(
        default=None,
        description="Collector run that produced this document.",
    )
    is_active: bool = Field(
        default=False,
        description="Whether this document belongs to the active fiscal-year run.",
    )


class ICD10Rule(BaseModel):
    """Derived deterministic rule for runtime lookups."""

    rule_id: str = Field(..., description="Unique identifier for the rule.")
    rule_type: str = Field(..., description="Type of rule.")
    fiscal_year: str = Field(..., description="Fiscal year for this rule.")
    category3: str | None = Field(
        default=None,
        description="3-character category where the rule applies.",
    )
    anchor_code: str | None = Field(
        default=None,
        description="Code or heading where the rule is anchored.",
    )
    anchor_code_normalized: str | None = Field(
        default=None,
        description="Normalized anchor code or heading.",
    )
    target_code: str | None = Field(
        default=None,
        description="Specific target code referenced by the rule.",
    )
    target_code_normalized: str | None = Field(
        default=None,
        description="Normalized target code.",
    )
    target_range_start: str | None = Field(
        default=None,
        description="Range start referenced by the rule.",
    )
    target_range_start_normalized: str | None = Field(
        default=None,
        description="Normalized range start.",
    )
    target_range_end: str | None = Field(
        default=None,
        description="Range end referenced by the rule.",
    )
    target_range_end_normalized: str | None = Field(
        default=None,
        description="Normalized range end.",
    )
    note_id: str | None = Field(
        default=None,
        description="Reference to the note backing the rule.",
    )
    note_type: str | None = Field(
        default=None,
        description="Original note type when derived from a note.",
    )
    requires_7th_character: bool | None = Field(
        default=None,
        description="Whether a 7th character is required.",
    )
    requires_placeholder_x: bool | None = Field(
        default=None,
        description="Whether placeholder X is required.",
    )
    min_base_characters_before_7th: int | None = Field(
        default=None,
        description="Minimum normalized base characters before the 7th character.",
    )
    severity: str | None = Field(
        default=None,
        description="Relative severity for exclusion or sequencing rules.",
    )
    allowed_7th_characters: list[str] | None = Field(
        default=None,
        description="Allowed 7th-character extensions when structurally defined.",
    )
    seven_character_mode: str | None = Field(
        default=None,
        description="Structured mode for 7th-character handling.",
    )
    placeholder_strategy: str | None = Field(
        default=None,
        description="How placeholder X should be applied before the 7th character.",
    )
    base_length_before_7th: int | None = Field(
        default=None,
        description=(
            "Required normalized code length before appending the 7th character."
        ),
    )
    anchor_depth: int | None = Field(
        default=None,
        description="Length of the normalized rule anchor.",
    )
    rule_scope: str | None = Field(
        default=None,
        description="How the rule anchor should be interpreted at runtime.",
    )
    extension_definitions: list["SevenCharacterExtensionDefinition"] | None = Field(
        default=None,
        description="Structured extension definitions extracted from sevenChrDef.",
    )
    run_id: str | None = Field(
        default=None,
        description="Collector run that produced this document.",
    )
    is_active: bool = Field(
        default=False,
        description="Whether this document belongs to the active fiscal-year run.",
    )


class SevenCharacterExtensionDefinition(BaseModel):
    """Structured 7th-character extension extracted from tabular XML."""

    char: str = Field(..., description="Single-character 7th-character extension.")
    description: str | None = Field(
        default=None,
        description="Human-readable description for the extension.",
    )


class SevenCharacterDefinition(BaseModel):
    """Structured 7th-character definition extracted from tabular XML."""

    anchor_code: str = Field(..., description="Code or subcategory owning the rule.")
    anchor_code_normalized: str = Field(
        ...,
        description="Normalized anchor code or subcategory.",
    )
    fiscal_year: str = Field(..., description="Fiscal year for this definition.")
    note_id: str | None = Field(
        default=None,
        description="Optional backing note identifier for explainability.",
    )
    note_text: str | None = Field(
        default=None,
        description="Human-readable instruction attached to the definition.",
    )
    allowed_7th_characters: list[str] = Field(
        default_factory=list,
        description="Structured extension characters from the XML definition.",
    )
    extension_definitions: list[SevenCharacterExtensionDefinition] = Field(
        default_factory=list,
        description="Structured extension definitions from sevenChrDef.",
    )


class ParsedBatch(BaseModel):
    """Bounded parser output used during the streaming build."""

    codes: list[ICD10Code] = Field(default_factory=list)
    notes: list[ICD10Note] = Field(default_factory=list)
    seven_character_definitions: list[SevenCharacterDefinition] = Field(
        default_factory=list
    )


class BuildStats(BaseModel):
    """Internal counters for corpus construction."""

    codes_written: int = 0
    notes_written: int = 0
    rules_written: int = 0

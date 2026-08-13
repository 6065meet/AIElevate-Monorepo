"""State models used during ICD-10 rule derivation."""

from pydantic import BaseModel, Field

from app.pipelines.icd10_collection.models import SevenCharacterExtensionDefinition


class SevenCharacterRuleState(BaseModel):
    """Bounded state for anchor-scoped 7th-character derivation."""

    category3: str
    anchor_code_normalized: str
    anchor_code: str | None = None
    note_id: str | None = None
    requires_7th_character: bool = False
    requires_placeholder_x: bool = False
    min_base_characters_before_7th: int = Field(default=6)
    allowed_7th_characters: list[str] = Field(default_factory=list)
    seven_character_mode: str = Field(default="required")
    placeholder_strategy: str = Field(default="none")
    base_length_before_7th: int = Field(default=6)
    anchor_depth: int = 0
    rule_scope: str = Field(default="anchor_prefix")
    extension_definitions: list[SevenCharacterExtensionDefinition] = Field(
        default_factory=list
    )

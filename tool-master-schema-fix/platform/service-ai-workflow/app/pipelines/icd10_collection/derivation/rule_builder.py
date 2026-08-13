"""Deterministic ICD-10 rule derivation."""

import hashlib

from app.pipelines.icd10_collection.derivation.state import SevenCharacterRuleState
from app.pipelines.icd10_collection.models import (
    ICD10Code,
    ICD10Note,
    ICD10Rule,
    SevenCharacterDefinition,
)

EXCLUSION_NOTE_TYPES = {
    "excludes1": "hard",
    "excludes2": "soft",
}
SEQUENCING_NOTE_TYPES = {
    "codeFirst": "primary_first",
    "codeAlso": "co_report",
    "useAdditionalCode": "requires_additional_code",
}


class RuleBuilder:
    """Build deterministic ICD-10 rule documents from codes and notes."""

    def __init__(self, *, fiscal_year: str) -> None:
        """Initialize bounded derivation state for one fiscal year."""
        self.fiscal_year = fiscal_year
        self._seven_character_state: dict[str, SevenCharacterRuleState] = {}

    def consume_codes(self, codes: list[ICD10Code]) -> None:
        """Consume parsed codes.

        Structured sevenChrDef parsing now drives 7th-character rules, so the
        code stream is retained only for compatibility with the existing ETL flow.
        """
        del codes

    def consume_seven_character_definitions(
        self,
        definitions: list[SevenCharacterDefinition],
    ) -> None:
        """Update anchor-scoped state from structured sevenChrDef XML blocks."""
        for definition in definitions:
            anchor_code_normalized = definition.anchor_code_normalized
            category3 = anchor_code_normalized[:3]
            state = self._seven_character_state.setdefault(
                anchor_code_normalized,
                SevenCharacterRuleState(
                    category3=category3,
                    anchor_code_normalized=anchor_code_normalized,
                    anchor_code=definition.anchor_code,
                ),
            )
            state.anchor_code = definition.anchor_code
            state.note_id = definition.note_id
            state.requires_7th_character = True
            state.anchor_depth = len(anchor_code_normalized)
            state.requires_placeholder_x = (
                state.anchor_depth < state.base_length_before_7th
            )
            state.placeholder_strategy = (
                "pad_to_six_before_seventh" if state.requires_placeholder_x else "none"
            )
            state.allowed_7th_characters = definition.allowed_7th_characters
            state.extension_definitions = definition.extension_definitions

    def derive_rules_from_notes(self, notes: list[ICD10Note]) -> list[ICD10Rule]:
        """Create exclusion and sequencing rules directly from instructional notes."""
        rules: list[ICD10Rule] = []
        for note in notes:
            severity = EXCLUSION_NOTE_TYPES.get(note.note_type)
            rule_type = "exclusion" if severity else "sequencing"
            severity = severity or SEQUENCING_NOTE_TYPES.get(note.note_type)
            if severity is None:
                continue

            if not note.targets:
                rules.append(
                    self._build_note_rule(
                        note=note, severity=severity, rule_type=rule_type
                    )
                )
                continue

            for target in note.targets:
                rules.append(
                    self._build_note_rule(
                        note=note,
                        severity=severity,
                        rule_type=rule_type,
                        target_code=target.code,
                        target_code_normalized=target.code_normalized,
                        target_range_start=target.range_start,
                        target_range_start_normalized=target.range_start_normalized,
                        target_range_end=target.range_end,
                        target_range_end_normalized=target.range_end_normalized,
                    )
                )
        return rules

    def finalize(self) -> list[ICD10Rule]:
        """Emit anchor-scoped 7th-character rules once parsing is complete."""
        rules: list[ICD10Rule] = []
        for anchor_code_normalized, state in sorted(
            self._seven_character_state.items()
        ):
            if not state.requires_7th_character:
                continue
            rules.append(
                ICD10Rule(
                    rule_id=(
                        f"{self.fiscal_year}:{anchor_code_normalized}:"
                        "requires_7th_character"
                    ),
                    rule_type="requires_7th_character",
                    fiscal_year=self.fiscal_year,
                    category3=state.category3,
                    anchor_code=state.anchor_code or state.category3,
                    anchor_code_normalized=anchor_code_normalized,
                    note_id=state.note_id,
                    note_type="sevenChrNote" if state.note_id else None,
                    requires_7th_character=True,
                    requires_placeholder_x=state.requires_placeholder_x,
                    min_base_characters_before_7th=state.min_base_characters_before_7th,
                    allowed_7th_characters=state.allowed_7th_characters or None,
                    seven_character_mode=state.seven_character_mode,
                    placeholder_strategy=state.placeholder_strategy,
                    base_length_before_7th=state.base_length_before_7th,
                    anchor_depth=state.anchor_depth,
                    rule_scope=state.rule_scope,
                    extension_definitions=state.extension_definitions or None,
                )
            )
        return rules

    def _build_note_rule(
        self,
        *,
        note: ICD10Note,
        severity: str,
        rule_type: str,
        target_code: str | None = None,
        target_code_normalized: str | None = None,
        target_range_start: str | None = None,
        target_range_start_normalized: str | None = None,
        target_range_end: str | None = None,
        target_range_end_normalized: str | None = None,
    ) -> ICD10Rule:
        target_key = "|".join(
            value or ""
            for value in (
                target_code,
                target_range_start,
                target_range_end,
            )
        )
        digest = hashlib.md5(
            f"{self.fiscal_year}|{note.note_id}|{note.note_type}|{target_key}".encode()
        )
        return ICD10Rule(
            rule_id=digest.hexdigest(),
            rule_type=rule_type,
            fiscal_year=self.fiscal_year,
            category3=note.anchor_code_normalized[:3] or None,
            anchor_code=note.anchor_code,
            anchor_code_normalized=note.anchor_code_normalized,
            target_code=target_code,
            target_code_normalized=target_code_normalized,
            target_range_start=target_range_start,
            target_range_start_normalized=target_range_start_normalized,
            target_range_end=target_range_end,
            target_range_end_normalized=target_range_end_normalized,
            note_id=note.note_id,
            note_type=note.note_type,
            severity=severity,
        )
